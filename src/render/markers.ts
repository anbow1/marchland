import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, RingGeometry, type Scene, Vector3 } from 'three/webgpu';
import { float, instanceIndex, max, positionLocal, sin, time, vec3 } from 'three/tsl';
import { GUNS, MAP, TOWER, TOWN } from '../config.ts';
import { reachOf } from '../sim/placement.ts';
import { placeX, placeZ, type Regiment } from '../sim/regiment.ts';
import { heightAtM, townX, townZ } from '../sim/terrain.ts';
import { type BuildingKind, PLAYER } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import { MeshBuilder } from './meshBuilder.ts';
import { TEAM_HEX } from './palette.ts';

// What the player reads the field by: a banner over every regiment, rings
// under the men of selected regiments, ghost marks where they have been sent,
// a ring round the selected building, and the tiles of a road or a field the
// player is about to lay.

const MAX_BANNERS = 64;
/** Where the flag's hoist meets the pole (m from its middle); the cloth waves more the further from it. */
const FLAG_HOIST_X = 0.05;
const MAX_RINGS = 260;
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
      const along = max(positionLocal.x.sub(FLAG_HOIST_X), 0);
      const phase = float(instanceIndex).mul(1.7);
      const wave = sin(time.mul(3.1).add(along.mul(2.4)).sub(phase)).mul(0.16).add(sin(time.mul(5.3).add(along.mul(4.1)).add(phase)).mul(0.05));
      bannerMaterial.positionNode = positionLocal.add(vec3(0, wave.mul(along).mul(0.12), wave.mul(along).mul(0.55)));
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

  /** `cameraYawRad` turns the flags to face the camera; `selected` holds regiment ids; `selectedPlot` is -1 for the keep, -2 for none. */
  update(world: World, selected: ReadonlySet<number>, selectedPlot: number, cameraYawRad: number, tiles: GroundTiles | null): void {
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
    // The side's flag over its keep and every finished watchtower, waving with the regiments'.
    for (const town of world.towns) {
      const mesh = this.banners[town.side];
      const flags: [number, number, number][] = [];
      if (town.keepHp > 0) flags.push([townX(town.side), townZ(town.side), TOWN.keepTopM + 1.5]);
      for (const b of town.plots) if (b && b.kind === 'tower' && b.constructionLeftS <= 0) flags.push([b.x, b.z, TOWER.topM + 2.6]);
      for (const [x, z, up] of flags) {
        const n = banners[town.side] as number;
        if (n >= MAX_BANNERS) break;
        this.p.set(x, heightAtM(x, z) + up, z);
        this.q.setFromAxisAngle(this.up, -cameraYawRad);
        this.s.set(1.25, 1.25, 1.25);
        mesh.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
        mesh.setColorAt(n, this.teamColours[town.side]);
        banners[town.side] = n + 1;
      }
    }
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
