import { throughHaze } from './atmosphere.ts';
import { float, length, smoothstep, uv, vec3 } from 'three/tsl';
import { DynamicDrawUsage, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, type Scene } from 'three/webgpu';
import { ARMY, CAMPAIGN, PEOPLE } from '../config.ts';
import { heightAtM } from '../sim/terrain.ts';

// The soft shade under a man, a horse or a gun where there are no shadow maps (Very low). Without it the
// ranks float over the grass. One quad each, laid on the slope and drawn in one call. After Żelazna Kurtyna's
// blobs under its tanks.

const CAPACITY = 2 * Math.max(ARMY.maxSoldiersPerSide, CAMPAIGN.maxSoldiersPerSide) + 2 * PEOPLE.maxPerSide + 256;
/** How dark the ground is under the middle of a figure. */
const STRENGTH = 0.5;
/** The shade lies this high over the ground (m), and this far off from the sun, in heights of a man's waist: his shadow starts at his feet and falls away. */
const LIFT_M = 0.05;
const AWAY = 0.28;

export class FigureShadows {
  /** The ground's height with the banks under the buildings on it (mounds.ts); set by WorldView. */
  groundAt: (x: number, z: number) => number = heightAtM;
  private readonly mesh: InstancedMesh;
  private count = 0;

  /** `awayX`, `awayZ`: the way shadows fall on the ground (unit), from the sun. */
  constructor(
    scene: Scene,
    public awayX: number,
    public awayZ: number,
  ) {
    const material = new MeshBasicNodeMaterial({ name: 'figure shadow', transparent: true, depthWrite: false, fog: false });
    material.colorNode = vec3(0, 0, 0);
    material.opacityNode = float(STRENGTH).mul(float(1).sub(smoothstep(0.15, 1, length(uv().mul(2).sub(1))))).mul(throughHaze());
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, CAPACITY);
    this.mesh.name = 'figure shadows';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** Call before the views write their figures. */
  begin(): void {
    this.count = 0;
  }

  /** The shade of a figure at (x, z) turned by `yaw`, `across` and `along` metres from edge to edge at its darkest half. */
  add(x: number, z: number, yaw: number, across: number, along: number): void {
    if (this.count >= CAPACITY) return;
    const cx = x + this.awayX * AWAY * across;
    const cz = z + this.awayZ * AWAY * across;
    const y = this.groundAt(cx, cz);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    // Twice the size: the outer half is the fade.
    const w = across * 2;
    const l = along * 2;
    const e = this.mesh.instanceMatrix.array as Float32Array;
    const o = this.count++ * 16;
    // The quad's two sides follow the ground's slope under them, so its edges neither sink nor hover.
    e[o] = c * w;
    e[o + 1] = this.groundAt(cx + (c * w) / 2, cz - (s * w) / 2) - this.groundAt(cx - (c * w) / 2, cz + (s * w) / 2);
    e[o + 2] = -s * w;
    e[o + 3] = 0;
    e[o + 4] = 0;
    e[o + 5] = 1;
    e[o + 6] = 0;
    e[o + 7] = 0;
    e[o + 8] = s * l;
    e[o + 9] = this.groundAt(cx + (s * l) / 2, cz + (c * l) / 2) - this.groundAt(cx - (s * l) / 2, cz - (c * l) / 2);
    e[o + 10] = c * l;
    e[o + 11] = 0;
    e[o + 12] = cx;
    e[o + 13] = y + LIFT_M;
    e[o + 14] = cz;
    e[o + 15] = 1;
  }

  /** Call once every figure is written. */
  end(): void {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
