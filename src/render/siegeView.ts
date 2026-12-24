import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from 'three/webgpu';
import { SIEGE } from '../config.ts';
import { wallCellAt, wallLine, type WallLine, wallRun } from '../sim/nav.ts';
import { isOnWall, type Regiment } from '../sim/regiment.ts';
import { heightAtM } from '../sim/terrain.ts';
import type { World } from '../sim/world.ts';
import { surfacePaint } from './buildingParts.ts';
import { MeshBuilder, type Paint } from './meshBuilder.ts';
import { surfaceMaterial, type SurfaceLibrary } from './surfaces.ts';

// What a siege on foot is fought with (sim/siege.ts): ladders on the shoulders, going up and leaning on the wall; the
// ram under its roof on four wheels, its log swinging; and the planks on posts that men on the wall stand on.
// Everything from code in the towns' own scans of timber and boards, one instanced mesh a part.

const BEAM = 0x6d5334;
const BOARD = 0x8a6d47;
const IRON = 0x3a3c40;

const LADDER_M = 3.5;
/** A leaning ladder: its foot this far from the wall's line, its top against the merlons. */
const FOOT_M = 1.55;
const TOP_M = 0.5;
const LEAN = Math.atan2(FOOT_M - TOP_M, 3.3);
const MAX_LADDERS = 160;
const MAX_WALKS = 400;
const MAX_RAMS = 12;

/** Upright from the ground, its rungs along X. */
function ladder(paints: Map<number, Paint>): MeshBuilder {
  const b = new MeshBuilder(0, paints);
  for (const x of [-0.27, 0.27]) b.box(x, 0, 0, 0.09, LADDER_M, 0.07, BEAM);
  for (let y = 0.3; y < LADDER_M - 0.1; y += 0.34) b.box(0, y, 0, 0.5, 0.05, 0.05, BOARD);
  return b;
}

/** Planks behind one 2 m stretch of wall on two posts, the wall at z = 0 and the town towards +Z. */
function walk(paints: Map<number, Paint>): MeshBuilder {
  const b = new MeshBuilder(0, paints);
  const top = SIEGE.walkM;
  b.box(0, top - 0.09, 0.98, 2.14, 0.09, 1.06, BOARD);
  for (const x of [-0.8, 0.8]) {
    b.box(x, -0.5, 1.36, 0.13, top + 0.41, 0.13, BEAM);
    b.strut([x, top - 0.8, 1.36], [x, top - 0.1, 0.55], 0.09, 0.09, BEAM);
    b.box(x, top - 0.2, 0.98, 0.12, 0.12, 1.06, BEAM);
  }
  // A rail at the back, so it reads as a walk and not a shelf.
  b.box(0, top + 0.85, 1.42, 2.14, 0.07, 0.07, BEAM);
  b.box(0.98, top, 1.42, 0.08, 0.88, 0.08, BEAM);
  return b;
}

/** The ram's shed, 3.8 m long, its front towards +Z: a boarded roof on four posts and four wheels. */
function shed(paints: Map<number, Paint>): MeshBuilder {
  const b = new MeshBuilder(0, paints);
  const half = 1.9;
  for (const x of [-0.85, 0.85]) {
    b.box(x, 0.42, 0, 0.16, 0.16, half * 2, BEAM);
    for (const z of [-1.6, 0, 1.6]) b.box(x, 0.5, z, 0.14, 1.45, 0.14, BEAM);
    b.box(x, 1.9, 0, 0.13, 0.13, half * 2, BEAM);
  }
  // The roof, its ridge along the log.
  b.at(0, 0, 0, Math.PI / 2).roof(0, 1.98, 0, half * 2, 1.7, 0.78, 0, 0.22, 0.09, BOARD, BEAM).at(0, 0, 0);
  for (const z of [-1.6, 0, 1.6]) {
    b.box(0, 0.42, z, 1.7, 0.13, 0.13, BEAM);
    b.strut([-0.85, 1.95, z], [0, 2.68, z], 0.1, 0.1, BEAM);
    b.strut([0.85, 1.95, z], [0, 2.68, z], 0.1, 0.1, BEAM);
  }
  // Solid wheels of boards.
  for (const x of [-1.02, 1.02]) for (const z of [-1.25, 1.25]) b.log(x, 0.42, z, 0.42, 0.12, 12, BOARD);
  return b;
}

