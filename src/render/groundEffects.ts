import { abs, attribute, dot, float, length, normalView, pow, smoothstep, uv, vec3 } from 'three/tsl';
import { BoxGeometry, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, type Scene, Vector3 } from 'three/webgpu';
import { UNITS } from '../config.ts';
import { heightAtM, isWater } from '../sim/terrain.ts';
import type { World } from '../sim/world.ts';
import { nearFade } from './atmosphere.ts';
import { sendUsed } from './instancing.ts';
import type { Quality } from './quality.ts';
import type { ViewCull } from './viewCull.ts';
import { WIND_X, WIND_Z } from './wind.ts';

// What horses and shot do to the ground, after Żelazna Kurtyna's vehicle dust, shell bursts and scorch marks: dust
// behind horses at the gallop, earth thrown up where a ball or a bomb comes down, and the torn, dark patch it leaves.
// Fixed pools (the oldest gives way), three draw calls, nothing drawn while nothing happens.

/** How much of each a preset has. Very low has only the thrown earth: its see-through layers cost it most. */
const BUDGET: Record<Quality, { puffs: number; marks: number }> = {
  ultra: { puffs: 480, marks: 192 },
  high: { puffs: 260, marks: 96 },
  low: { puffs: 120, marks: 48 },
  minimal: { puffs: 0, marks: 0 },
};
/** A horse raises dust above this pace (m/s: ArmyView's gallop), so many puffs a second, no farther than this from the eye (m). */
const DUST_FROM_MS = 4.5;
const DUST_PER_S = 1.1;
const DUST_REACH_M = 170;
/** A puff of dust: how long it hangs (s), its size at first and how many times that at the end, how dense at most. */
const PUFF_S = 2.6;
const PUFF_M = 0.45;
const PUFF_SWELL = 3.2;
const PUFF_DENSITY = 0.5;
/** The share of the wind's pace (m/s) dust drifts at. */
const DRIFT_MS = 0.9;
/** Earth thrown up by one shot: clods in all and at once, their life (s) and size (m), and the puffs of dust with them. */
const CLODS = 120;
const CLODS_A_SHOT = 14;
const CLOD_S = 1.5;
const CLOD_M = 0.26;
const PUFFS_A_SHOT = 7;
const GRAVITY = 9.81;
/** The mark a shot leaves: its size (m) and how dark it is. It stays until the pool comes round to it. */
const MARK_M = 3.4;
const MARK_DARK = 0.72;

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  spin: number;
  ageS: number;
}

export class GroundEffects {
  private readonly puffs: Bit[] = [];
  private readonly clods: Bit[] = [];
  private readonly dust: InstancedMesh | null = null;
  private readonly density: InstancedBufferAttribute | null = null;
  private readonly earth: InstancedMesh;
  private readonly marks: InstancedMesh | null = null;
  private readonly most: { puffs: number; marks: number };
  private nextPuff = 0;
  private nextClod = 0;
  private nextMark = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly axis = new Vector3(0.6, 0.3, 0.74).normalize();

