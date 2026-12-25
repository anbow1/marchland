import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, RingGeometry, type Scene, Vector3 } from 'three/webgpu';
import { abs, cos, faceDirection, float, instanceIndex, max, mix, normalize, normalLocal, positionGeometry, positionLocal, sin, step, time, transformNormalToView, uniform, vec3 } from 'three/tsl';
import { GUNS, MAP, MOST_MEN_A_SIDE, TOWN } from '../config.ts';
import { reachOf } from '../sim/placement.ts';
import { placeX, placeZ, type Regiment } from '../sim/regiment.ts';
import { heightAtM, townX, townZ } from '../sim/terrain.ts';
import { type BuildingKind, PLAYER } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import { MeshBuilder } from './meshBuilder.ts';
import { gale, WIND_X, WIND_Z } from './wind.ts';
import { TEAM_HEX } from './palette.ts';

// What the player reads the field by: a banner over every regiment, rings
// under the men of selected regiments, ghost marks where they have been sent,
// a ring round the selected building, and the tiles of a road or a field the
// player is about to lay.

const MAX_BANNERS = 64;
/** Where the flag's hoist meets the pole (m from its middle); the cloth waves more the further from it. */
const FLAG_HOIST_X = 0.05;
const MAX_RINGS = MOST_MEN_A_SIDE + 20;
/**
 * A building's flag (keep, watchtower): a plain pole with a knob, the cloth laced to the pole along its hoist and flying
 * free downwind: every flag of the map the same way, the wind's (as the chimneys' smoke), swinging a little in the gusts.
 */
const MAX_FLAGS = 48;
const FLAG_POLE_M = 2.3;
const FLAG_CLOTH_M = 1.9;
const FLAG_DROP_M = 1.15;
/** The way the wind blows (the smoke's, smokeView.ts WIND_X/WIND_Z): the flags fly towards it (local +X turned onto it). */
const WIND_YAW = Math.atan2(-WIND_Z, WIND_X);
/** The flags' sizes on the buildings (townView.ts) are about this: the cloth's shift is scaled to match. */
const FLAG_SHIFT_SCALE = 1.6;
/** Rings and plot outlines float this far above the ground so they do not fight it for depth. */
const LIFT_M = 0.12;

const SELECT_COLOUR = new Color(0xf2e6a0);
const GHOST_COLOUR = new Color(0x9fe08a);
const PLOT_SELECTED = new Color(0xffffff);
const TILE_OK = new Color(0x9fe08a);
/** A farm's land for its second and third levels: amber, then pale straw, so the player sees what each level takes. */
const TILE_LEVEL2 = new Color(0xe0b040);
const TILE_LEVEL3 = new Color(0xf1e6c0);
const TILE_BAD = new Color(0xe0604a);
/** A building being placed: the ground it takes (faint) and its door (bright), whether or not it may stand there. */
const TILE_FOOTPRINT = new Color(0xd8e8ff);
const TILE_DOOR = new Color(0xffd23a);
/** `levels` codes for those two (a farm's strips use 1…3). */
export const TILE_KIND_FOOTPRINT = 4;
export const TILE_KIND_DOOR = 5;
const MAX_TILES = 400;
/** The outline of where the player may build: a dash every few metres round the land within reach. */
const MAX_DASHES = 3000;
const DASH_EVERY_M = 9;
const REACH_COLOUR = new Color(0xf2d27a);
/** A selected shooter's reach: a dashed circle (bows, muskets), a gun's the wedge it may fire into as it stands. */
const RANGE_COLOUR = new Color(0xffa860);
const MAX_RANGE_DASHES = 1600;
const RANGE_DASH_EVERY_M = 5;
const MAX_EDGE = MAP.halfM - 2;

/** Flat rectangles to draw on the ground this frame: the road being drawn, a farm's fields-to-be. */
export interface GroundTiles {
  /** x, z, length (across), width (deep), yaw: five numbers a tile. */
  values: number[];
  count: number;
  allowed: boolean;
  /** Per tile, which level of a farm its strip of land belongs to (1…3; absent: 1): drawn in that level's colour;
   * TILE_KIND_FOOTPRINT and TILE_KIND_DOOR mark a building's ground and door. */
  levels?: number[];
}

