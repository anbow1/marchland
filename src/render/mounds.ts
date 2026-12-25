import { BufferAttribute, BufferGeometry, type Material, Mesh, type Scene } from 'three/webgpu';
import { MAP } from '../config.ts';
import { fbm2 } from '../core/noise.ts';
import { heightAtM } from '../sim/terrain.ts';
import type { World } from '../sim/world.ts';
import { groundUnder, sizeOf } from './townView.ts';

// The ground banked up under every building on a slope. A building stands level on the highest ground under it;
// earth is thrown up beneath it to that height and falls away to the land round it, as a real house platform
// does. The bank wears the terrain's own material, which is laid by position in the world, so the turf, the yard's
// trodden earth and the road to the door run up over it without a seam. (It was a square block of rubble stone,
// and half the town stood on a stone tray.)

/** The level part, m from the building's middle: to each side, behind, and before the door, where the yard is. */
const LEVEL = { side: 4.5, back: 4.4, front: 5.2 };
/** A watchtower's footing is narrower than a house's plot. */
const TOWER_SHARE = 0.68;
/** The bank's width, m: so much, and so much more for every metre it has to fall, and no more than this. */
const BANK_M = 1.5;
const BANK_PER_M = 1.7;
const BANK_MAX_M = 4.2;
/** No bank under a building whose ground falls less than this, m. */
const FLAT_M = 0.06;
/** How far the edge wanders in and out, m, and over what length. */
const RAGGED_M = 0.9;
const RAGGED_OVER_M = 3.4;
/** The foot of the bank dives this far under the turf, so its edge never shows as a lip, m. */
const DIVE_M = 0.07;
/** The land's own slope is read over this length either way, as the terrain's mesh (cells of 4 m) shows it, m. */
const LAND_STEP_M = 3;
/** The bank is lit as if it were so much of its true slope: under a low sun a bank turned from it showed as a hard dark fold. */
const LIT_SLOPE = 0.7;
/** Where the bank is cut across, as shares of its width out from the level part. */
const CUTS = [0.16, 0.38, 0.62, 0.84, 1] as const;
/** Mounds are looked up by squares of this size, m. */
const SQUARE_M = 12;

interface Mound {
  x: number;
  z: number;
  cos: number;
  sin: number;
  top: number;
  share: number;
  bankM: number;
}

/** 1 on the level part, falling to 0 at the foot of the bank; (lx, lz) in the building's own turned metres. */
function shareAt(m: Mound, lx: number, lz: number, wander: number): number {
  const ox = Math.max(0, Math.abs(lx) - LEVEL.side * m.share);
  const oz = Math.max(0, (lz > 0 ? lz - LEVEL.front * m.share : -lz - LEVEL.back * m.share));
  const out = Math.hypot(ox, oz);
  if (out <= 0) return 1;
  const t = Math.min(1, Math.max(0, out + wander * Math.min(1, out)) / m.bankM);
  return 1 - t * t * (3 - 2 * t);
}

const wanderAt = (x: number, z: number): number => fbm2(x / RAGGED_OVER_M, z / RAGGED_OVER_M, 2, MAP.terrainSeed + 71) * RAGGED_M;

export class Mounds {
  private readonly mesh: Mesh;
  private signature = '';
  private readonly squares = new Map<number, Mound[]>();

