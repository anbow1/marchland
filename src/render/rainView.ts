import { attribute, cameraPosition, cross, float, mod, mix, normalize, renderGroup, uniform, varying, vec3 } from 'three/tsl';
import { DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, type Node, type Scene, Vector3 } from 'three/webgpu';
import { Rng } from '../core/rng.ts';
import type { Quality } from './quality.ts';
import { WIND_X, WIND_Z } from './wind.ts';

// The rain (sim/weather.ts): streaks in a box of air that goes with the camera, each falling where it is in the world
// (the box wraps round them), slanted by the wind. All on the GPU, in one draw call; nothing is drawn when it is dry.
// Each streak is lit as the air is, by the sky, and thins out towards the far side of the box.

const DROPS: Record<Quality, number> = { ultra: 9000, high: 5200, low: 3000, minimal: 1900 };
/** The box of air (m): across and along, and up and down. */
const BOX_M = 54;
const BOX_HIGH_M = 40;
/** How fast it falls (m/s); how long a streak is (what the eye keeps of it) and how wide. */
const FALL_MS = 17;
const STREAK_M = 1.1;
const WIDE_M = 0.022;
/** The lean of it: metres downwind for each metre fallen. */
const LEAN = 0.16;
/** How much of the light behind a streak hides. */
const OPACITY = 0.34;

export class RainView {
  private readonly mesh: Mesh;
  private readonly fallen = uniform(0).setGroup(renderGroup);
  private readonly amount = uniform(0).setGroup(renderGroup);
  private readonly ahead = uniform(new Vector3()).setGroup(renderGroup);
  private readonly look = new Vector3();

  /** `skyRadiance`: the sky's light, pre-exposed (Lighting). */
  constructor(scene: Scene, quality: Quality, skyRadiance: Node<'float'>) {
    const n = DROPS[quality];
    const rng = new Rng(77);
    const seeds = new Float32Array(n * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng.next();
    const g = new InstancedBufferGeometry();
    // x: which edge of the streak, y: foot or head.
    g.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
    g.instanceCount = n;
    const seed = attribute('aSeed', 'vec4') as Node<'vec4'>;
    const corner = attribute('position', 'vec3') as Node<'vec3'>;
    const m = new MeshBasicNodeMaterial({ name: 'rain', transparent: true, depthWrite: false, side: DoubleSide, fog: false });
    const down = normalize(vec3(WIND_X * LEAN, -1, WIND_Z * LEAN));
    // The box's middle is ahead of the eye: nothing is seen of what falls behind it.
    const middle = cameraPosition.add(this.ahead);
    const box = vec3(BOX_M, BOX_HIGH_M, BOX_M);
    const pace = seed.w.mul(0.3).add(0.85);
    const at = seed.xyz.mul(box).add(down.mul(this.fallen.mul(pace)));
    const place = mod(at.sub(middle).add(box.mul(0.5)), box).add(middle).sub(box.mul(0.5));
    const toEye = cameraPosition.sub(place);
    const distanceM = toEye.length();
    const across = normalize(cross(down, toEye));
    // Never thinner than about a pixel, or it breaks into dots; the farther ones paler instead.
    const wide = float(WIDE_M).max(distanceM.mul(0.0011));
    m.positionNode = place.add(across.mul(corner.x.mul(wide))).sub(down.mul(corner.y.mul(STREAK_M)));
    const paler = float(1).sub(distanceM.sub(8).div(BOX_M * 0.62).clamp(0, 1));
    const near = distanceM.sub(3).div(7).clamp(0, 1);
    // Some drops come only when it pours.
    const here = seed.w.lessThan(this.amount).select(float(1), float(0));
    m.opacityNode = varying(paler.mul(near).mul(here).mul(mix(float(0.55), float(1), seed.x)).mul(OPACITY), 'vRain').mul(corner.y.mul(float(1).sub(corner.y)).mul(4));
    m.colorNode = vec3(0.86, 0.93, 1).mul(skyRadiance).mul(1.35);
    this.mesh = new Mesh(g, m);
    this.mesh.name = 'rain';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  /** Per frame: `amount` 0–1 how hard it rains; `forward` the way the camera looks. The clock is the picture's. */
  update(amount: number, forward: Vector3, frameSeconds: number): void {
    this.mesh.visible = amount > 0.01;
    this.amount.value = amount;
    if (!this.mesh.visible) return;
    this.fallen.value = (this.fallen.value + FALL_MS * frameSeconds) % 100_000;
    this.ahead.value.copy(this.look.copy(forward).multiplyScalar(BOX_M * 0.36));
  }
}