export class Markers {
  /** One per side: the flag's cut tells the sides apart as well as its colour (square, swallowtail, pennant). */
  private readonly banners: [InstancedMesh, InstancedMesh, InstancedMesh];
  /** Which way the regiments' banners face (they turn to the camera), for their wave. */
  private readonly bannerYaw = uniform(0);
  /** The buildings' flags, one mesh per side's cut. */
  private readonly flags: [InstancedMesh, InstancedMesh, InstancedMesh];
  private readonly rings: InstancedMesh;
  private readonly plots: InstancedMesh;
  private readonly tiles: InstancedMesh;
  private readonly reach: InstancedMesh;
  private readonly ranges: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3(1, 1, 1);
  private readonly up = new Vector3(0, 1, 0);
  private readonly teamColours: [Color, Color, Color] = [new Color(TEAM_HEX[0]), new Color(TEAM_HEX[1]), new Color(TEAM_HEX[2])];
  private readonly dim = new Color();

  constructor(scene: Scene) {
    // A banner: a pole with a spear point and a crossbar, and a flag of cloth that ripples in the wind (a wave run
    // along it in the vertex shader, growing towards the fly, each banner in its own phase); the instance colour
    // tints the (white) flag. Each side's flag has its own cut.
    const bannerMaterial = new MeshStandardNodeMaterial({ name: 'banner', vertexColors: true, roughness: 0.85, side: DoubleSide });
    {
      // three applies the instance (where the banner stands, which way it faces) before positionNode: the wave is
      // worked out on the flag as built (positionGeometry) and turned the way the banners face (bannerYaw).
      const along = max(positionGeometry.x.sub(FLAG_HOIST_X), 0);
      const phase = float(instanceIndex).mul(1.7);
      const wave = sin(time.mul(3.1).sub(along.mul(2.4)).sub(phase)).mul(0.16).add(sin(time.mul(5.3).sub(along.mul(4.1)).add(phase)).mul(0.05));
      const out = wave.mul(along).mul(0.55);
      bannerMaterial.positionNode = positionLocal.add(vec3(out.mul(sin(this.bannerYaw)), wave.mul(along).mul(0.12), out.mul(cos(this.bannerYaw))));
    }
    const flag = (length: number, cut: 'square' | 'swallowtail' | 'pennant'): InstancedMesh => {
      const b = new MeshBuilder();
      b.box(0, 0, 0, 0.09, 4.6, 0.09, 0x6a5038);
      // The spear point and the crossbar the flag hangs from.
      b.box(0, 4.6, 0, 0.05, 0.36, 0.05, 0x9aa0a6);
      b.box(FLAG_HOIST_X + length / 2, 4.5, 0, length + 0.1, 0.05, 0.05, 0x6a5038);
      // The cloth: a grid along the fly (so it can bend), its top and foot by the cut.
      const top = 4.5;
      const foot = 3.3;
      const cols = 10;
      const rows = 3;
      const edge = (t: number): [number, number] => {
        if (cut === 'pennant') return [top, foot + (top - foot) * 0.5 * t];
        if (cut === 'swallowtail' && t > 0.66) {
          const k = (t - 0.66) / 0.34;
          return [top, foot + (top - foot) * 0.5 * k];
        }
        return [top, foot];
      };
      for (let i = 0; i < cols; i++) {
        const t0 = i / cols;
        const t1 = (i + 1) / cols;
        const x0 = FLAG_HOIST_X + length * t0;
        const x1 = FLAG_HOIST_X + length * t1;
        const [a0, f0] = edge(t0);
        const [a1, f1] = edge(t1);
        for (let j = 0; j < rows; j++) {
          const y00 = f0 + ((a0 - f0) * j) / rows;
          const y01 = f0 + ((a0 - f0) * (j + 1)) / rows;
          const y10 = f1 + ((a1 - f1) * j) / rows;
          const y11 = f1 + ((a1 - f1) * (j + 1)) / rows;
          // A swallowtail's cut: the middle rows of the last third are gone.
          if (cut === 'swallowtail' && t0 >= 0.66 && j === 1) continue;
          b.tri([x0, y00, 0], [x1, y10, 0], [x1, y11, 0], 0xffffff);
          b.tri([x0, y00, 0], [x1, y11, 0], [x0, y01, 0], 0xffffff);
        }
      }
      const mesh = new InstancedMesh(b.build(), bannerMaterial, MAX_BANNERS);
      mesh.name = 'banners';
      mesh.castShadow = true;
      return mesh;
    };
    this.banners = [flag(1.9, 'square'), flag(1.9, 'swallowtail'), flag(2.3, 'pennant')];

    // The buildings' flags: the cloth's every point moves by how far it is from the pole (u, 0 at the hoist and 1 at
    // the fly): a wave runs out along it and grows towards the fly, a quicker flutter over it, the fly end droops a
    // little and draws in towards the pole where the cloth folds.
    const flagMaterial = new MeshStandardNodeMaterial({ name: 'building flag', vertexColors: true, roughness: 0.9, side: DoubleSide });
    {
      // (positionGeometry: the vertex as built; positionLocal here would be this very shift.)
      const u = max(positionGeometry.x.sub(FLAG_HOIST_X), 0).div(FLAG_CLOTH_M);
      const phase = float(instanceIndex).mul(2.3);
      const swell = sin(time.mul(0.37).add(phase)).mul(0.25).add(0.85);
      const slow = time.mul(4.4).sub(u.mul(7.0)).add(phase);
      const quick = time.mul(9.3).sub(u.mul(13.0)).add(phase.mul(1.7));
      const wave = sin(slow).mul(0.22).add(sin(quick).mul(0.05)).mul(swell);
      const fold = abs(wave).mul(u).mul(0.22);
      // The shift in the cloth's own frame (x along the fly, z out of it), turned onto the wind like the flags
      // themselves (three applies the instance before positionNode) and at about their size.
      const sx = fold.negate();
      const sz = wave.mul(u).mul(0.9);
      const windC = Math.cos(WIND_YAW);
      const windS = Math.sin(WIND_YAW);
      flagMaterial.positionNode = positionLocal.add(vec3(sx.mul(windC).add(sz.mul(windS)), u.mul(u).mul(-0.32).add(wave.mul(u).mul(0.22)), sx.mul(-windS).add(sz.mul(windC))).mul(FLAG_SHIFT_SCALE));
      // The folds in light and shade: the cloth's normal leans with the slope of the wave (dz/dx of the shift above),
      // so each ripple catches the sun on one side and not the other; the pole and its knob keep their own.
      const dWave = cos(slow).mul(-7.0 * 0.22).add(cos(quick).mul(-13.0 * 0.05)).mul(swell);
      const dz = dWave.mul(u).add(wave).mul(0.9 / FLAG_CLOTH_M);
      const cloth = normalize(vec3(dz.negate().mul(windC).add(windS), 0, dz.mul(windS).add(windC)));
      flagMaterial.normalNode = transformNormalToView(mix(normalLocal, cloth, step(0.001, u))).mul(faceDirection);
    }
    const buildingFlag = (cut: 'square' | 'swallowtail' | 'pennant'): InstancedMesh => {
      const b = new MeshBuilder();
      // (box: the second number is its foot.)
      b.box(0, 0, 0, 0.12, FLAG_POLE_M, 0.12, 0x9a8466);
      b.box(0, FLAG_POLE_M, 0, 0.2, 0.18, 0.2, 0xd8b050);
      const top = FLAG_POLE_M - 0.08;
      const foot = top - FLAG_DROP_M;
      const cols = 14;
      const rows = 4;
      const edge = (t: number): [number, number] => {
        if (cut === 'pennant') return [top - FLAG_DROP_M * 0.42 * t, foot + FLAG_DROP_M * 0.42 * t];
        return [top, foot];
      };
      for (let i = 0; i < cols; i++) {
        const t0 = i / cols;
        const t1 = (i + 1) / cols;
        const x0 = FLAG_HOIST_X + FLAG_CLOTH_M * t0;
        const x1 = FLAG_HOIST_X + FLAG_CLOTH_M * t1;
        const [a0, f0] = edge(t0);
        const [a1, f1] = edge(t1);
        for (let j = 0; j < rows; j++) {
          // A swallowtail: a wedge cut out of the middle of the fly's last third.
          if (cut === 'swallowtail' && t0 >= 0.66 && (j === 1 || j === 2)) continue;
          const y00 = f0 + ((a0 - f0) * j) / rows;
          const y01 = f0 + ((a0 - f0) * (j + 1)) / rows;
          const y10 = f1 + ((a1 - f1) * j) / rows;
          const y11 = f1 + ((a1 - f1) * (j + 1)) / rows;
          b.tri([x0, y00, 0], [x1, y10, 0], [x1, y11, 0], 0xffffff);
          b.tri([x0, y00, 0], [x1, y11, 0], [x0, y01, 0], 0xffffff);
        }
      }
      const mesh = new InstancedMesh(b.build(), flagMaterial, MAX_FLAGS);
      mesh.name = 'building flags';
      mesh.castShadow = true;
      // The instance colours exist before the first draw, so the shader is built with them (else the flags stay white).
      for (let k = 0; k < MAX_FLAGS; k++) mesh.setColorAt(k, this.teamColours[0]);
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.flags = [buildingFlag('square'), buildingFlag('swallowtail'), buildingFlag('pennant')];

    const flat = new MeshBasicNodeMaterial({ name: 'marker', transparent: true, opacity: 0.85, depthWrite: false, side: DoubleSide, fog: false });
    this.rings = new InstancedMesh(new RingGeometry(0.42, 0.56, 14).rotateX(-Math.PI / 2), flat, MAX_RINGS);
    this.rings.name = 'selection rings';
    this.plots = new InstancedMesh(new RingGeometry(TOWN.buildingRadiusM + 0.4, TOWN.buildingRadiusM + 0.9, 36).rotateX(-Math.PI / 2), flat, 1);
    this.plots.name = 'building ring';
    this.tiles = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicNodeMaterial({ name: 'tiles', transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide, fog: false }), MAX_TILES);
    this.tiles.name = 'ground tiles';
    this.reach = new InstancedMesh(new PlaneGeometry(5.5, 1.1).rotateX(-Math.PI / 2), flat, MAX_DASHES);
    this.reach.name = 'build reach';
    this.ranges = new InstancedMesh(new PlaneGeometry(2.6, 0.45).rotateX(-Math.PI / 2), flat, MAX_RANGE_DASHES);
    this.ranges.name = 'shooting ranges';
    for (const mesh of [...this.banners, this.rings, this.plots, this.tiles, this.reach, this.ranges]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      // Every instance needs a colour slot from the start, or the first tint would rebuild the shader.
      mesh.setColorAt(0, SELECT_COLOUR);
      scene.add(mesh);
    }
    this.rings.renderOrder = 2;
    this.plots.renderOrder = 2;
    this.tiles.renderOrder = 2;
    this.reach.renderOrder = 2;
    this.ranges.renderOrder = 2;
  }