  /** `material`: the terrain's own. */
  constructor(scene: Scene, material: Material) {
    // One triangle of no size to begin with: an empty geometry breaks the shader warm-up.
    this.mesh = new Mesh(surface([0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 2]), material);
    this.mesh.name = 'mounds';
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Where someone stands at a point, m: on the land, or on the bank of a building there. */
  readonly groundAt = (x: number, z: number): number => {
    const h = heightAtM(x, z);
    const near = this.squares.get(squareOf(x, z));
    if (!near) return h;
    let y = h;
    for (const m of near) {
      const dx = x - m.x;
      const dz = z - m.z;
      const w = shareAt(m, dx * m.cos - dz * m.sin, dx * m.sin + dz * m.cos, 0);
      if (w > 0) y = Math.max(y, h + (m.top - h) * w);
    }
    return y;
  };

  /** Call once a frame, before what stands on the ground is placed; banks the earth anew only when the buildings change. */
  update(world: World): void {
    let signature = '';
    for (const town of world.towns) for (const b of town.plots) if (b) signature += `${b.x.toFixed(1)},${b.z.toFixed(1)},${b.yawRad.toFixed(2)},${b.kind === 'tower' ? 't' : b.level};`;
    if (signature === this.signature) return;
    this.signature = signature;
    this.squares.clear();
    const position: number[] = [];
    const normal: number[] = [];
    const index: number[] = [];
    for (const town of world.towns) {
      for (const b of town.plots) {
        if (!b) continue;
        const [low, high] = groundUnder(b.x, b.z, b.yawRad);
        if (high - low < FLAT_M) continue;
        const m: Mound = {
          x: b.x,
          z: b.z,
          cos: Math.cos(b.yawRad),
          sin: Math.sin(b.yawRad),
          top: high,
          share: (b.kind === 'tower' ? TOWER_SHARE : 1) * Math.max(1, sizeOf(b.kind, b.level)),
          bankM: Math.min(BANK_MAX_M, BANK_M + BANK_PER_M * (high - low)),
        };
        this.note(m);
        lay(m, position, normal, index);
      }
    }
    this.mesh.geometry.dispose();
    this.mesh.geometry = surface(position, normal, index);
    this.mesh.visible = index.length > 0;
  }

  private note(m: Mound): void {
    const reach = LEVEL.front * m.share + m.bankM + RAGGED_M;
    for (let x = Math.floor((m.x - reach) / SQUARE_M); x <= Math.floor((m.x + reach) / SQUARE_M); x++) {
      for (let z = Math.floor((m.z - reach) / SQUARE_M); z <= Math.floor((m.z + reach) / SQUARE_M); z++) {
        const key = x * 4096 + z;
        const list = this.squares.get(key);
        if (list) list.push(m);
        else this.squares.set(key, [m]);
      }
    }
  }
}

function surface(position: number[], normal: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  // The terrain's plane has one, and the same layout of buffers draws with the same compiled pipeline.
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

const squareOf = (x: number, z: number): number => Math.floor(x / SQUARE_M) * 4096 + Math.floor(z / SQUARE_M);

/** Adds one mound's surface: a grid turned with the building, one great square on the level part and cuts close together down the bank. */
function lay(m: Mound, position: number[], normal: number[], index: number[]): void {
  const reach = m.bankM + RAGGED_M;
  const lines = (from: number, to: number): number[] => [
    ...[...CUTS].reverse().map((c) => -from * m.share - c * reach),
    -from * m.share,
    0,
    to * m.share,
    ...CUTS.map((c) => to * m.share + c * reach),
  ];
  const xs = lines(LEVEL.side, LEVEL.side);
  const zs = lines(LEVEL.back, LEVEL.front);
  const px = (lx: number, lz: number): number => m.x + lx * m.cos + lz * m.sin;
  const pz = (lx: number, lz: number): number => m.z - lx * m.sin + lz * m.cos;
  const share = (lx: number, lz: number): number => shareAt(m, lx, lz, wanderAt(px(lx, lz), pz(lx, lz)));
  const base = position.length / 3;
  const raised: number[] = [];
  const e = 0.4;
  for (const lz of zs) {
    for (const lx of xs) {
      const x = px(lx, lz);
      const z = pz(lx, lz);
      const h = heightAtM(x, z);
      const w = share(lx, lz);
      const over = m.top - h;
      position.push(x, h + over * w - DIVE_M * (1 - w), z);
      raised.push(over * w);
      // The land's slope, less of it the higher the bank covers it, and the bank's own. At the foot only the land's is
      // left, so the light runs on from the turf to the bank without a crease.
      const ax = (LIT_SLOPE * over * (share(lx + e, lz) - share(lx - e, lz))) / (2 * e);
      const az = (LIT_SLOPE * over * (share(lx, lz + e) - share(lx, lz - e))) / (2 * e);
      const gx = ((heightAtM(x + LAND_STEP_M, z) - heightAtM(x - LAND_STEP_M, z)) / (2 * LAND_STEP_M)) * (1 - w) + ax * m.cos + az * m.sin;
      const gz = ((heightAtM(x, z + LAND_STEP_M) - heightAtM(x, z - LAND_STEP_M)) / (2 * LAND_STEP_M)) * (1 - w) - ax * m.sin + az * m.cos;
      const l = Math.hypot(gx, 1, gz);
      normal.push(-gx / l, 1 / l, -gz / l);
    }
  }
  const n = xs.length;
  for (let j = 0; j + 1 < zs.length; j++) {
    for (let i = 0; i + 1 < n; i++) {
      const k = j * n + i;
      // Where the bank does not rise over the land there is nothing to draw.
      if (Math.max(raised[k] as number, raised[k + 1] as number, raised[k + n] as number, raised[k + n + 1] as number) < 0.02) continue;
      index.push(base + k, base + k + n, base + k + 1, base + k + 1, base + k + n, base + k + n + 1);
    }
  }
}
