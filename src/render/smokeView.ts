import { abs, dot, normalView, pow, vec3 } from 'three/tsl';
import { nearFade } from './atmosphere.ts';
import { gale, WIND_X, WIND_Z } from './wind.ts';
import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, type Scene, Vector3 } from 'three/webgpu';

// Smoke from the chimneys of houses with people in them and of workshops at work, from the smelter's
// furnace and its charcoal clamp: the quickest way to see from afar which buildings are busy. Each
// source sends up a column of puffs that rise, drift with the wind, swell and thin away; a puff is a
// low ball, so it reads the same from every side of the camera.

const PUFFS_PER_SOURCE = 10;
const MAX_SOURCES = 220;
/** At most this many burning buildings smoke at once (the worst fights are at one gate). */
export const MAX_FIRES = 24;
/** A fire's column is this many times as thick with puffs as a chimney's; its lowest ones are lit from below. */
const PUFFS_WHEN_BURNING = 3;
const FLAME_SHARE = 0.16;
/** Seconds a puff takes to rise and vanish, how high it gets, and how far the wind takes it. */
const LIFE_S = 6;
const RISE_M = 7;
const DRIFT_M = 3.2;
/** How dense a puff is through its middle, and how softly it thins to its rim. */
const PUFF_OPACITY = 0.36;
const PUFF_SOFT = 1.5;

export class SmokeView {
  private readonly mesh: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly s = new Vector3();
  private readonly c = new Color();
  private timeS = 0;

  constructor(scene: Scene) {
    const material = new MeshStandardNodeMaterial({ name: 'smoke', color: 0xb8b4ae, roughness: 1, metalness: 0, transparent: true, depthWrite: false });
    // Thin at the rim and thicker through the middle: a soft puff, not a grey ball.
    material.opacityNode = pow(abs(dot(normalView, vec3(0, 0, 1))), PUFF_SOFT).mul(PUFF_OPACITY).mul(nearFade());
    this.mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), material, (MAX_SOURCES + MAX_FIRES * PUFFS_WHEN_BURNING) * PUFFS_PER_SOURCE);
    this.mesh.name = 'smoke';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = 4;
    this.mesh.setColorAt(0, new Color(1, 1, 1));
    scene.add(this.mesh);
  }

  /** `sources` holds x, y, z for each smoking point, `count` of them; `fires` x, y, z and how badly it burns (0–1). */
  update(sources: Float32Array, count: number, frameSeconds: number, fires: Float32Array, firesCount: number): void {
    this.timeS += frameSeconds;
    let n = 0;
    const sourcesShown = Math.min(count, MAX_SOURCES);
    for (let i = 0; i < sourcesShown + firesCount; i++) {
      const fire = i - sourcesShown;
      const list = fire < 0 ? sources : fires;
      const at = fire < 0 ? i * 3 : fire * 4;
      const sx = list[at] as number;
      const sy = list[at + 1] as number;
      const sz = list[at + 2] as number;
      const burns = fire < 0 ? 0 : (list[at + 3] as number);
      // Each source on its own beat, so neighbouring chimneys do not puff in step; by its place, not its number, so
      // that a column goes on as it was when a neighbour's fire goes out.
      const own = Math.abs(Math.sin(sx * 12.9898 + sz * 78.233) * 437.5453) % 1;
      const offset = own * LIFE_S;
      const puffs = fire < 0 ? PUFFS_PER_SOURCE : Math.round(PUFFS_PER_SOURCE * (1 + (PUFFS_WHEN_BURNING - 1) * burns));
      for (let k = 0; k < puffs; k++) {
        const t = (((this.timeS + offset) / LIFE_S + k / puffs) % 1 + 1) % 1;
        const drift = DRIFT_M * t * t * (1 + 1.9 * gale.value);
        // Each puff wanders a little sideways on its own beat, so the column is ragged, not a stack of balls.
        const seed = own * 73.1 + k * 3.17;
        const wobble = 0.25 + 0.6 * t;
        const wx = Math.sin(this.timeS * 0.7 + seed) * wobble;
        const wz = Math.cos(this.timeS * 0.53 + seed * 1.7) * wobble;
        this.p.set(sx + WIND_X * drift + wx, sy + RISE_M * t * (1 - 0.45 * gale.value), sz + WIND_Z * drift + wz);
        // Swells as it rises, then shrinks away at the top in place of fading.
        const size = (0.22 + 1.15 * t) * (0.8 + 0.4 * Math.abs(Math.sin(seed))) * (t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1);
        const swell = fire < 0 ? size : size * (1.7 + burns);
        this.s.set(swell, swell * 0.7, swell * 0.9);
        this.mesh.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
        // Darker and denser at the chimney, paler as it thins.
        const tone = fire < 0 ? 0.55 + 0.45 * t : 0.1 + 0.22 * t;
        const flame = fire < 0 || t > FLAME_SHARE ? 0 : burns * (1 - t / FLAME_SHARE);
        this.mesh.setColorAt(n, this.c.setRGB(tone + 5 * flame, tone + 1.7 * flame, tone * 0.97 + 0.2 * flame));
        n++;
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