  /** A dash on the ground at (x, z), its long side turned by `yawRad` (0: along X). */
  private rangeDash(n: number, x: number, z: number, yawRad: number): number {
    if (n >= MAX_RANGE_DASHES || Math.abs(x) > MAX_EDGE || Math.abs(z) > MAX_EDGE) return n;
    this.p.set(x, heightAtM(x, z) + 0.35, z);
    this.q.setFromAxisAngle(this.up, yawRad);
    this.s.set(1, 1, 1);
    this.ranges.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
    this.ranges.setColorAt(n, RANGE_COLOUR);
    return n + 1;
  }

  /**
   * How far a selected shooter reaches from where it stands: a dashed circle for bows, crossbows and muskets
   * (they shoot all round), and for a gun the wedge of ±GUNS.arcRad it fires into as it faces now, from its
   * least range (a mortar's) to its greatest.
   */
  private range(r: Regiment, n: number): number {
    const far = r.def.missileRangeM;
    if (far <= 0) return n;
    const cx = r.centreX;
    const cz = r.centreZ;
    const arc = r.def.limberS ? GUNS.arcRad : Math.PI;
    const near = r.def.missileMinRangeM;
    for (const radius of near > 0 ? [near, far] : [far]) {
      const steps = Math.max(4, Math.ceil((2 * arc * radius) / RANGE_DASH_EVERY_M));
      for (let i = 0; i <= steps; i++) {
        const a = r.facingRad - arc + (2 * arc * i) / steps;
        n = this.rangeDash(n, cx + Math.sin(a) * radius, cz + Math.cos(a) * radius, a);
      }
    }
    if (arc < Math.PI) {
      // The wedge's two edges, from the least range out.
      for (const a of [r.facingRad - arc, r.facingRad + arc]) {
        const steps = Math.ceil((far - near) / RANGE_DASH_EVERY_M);
        for (let i = 0; i <= steps; i++) {
          const d = near + ((far - near) * i) / steps;
          n = this.rangeDash(n, cx + Math.sin(a) * d, cz + Math.cos(a) * d, a + Math.PI / 2);
        }
      }
    }
    return n;
  }