  constructor(scene: Scene, quality: Quality) {
    this.most = BUDGET[quality];
    this.earth = new InstancedMesh(new BoxGeometry(1, 0.8, 0.9), new MeshStandardNodeMaterial({ name: 'thrown earth', color: new Color(0x4a3826), roughness: 1 }), CLODS);
    this.earth.name = 'thrown earth';
    this.ready(scene, this.earth);
    if (this.most.puffs > 0) {
      const ball = new IcosahedronGeometry(1, 1);
      this.density = new InstancedBufferAttribute(new Float32Array(this.most.puffs), 1);
      this.density.setUsage(DynamicDrawUsage);
      ball.setAttribute('aFade', this.density);
      const material = new MeshStandardNodeMaterial({ name: 'dust', color: 0xa8926c, roughness: 1, transparent: true, depthWrite: false });
      const facing = pow(abs(dot(normalView, vec3(0, 0, 1))), float(1.8));
      material.opacityNode = attribute('aFade', 'float').mul(facing).mul(nearFade());
      this.dust = new InstancedMesh(ball, material, this.most.puffs);
      this.dust.name = 'dust';
      this.dust.renderOrder = 2;
      this.ready(scene, this.dust);
    }
    if (this.most.marks > 0) {
      const material = new MeshBasicNodeMaterial({ name: 'shot mark', transparent: true, depthWrite: false });
      material.colorNode = vec3(0.028, 0.02, 0.013);
      material.opacityNode = float(MARK_DARK).mul(float(1).sub(smoothstep(0.25, 1, length(uv().mul(2).sub(1)))));
      material.polygonOffset = true;
      material.polygonOffsetFactor = -3;
      material.polygonOffsetUnits = -3;
      this.marks = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, this.most.marks);
      this.marks.name = 'shot marks';
      this.marks.renderOrder = 1;
      this.ready(scene, this.marks);
    }
  }

  private ready(scene: Scene, mesh: InstancedMesh): void {
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(mesh);
  }

  /** A ball or a bomb came down at (x, z). */
  shotFell(x: number, z: number): void {
    const wet = isWater(x, z);
    const y = heightAtM(x, z);
    if (!wet) {
      for (let i = 0; i < CLODS_A_SHOT; i++) {
        const a = Math.random() * Math.PI * 2;
        const out = 0.8 + Math.random() * 2.6;
        const clod: Bit = { x, y: y + 0.1, z, vx: Math.cos(a) * out, vy: 3.2 + Math.random() * 3.8, vz: Math.sin(a) * out, size: CLOD_M * (0.5 + Math.random()), spin: (Math.random() - 0.5) * 16, ageS: 0 };
        if (this.clods.length < CLODS) this.clods.push(clod);
        else this.clods[this.nextClod++ % CLODS] = clod;
      }
      this.mark(x, z);
    }
    for (let i = 0; i < PUFFS_A_SHOT; i++) {
      const a = Math.random() * Math.PI * 2;
      this.puff(x + Math.cos(a) * 0.4, y + 0.3, z + Math.sin(a) * 0.4, Math.cos(a) * 1.3, 0.9 + Math.random() * 1.1, Math.sin(a) * 1.3, PUFF_M * (1.3 + Math.random() * 0.7));
    }
  }

  private puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number): void {
    if (this.most.puffs === 0) return;
    const bit: Bit = { x, y, z, vx, vy, vz, size, spin: 0, ageS: 0 };
    if (this.puffs.length < this.most.puffs) this.puffs.push(bit);
    else this.puffs[this.nextPuff++ % this.most.puffs] = bit;
  }

  /** Lays the torn patch on the slope under it. */
  private mark(x: number, z: number): void {
    if (!this.marks) return;
    const size = MARK_M * (0.8 + Math.random() * 0.5);
    const turn = Math.random() * Math.PI;
    const c = Math.cos(turn) * size;
    const s = Math.sin(turn) * size;
    const i = this.nextMark % this.most.marks;
    this.nextMark++;
    // Its two sides follow the ground's slope (as figureShadows.ts lays the shade under a man).
    const riseA = heightAtM(x + c / 2, z - s / 2) - heightAtM(x - c / 2, z + s / 2);
    const riseB = heightAtM(x + s / 2, z + c / 2) - heightAtM(x - s / 2, z - c / 2);
    this.m.set(c, 0, s, x, riseA, 1, riseB, heightAtM(x, z) + 0.05, -s, 0, c, z, 0, 0, 0, 1);
    this.marks.setMatrixAt(i, this.m);
    this.marks.count = Math.max(this.marks.count, i + 1);
    this.marks.instanceMatrix.needsUpdate = true;
  }

  update(world: World, cull: ViewCull, frameSeconds: number): void {
    if (this.dust) this.raiseDust(world, cull, frameSeconds);
    let n = 0;
    for (const clod of this.clods) {
      clod.ageS += frameSeconds;
      if (clod.ageS >= CLOD_S) continue;
      clod.vy -= GRAVITY * frameSeconds;
      clod.x += clod.vx * frameSeconds;
      clod.z += clod.vz * frameSeconds;
      const ground = heightAtM(clod.x, clod.z);
      clod.y = Math.max(ground, clod.y + clod.vy * frameSeconds);
      if (clod.y === ground) clod.vx = clod.vz = 0;
      // It lies a moment, then shrinks away.
      const size = clod.size * Math.min(1, (CLOD_S - clod.ageS) / 0.3);
      this.q.setFromAxisAngle(this.axis, clod.spin * (clod.y > ground ? clod.ageS : 1));
      this.earth.setMatrixAt(n++, this.m.compose(this.p.set(clod.x, clod.y, clod.z), this.q, this.s.setScalar(size)));
    }
    this.earth.count = n;
    if (n > 0) sendUsed(n, this.earth.instanceMatrix);
    if (!this.dust || !this.density) return;
    const density = this.density.array as Float32Array;
    this.q.identity();
    n = 0;
    for (const puff of this.puffs) {
      puff.ageS += frameSeconds;
      if (puff.ageS >= PUFF_S) continue;
      const t = puff.ageS / PUFF_S;
      const drag = Math.exp(-puff.ageS * 1.6);
      puff.x += (puff.vx * drag + WIND_X * DRIFT_MS * t) * frameSeconds;
      puff.y += puff.vy * drag * frameSeconds;
      puff.z += (puff.vz * drag + WIND_Z * DRIFT_MS * t) * frameSeconds;
      const size = puff.size * (1 + (PUFF_SWELL - 1) * Math.sqrt(t));
      this.dust.setMatrixAt(n, this.m.compose(this.p.set(puff.x, puff.y, puff.z), this.q, this.s.set(size, size * 0.7, size)));
      density[n++] = PUFF_DENSITY * Math.min(1, t * 8) * (1 - t) ** 1.4;
    }
    this.dust.count = n;
    if (n > 0) sendUsed(n, this.dust.instanceMatrix, this.density);
  }

  private raiseDust(world: World, cull: ViewCull, frameSeconds: number): void {
    const chance = DUST_PER_S * frameSeconds;
    for (const r of world.regiments) {
      if (r.aliveMen === 0 || !UNITS[r.kind].cavalry) continue;
      for (const s of r.soldiers) {
        if (!s.alive || Math.random() >= chance || s.vx * s.vx + s.vz * s.vz < DUST_FROM_MS * DUST_FROM_MS) continue;
        const y = heightAtM(s.x, s.z);
        if (cull.distanceSq(s.x, y, s.z) > DUST_REACH_M * DUST_REACH_M || !cull.sees(s.x, y, s.z, 3) || isWater(s.x, s.z)) continue;
        this.puff(s.x - Math.sin(s.headingRad) * 0.9, y + 0.25, s.z - Math.cos(s.headingRad) * 0.9, s.vx * 0.25, 0.5 + Math.random() * 0.4, s.vz * 0.25, PUFF_M * (0.8 + Math.random() * 0.6));
      }
    }
  }
}
