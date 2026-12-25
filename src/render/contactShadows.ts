import { throughHaze } from './atmosphere.ts';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type Scene } from 'three/webgpu';
import { abs, float, length, max, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { TOWN } from '../config.ts';
import { heightAtM, townX, townZ } from '../sim/terrain.ts';
import type { World } from '../sim/world.ts';

// Soft contact shadows on the ground round every building and keep (after anbow1/mediveal-village's): the
// earth darkens where a wall meets it, so a house sits in the ground instead of floating on it, in the sun
// and in its own shadow alike. A patch a building, a rounded square fading from the footprint outwards, laid over
// the ground's own rise and fall (a flat one hung over a slope and cut into the hill behind); all of them one mesh,
// made anew only when the buildings change.

/** A patch is cut into so many squares each way to follow the ground, and lies so far over it (m). */
const CELLS = 9;
const LIFT_M = 0.07;
/** How dark the ground is right under the wall, and how far past the footprint the shade fades out (m). */
const STRENGTH = 0.34;
const FEATHER_M = 2.4;
/** Where there are no shadow maps (Very low) this shade stands for the building's shadow too: darker, longer, and drawn off from the sun (m). */
const ALONE = { strength: 0.36, featherM: 3.4, awayM: 1.3 };

/** How far the patches lag behind the sun before they are laid again (m). */
const AWAY_STEP_M = 0.25;

export class ContactShadows {
  /** The ground's height with the banks under the buildings on it (mounds.ts); set by WorldView. */
  groundAt: (x: number, z: number) => number = heightAtM;
  private readonly mesh: Mesh;
  private signature = '';
  private readonly featherM: number;
  private awayX = 0;
  private awayZ = 0;

  /** `away`: the way shadows fall on the ground (unit), given where no shadow map draws them. */
  constructor(scene: Scene, away: { x: number; z: number } | null = null) {
    this.featherM = away ? ALONE.featherM : FEATHER_M;
    if (away) this.setAway(away.x, away.z);
    // A rounded square: dark inside the footprint (the inner 60% of the quad), fading to nothing at its edge.
    const material = new MeshBasicNodeMaterial({ name: 'contact shadow', transparent: true, depthWrite: false, fog: false });
    // Its fade is widest at the middles of the sides and rounds the corners off, so from above it is no dark tile.
    const p = abs(uv().mul(2).sub(1));
    const d = length(max(p.sub(vec2(0.4, 0.4)), vec2(0, 0))).div(0.6);
    material.colorNode = vec3(0, 0, 0);
    material.opacityNode = float(away ? ALONE.strength : STRENGTH).mul(float(1).sub(smoothstep(0, 1, d))).mul(throughHaze());
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
    this.mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
    this.mesh.name = 'contact shadows';
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** The way shadows fall on the ground now (unit): the patches move over when the sun has gone round some way. */
  setAway(x: number, z: number): void {
    if (Math.hypot(x * ALONE.awayM - this.awayX, z * ALONE.awayM - this.awayZ) < AWAY_STEP_M) return;
    this.awayX = x * ALONE.awayM;
    this.awayZ = z * ALONE.awayM;
    this.signature = '';
  }

  /** Call once a frame; places the shadows again only when a building is added, finished, raised or lost. */
  update(world: World): void {
    let signature = '';
    for (const town of world.towns) {
      signature += `|${town.keepHp > 0 ? 1 : 0}`;
      for (const b of town.plots) if (b) signature += `${b.x | 0},${b.z | 0},${b.level},${b.constructionLeftS > 0 ? 0 : 1};`;
    }
    if (signature === this.signature) return;
    this.signature = signature;
    const position: number[] = [];
    const normal: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    const place = (x: number, z: number, yawRad: number, footprintM: number): void => {
      // The footprint fills the inner 60% of the patch; the rest (at least featherM a side) is the fade.
      const size = Math.max(footprintM / 0.6, footprintM + 2 * this.featherM);
      const c = Math.cos(yawRad);
      const s = Math.sin(yawRad);
      const base = position.length / 3;
      for (let j = 0; j <= CELLS; j++) {
        for (let i = 0; i <= CELLS; i++) {
          const lx = (i / CELLS - 0.5) * size;
          const lz = (j / CELLS - 0.5) * size;
          const px = x + this.awayX + lx * c + lz * s;
          const pz = z + this.awayZ - lx * s + lz * c;
          position.push(px, this.groundAt(px, pz) + LIFT_M, pz);
          normal.push(0, 1, 0);
          uvs.push(i / CELLS, j / CELLS);
          if (i === CELLS || j === CELLS) continue;
          const k = base + j * (CELLS + 1) + i;
          index.push(k, k + CELLS + 1, k + 1, k + 1, k + CELLS + 1, k + CELLS + 2);
        }
      }
    };
    for (const town of world.towns) {
      if (town.keepHp > 0) place(townX(town.side), townZ(town.side), 0, TOWN.keepRadiusM * 2);
      for (const b of town.plots) {
        if (!b || (b.constructionLeftS > 0 && b.level === 1)) continue;
        place(b.x, b.z, b.yawRad, TOWN.buildingRadiusM * 1.6);
      }
    }
    this.mesh.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    g.setIndex(index);
    g.computeBoundingSphere();
    this.mesh.geometry = g;
    this.mesh.visible = index.length > 0;
  }
}