  /**
   * While a building is being placed: the edge of the land it may go on — the keep's circle for its kind
   * and the ring of TOWN.buildingReachM round each of the player's own buildings (built or begun), drawn
   * as one outline (a dash only where no other circle covers it). Nothing for trades that may go anywhere.
   */
  updateReach(world: World, kind: BuildingKind | null, cameraDistanceM: number): void {
    // Thicker and sparser from far off, so the outline reads at every zoom.
    const grow = Math.max(1, cameraDistanceM / 90);
    let dashes = 0;
    const town = world.towns[PLAYER];
    const keepR = kind ? reachOf(kind, town.keepLevel) : 0;
    if (kind && Number.isFinite(keepR)) {
      const circles: [number, number, number][] = [[townX(PLAYER), townZ(PLAYER), keepR]];
      for (const b of town.plots) if (b && b.kind !== 'tower') circles.push([b.x, b.z, TOWN.buildingReachM]);
      for (let i = 0; i < circles.length && dashes < MAX_DASHES; i++) {
        const [cx, cz, r] = circles[i] as [number, number, number];
        const n = Math.max(12, Math.ceil((2 * Math.PI * r) / (DASH_EVERY_M * grow)));
        for (let k = 0; k < n && dashes < MAX_DASHES; k++) {
          const a = (k / n) * Math.PI * 2;
          const x = cx + Math.sin(a) * r;
          const z = cz + Math.cos(a) * r;
          if (Math.abs(x) > MAX_EDGE || Math.abs(z) > MAX_EDGE) continue;
          let covered = false;
          for (let j = 0; j < circles.length && !covered; j++) {
            if (j === i) continue;
            const [ox, oz, or] = circles[j] as [number, number, number];
            covered = (x - ox) * (x - ox) + (z - oz) * (z - oz) < (or - 0.5) * (or - 0.5);
          }
          if (covered) continue;
          this.p.set(x, heightAtM(x, z) + 0.3, z);
          // Along the circle: the dash's long side on the tangent.
          this.q.setFromAxisAngle(this.up, a);
          this.s.set(grow, 1, grow);
          this.reach.setMatrixAt(dashes, this.m.compose(this.p, this.q, this.s));
          this.reach.setColorAt(dashes, REACH_COLOUR);
          dashes++;
        }
      }
    }
    this.reach.count = dashes;
    this.reach.instanceMatrix.needsUpdate = true;
    if (this.reach.instanceColor) this.reach.instanceColor.needsUpdate = true;
  }