/** The log that swings under the roof, iron at its head; along Z, hung at its middle. */
function log(paints: Map<number, Paint>): MeshBuilder {
  const b = new MeshBuilder(0, paints);
  b.strut([0, 0, -1.9], [0, 0, 1.75], 0.42, 0.42, BEAM);
  b.strut([0, 0, 1.7], [0, 0, 2.15], 0.5, 0.5, IRON);
  for (const z of [-1.1, 1.1]) {
    b.box(0, -0.24, z, 0.47, 0.48, 0.09, IRON);
    for (const x of [-0.2, 0.2]) b.strut([x, 0.2, z], [x * 2.2, 1.15, z], 0.04, 0.04, IRON);
  }
  return b;
}

export class SiegeView {
  private readonly ladders: InstancedMesh;
  private readonly walks: InstancedMesh;
  private readonly sheds: InstancedMesh;
  private readonly logs: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3(1, 1, 1);
  private readonly e = new Euler(0, 0, 0, 'YXZ');
  private readonly line: WallLine = { x: 0, z: 0, yaw: 0, stretch: 1 };

  constructor(scene: Scene, lib: SurfaceLibrary) {
    const paints = new Map<number, Paint>([
      [BEAM, surfacePaint(lib, 'beam')],
      [BOARD, surfacePaint(lib, 'boards')],
    ]);
    const material = surfaceMaterial(lib, 'siege');
    const make = (name: string, b: MeshBuilder, max: number): InstancedMesh => {
      const mesh = new InstancedMesh(b.build(), material, max);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    this.ladders = make('ladders', ladder(paints), MAX_LADDERS);
    this.walks = make('wall walks', walk(paints), MAX_WALKS);
    this.sheds = make('rams', shed(paints), MAX_RAMS);
    this.logs = make('ram logs', log(paints), MAX_RAMS);
  }

  /** One more of a part at (x, y, z), turned to look along `yaw` and tipped back by `tilt` (0 upright). */
  private put(mesh: InstancedMesh, max: number, x: number, y: number, z: number, yaw: number, tilt = 0, sx = 1, sy = 1): void {
    if (mesh.count >= max) return;
    this.q.setFromEuler(this.e.set(tilt, yaw, 0));
    mesh.setMatrixAt(mesh.count++, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, 1)));
  }

  /** A ladder against a wall cell's line on the face `face` looks to; `up` 0 lying before it … 1 leaning on it. */
  private lean(cell: number, world: World, face: number, up: number): void {
    wallLine(world.nav, cell, this.line);
    const nx = Math.sin(this.line.yaw) * face;
    const nz = Math.cos(this.line.yaw) * face;
    const x = this.line.x + nx * FOOT_M;
    const z = this.line.z + nz * FOOT_M;
    // Looking away from the wall, tipped back onto it; before it is raised it lies out on the ground.
    this.put(this.ladders, MAX_LADDERS, x, heightAtM(x, z) - 0.05, z, Math.atan2(nx, nz), -LEAN * up + (Math.PI / 2 - 0.05) * (1 - up));
  }

  private carried(world: World, r: Regiment): void {
    const fx = Math.sin(r.facingRad);
    const fz = Math.cos(r.facingRad);
    if (r.order === 'storm' && r.gear === 'ladders' && (r.wallWorkS ?? 0) > 0) {
      const cell = wallCellAt(world.nav, r.bombardX, r.bombardZ);
      if (cell >= 0) {
        wallLine(world.nav, cell, this.line);
        const face = (r.anchorX - this.line.x) * Math.sin(this.line.yaw) + (r.anchorZ - this.line.z) * Math.cos(this.line.yaw) > 0 ? 1 : -1;
        const t = Math.min(1, (r.wallWorkS ?? 0) / SIEGE.raiseS);
        for (const c of wallRun(world.nav, cell, SIEGE.ladderCells, (k) => world.nav.wallGate[k] !== 1)) this.lean(c, world, face, t * t * (3 - 2 * t));
        return;
      }
    }
    if (r.gear === 'ladders' || r.gearMaking === 'ladders') {
      // On the shoulders, between the files; while they are being made, on the ground before the front rank.
      const making = r.gear !== 'ladders';
      for (const side of [-1, 0, 1]) {
        const ahead = making ? 1.6 : -LADDER_M / 2;
        const cx = making ? r.anchorX : r.centreX;
        const cz = making ? r.anchorZ : r.centreZ;
        const x = cx + fx * ahead + fz * side * 2.1;
        const z = cz + fz * ahead - fx * side * 2.1;
        this.put(this.ladders, MAX_LADDERS, x, heightAtM(x, z) + (making ? 0.08 : 1.42), z, r.facingRad, Math.PI / 2);
      }
      return;
    }
    // The ram: its men walk under the roof and beside it. Half made, it stands lower.
    const share = r.gear === 'ram' ? 1 : 1 - (r.gearLeftS ?? 0) / SIEGE.gear.ram.makeS;
    if (share < 0.15) return;
    const ahead = r.gear === 'ram' ? 1.0 : 3.2;
    const x = r.anchorX + fx * ahead;
    const z = r.anchorZ + fz * ahead;
    const y = heightAtM(x, z);
    const rise = heightAtM(x + fx * 1.5, z + fz * 1.5) - heightAtM(x - fx * 1.5, z - fz * 1.5);
    const tilt = -Math.atan2(rise, 3);
    this.put(this.sheds, MAX_RAMS, x, y, z, r.facingRad, tilt, 1, 0.3 + 0.7 * share);
    if (r.gear !== 'ram') return;
    const p = r.order === 'storm' || r.order === 'attackBuilding' ? (r.wallWorkS ?? 0) / SIEGE.ramEveryS : 0;
    // Drawn back, let go, and home as the blow falls.
    const swing = p <= 0 ? 0 : p < 0.15 ? 0.55 * (1 - p / 0.15) : p < 0.82 ? -0.85 * Math.sin((((p - 0.15) / 0.67) * Math.PI) / 2) : -0.85 + 1.4 * ((p - 0.82) / 0.18) ** 2;
    this.put(this.logs, MAX_RAMS, x + fx * swing, y + 1.12 + Math.abs(swing) * 0.06, z + fz * swing, r.facingRad, tilt);
  }

  update(world: World): void {
    for (const mesh of [this.ladders, this.walks, this.sheds, this.logs]) mesh.count = 0;
    for (const l of world.ladders ?? []) {
      this.lean(l.cell, world, l.face, 1);
      // Drawn up after them and let down inside.
      this.lean(l.cell, world, -l.face, 1);
    }
    for (const r of world.regiments) {
      if (r.aliveMen === 0) continue;
      if (r.gear || r.gearMaking) this.carried(world, r);
      if (!isOnWall(r) || !r.posts) continue;
      for (const cell of r.posts.cells) {
        if (world.nav.wallHp[cell] === 0) continue;
        wallLine(world.nav, cell, this.line);
        const inward = Math.sin(this.line.yaw) * r.posts.inX + Math.cos(this.line.yaw) * r.posts.inZ > 0 ? 0 : Math.PI;
        this.put(this.walks, MAX_WALKS, this.line.x, heightAtM(this.line.x, this.line.z), this.line.z, this.line.yaw + inward, 0, this.line.stretch);
      }
    }
    for (const mesh of [this.ladders, this.walks, this.sheds, this.logs]) if (mesh.count > 0) mesh.instanceMatrix.needsUpdate = true;
  }
}