  private ring(i: number, x: number, z: number, scale: number, colour: Color): void {
    this.p.set(x, heightAtM(x, z) + LIFT_M, z);
    this.q.identity();
    this.s.set(scale, 1, scale);
    this.rings.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.rings.setColorAt(i, colour);
  }

  /**
   * The buildings' flags at `spots` (x, y, z, side, size each; TownView.flagSpots): every one flying downwind, each swinging a
   * little on its own in the gusts; `seconds` is the clock that swings them.
   */
  updateFlags(spots: readonly number[], seconds: number): void {
    const counts = [0, 0, 0];
    for (let i = 0; i + 4 < spots.length; i += 5) {
      const side = spots[i + 3] as 0 | 1 | 2;
      const mesh = this.flags[side];
      const n = counts[side] as number;
      if (n >= MAX_FLAGS) continue;
      this.p.set(spots[i] as number, (spots[i + 1] as number) - 0.15, spots[i + 2] as number);
      // Local +X (the fly) turned onto the wind's way, give or take a gust.
      const gust = Math.sin(seconds * 0.21 + i * 1.3) * 0.12 + Math.sin(seconds * 0.53 + i * 0.7) * 0.05 + Math.sin(seconds * 3.1 + i) * 0.09 * gale.value;
      this.q.setFromAxisAngle(this.up, WIND_YAW + gust);
      const size = spots[i + 4] as number;
      this.s.set(size, size, size);
      mesh.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
      mesh.setColorAt(n, this.teamColours[side]);
      counts[side] = n + 1;
    }
    this.s.set(1, 1, 1);
    this.flags.forEach((mesh, side) => {
      mesh.count = counts[side] as number;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
  }

  /** `cameraYawRad` turns the flags to face the camera; `selected` holds regiment ids; `selectedPlot` is -1 for the keep, -2 for none. */
  update(world: World, selected: ReadonlySet<number>, selectedPlot: number, cameraYawRad: number, tiles: GroundTiles | null): void {
    this.bannerYaw.value = -cameraYawRad;
    const banners = [0, 0, 0];
    let rings = 0;
    let rangeDashes = 0;
    for (const r of world.regiments) {
      if (r.aliveMen === 0) continue;
      const mesh = this.banners[r.side];
      const n = banners[r.side] as number;
      if (n < MAX_BANNERS) {
        this.p.set(r.centreX, heightAtM(r.centreX, r.centreZ), r.centreZ);
        this.q.setFromAxisAngle(this.up, -cameraYawRad);
        // The general's standard: half as tall again over the regiment he rides with.
        const general = (world.generals?.[r.side] ?? -1) === r.id ? 1.5 : 1;
        this.s.set(general, general, general);
        mesh.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
        // A routing regiment's banner is drained of colour.
        const colour = r.state === 'routing' ? this.dim.copy(this.teamColours[r.side]).lerp(SELECT_COLOUR, 0.75) : this.teamColours[r.side];
        mesh.setColorAt(n, colour);
        banners[r.side] = n + 1;
      }
      if (!selected.has(r.id)) continue;
      const scale = r.def.cavalry ? 2 : 1;
      for (const s of r.soldiers) {
        if (!s.alive || rings >= MAX_RINGS) continue;
        this.ring(rings++, s.x, s.z, scale, SELECT_COLOUR);
      }
      rings = this.ghosts(r, rings, scale);
      if (r.side === PLAYER) rangeDashes = this.range(r, rangeDashes);
    }
    this.ranges.count = rangeDashes;
    this.ranges.instanceMatrix.needsUpdate = true;
    if (this.ranges.instanceColor) this.ranges.instanceColor.needsUpdate = true;
    this.s.set(1, 1, 1);
    this.banners.forEach((mesh, side) => {
      mesh.count = banners[side] as number;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
    this.rings.count = rings;
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;

    // A ring round the selected building (or the keep).
    const town = world.towns[PLAYER];
    const b = selectedPlot >= 0 ? town.plots[selectedPlot] : null;
    if (b || selectedPlot === -1) {
      const x = b ? b.x : townX(PLAYER);
      const z = b ? b.z : townZ(PLAYER);
      const scale = b ? 1 : (TOWN.keepRadiusM + 1.5) / TOWN.buildingRadiusM;
      this.p.set(x, heightAtM(x, z) + LIFT_M * 2, z);
      this.q.identity();
      this.s.set(scale, 1, scale);
      this.plots.setMatrixAt(0, this.m.compose(this.p, this.q, this.s));
      this.plots.setColorAt(0, PLOT_SELECTED);
      this.plots.count = 1;
      this.plots.instanceMatrix.needsUpdate = true;
      if (this.plots.instanceColor) this.plots.instanceColor.needsUpdate = true;
    } else {
      this.plots.count = 0;
    }

    let shown = 0;
    if (tiles) {
      const colour = tiles.allowed ? TILE_OK : TILE_BAD;
      for (let i = 0; i < tiles.count && shown < MAX_TILES; i++) {
        const x = tiles.values[i * 5] as number;
        const z = tiles.values[i * 5 + 1] as number;
        this.p.set(x, heightAtM(x, z) + LIFT_M * 2.5, z);
        this.q.setFromAxisAngle(this.up, tiles.values[i * 5 + 4] as number);
        this.s.set(tiles.values[i * 5 + 2] as number, 1, tiles.values[i * 5 + 3] as number);
        this.tiles.setMatrixAt(shown, this.m.compose(this.p, this.q, this.s));
        const level = tiles.levels?.[i] ?? 1;
        this.tiles.setColorAt(shown, level === TILE_KIND_DOOR ? TILE_DOOR : level === TILE_KIND_FOOTPRINT ? (tiles.allowed ? TILE_FOOTPRINT : TILE_BAD) : !tiles.allowed || level <= 1 ? colour : level === 2 ? TILE_LEVEL2 : TILE_LEVEL3);
        shown++;
      }
    }
    this.tiles.count = shown;
    this.tiles.instanceMatrix.needsUpdate = true;
    if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true;
  }

  /** Small marks where a selected regiment's men will stand once its move is done. */
  private ghosts(r: Regiment, from: number, scale: number): number {
    if (r.order !== 'move') return from;
    let rings = from;
    for (let slot = 0; slot < r.aliveMen && rings < MAX_RINGS; slot++) {
      this.ring(rings++, placeX(r, slot, r.destX, r.destFacingRad), placeZ(r, slot, r.destZ, r.destFacingRad), scale * 0.55, GHOST_COLOUR);
    }
    return rings;
  }
}
