import { abs, attribute, cameraPosition, cross, float, length, mix, normalize, renderGroup, sin, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, type Node, PlaneGeometry, Raycaster, type Scene, Vector3 } from 'three/webgpu';
import type { Building } from '../sim/economy.ts';
import { groundUnder } from './townView.ts';
import { lamps } from './atmosphere.ts';
import { MAX_FIRES } from './smokeView.ts';
import { gale, WIND_X, WIND_Z } from './wind.ts';

// The flames of a burning building (sim/fires.ts): tongues of fire standing on its roof where the roof is, found once by
// looking down on the model, more and taller the better it burns, bent by the wind. After dark their light lies on the
// ground round the house. Two draw calls for all the fires on the map. The smoke is smokeView.ts's.

/** Tongues of fire on one building at its fullest; how tall and wide the biggest are (m). */
const TONGUES = 14;
const TALL_M = 3.6;
const WIDE_M = 1.9;
/** They stand within this of the building's middle (m), their feet this far under the roof's skin. */
const ROUND_M = 3.4;
const SUNK_M = 0.35;
/** The light on the ground: how far it reaches (m). */
const GLOW_M = 15;
/** The lamps' brightness (daylight.ts) by day, when the fire lights nothing, and in the dark. */
const LAMPS_BY_DAY = 1.15;
const LAMPS_BY_NIGHT = 1.9;

export class FlamesView {
  private readonly tongues: Mesh;
  private readonly at: InstancedBufferAttribute;
  private readonly glow: Mesh;
  private readonly glowAt: InstancedBufferAttribute;
  private readonly clock = uniform(0).setGroup(renderGroup);
  /** Where the roof of each burning building is: x, y, z of each tongue's foot. */
  private readonly roofs = new WeakMap<Building, Float32Array>();
  private readonly ray = new Raycaster();
  private readonly from = new Vector3();
  private readonly down = new Vector3(0, -1, 0);

  constructor(scene: Scene) {
    const card = new InstancedBufferGeometry();
    card.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    card.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    card.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new InstancedBufferAttribute(new Float32Array(MAX_FIRES * TONGUES * 4), 4).setUsage(DynamicDrawUsage);
    card.setAttribute('aFlame', this.at);
    card.instanceCount = 0;
    const m = new MeshBasicNodeMaterial({ name: 'flames', transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: AdditiveBlending });
    const flame = attribute('aFlame', 'vec4') as Node<'vec4'>;
    const corner = attribute('position', 'vec3') as Node<'vec3'>;
    const foot = flame.xyz;
    // Each on its own beat, by its place.
    const own = sin(foot.x.mul(12.99).add(foot.z.mul(78.23))).mul(43.7).fract();
    const beat = this.clock.add(own.mul(17));
    const toEye = normalize(cameraPosition.sub(foot));
    const across = normalize(cross(vec3(0, 1, 0), toEye));
    // Upright, but leaning back to the eye: seen from above it is a flame still, not a line.
    const up = normalize(vec3(0, 1, 0).add(cross(toEye, across).mul(0.8)));
    const tall = flame.w.mul(TALL_M).mul(own.mul(0.6).add(0.55)).mul(sin(beat.mul(5.3)).mul(0.14).add(sin(beat.mul(8.9)).mul(0.08)).add(1));
    const wide = flame.w.mul(0.6).add(0.4).mul(WIDE_M).mul(own.mul(0.5).add(0.7));
    const bent = vec3(WIND_X, -0.35, WIND_Z).mul(gale.mul(0.75).add(0.16)).mul(corner.y.mul(corner.y)).mul(tall);
    m.positionNode = foot.add(across.mul(corner.x.mul(wide))).add(up.mul(corner.y.mul(tall))).add(bent);
    const y = uv().y;
    const t = varying(beat, 'vFlameBeat');
    // Two waves run up the tongue and break its edges; it narrows to a tip.
    const wave = sin(y.mul(6).sub(t.mul(7.5))).mul(0.16).add(sin(y.mul(13).sub(t.mul(12.5)).add(t)).mul(0.08)).mul(y.add(0.15));
    const x = abs(uv().x.sub(0.5).add(wave));
    const half = float(1).sub(y).pow(0.65).mul(0.4);
    const body = smoothstep(0, 1, half.sub(x).div(0.26)).mul(smoothstep(0, 0.14, y)).mul(smoothstep(0, 0.25, float(1).sub(y)));
    const heat = body.mul(float(1.15).sub(y.mul(0.75)));
    m.colorNode = mix(vec3(0.95, 0.16, 0.02), vec3(1.9, 0.95, 0.28), smoothstep(0.25, 0.85, heat)).mul(1.35);
    m.opacityNode = body.mul(varying(flame.w.mul(2.5).min(1), 'vFlameSize'));
    this.tongues = new Mesh(card, m);
    this.tongues.name = 'flames';
    this.tongues.frustumCulled = false;
    this.tongues.visible = false;
    this.tongues.renderOrder = 4;

    const disc = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2);
    disc.setAttribute('position', plane.getAttribute('position'));
    disc.setAttribute('uv', plane.getAttribute('uv'));
    disc.setIndex(plane.getIndex());
    this.glowAt = new InstancedBufferAttribute(new Float32Array(MAX_FIRES * 4), 4).setUsage(DynamicDrawUsage);
    disc.setAttribute('aGlow', this.glowAt);
    disc.instanceCount = 0;
    const g = new MeshBasicNodeMaterial({ name: 'fire light', transparent: true, depthWrite: false, fog: false, blending: AdditiveBlending });
    const light = attribute('aGlow', 'vec4') as Node<'vec4'>;
    g.positionNode = light.xyz.add((attribute('position', 'vec3') as Node<'vec3'>).mul(GLOW_M));
    const far = length(uv().mul(2).sub(1));
    const flicker = sin(this.clock.mul(9.1).add(light.x)).mul(0.08).add(sin(this.clock.mul(5.7).add(light.z)).mul(0.1)).add(1);
    g.colorNode = vec3(1, 0.42, 0.11);
    g.opacityNode = float(1).sub(smoothstep(0, 1, far)).pow(1.6).mul(varying(light.w.mul(flicker).mul(smoothstep(LAMPS_BY_DAY, LAMPS_BY_NIGHT, lamps)).mul(0.17), 'vFireLight'));
    g.depthTest = false;
    this.glow = new Mesh(disc, g);
    this.glow.name = 'fire light';
    this.glow.frustumCulled = false;
    this.glow.visible = false;
    this.glow.renderOrder = 2;
    scene.add(this.tongues, this.glow);
  }

  /** The heads of the tongues on this building's roof: looked down on once, where the model is (its burning is long enough to pay for it). */
  private roofOf(b: Building, model: Mesh): Float32Array {
    let feet = this.roofs.get(b);
    if (feet) return feet;
    feet = new Float32Array(TONGUES * 3);
    model.updateMatrixWorld();
    const ground = groundUnder(b.x, b.z, b.yawRad)[1];
    for (let k = 0; k < TONGUES; k++) {
      // A sunflower's spread: even, and never in rows; the first ones nearest the middle.
      const r = ROUND_M * Math.sqrt((k + 0.4) / TONGUES);
      const a = k * 2.399963 + b.x;
      const x = b.x + Math.cos(a) * r;
      const z = b.z + Math.sin(a) * r;
      this.ray.set(this.from.set(x, ground + 40, z), this.down);
      const hit = this.ray.intersectObject(model, false)[0];
      feet.set([x, (hit ? hit.point.y : ground) - SUNK_M, z], k * 3);
    }
    this.roofs.set(b, feet);
    return feet;
  }

  /** Per frame: `fires` calls back with each burning building and its model. */
  update(fires: (visit: (b: Building, model: Mesh) => void) => void, timeS: number): void {
    this.clock.value = timeS % 1000;
    let n = 0;
    let houses = 0;
    fires((b, model) => {
      if (houses >= MAX_FIRES) return;
      const fire = b.fire ?? 0;
      const feet = this.roofOf(b, model);
      // It spreads over the roof from the middle.
      const alight = Math.ceil(TONGUES * Math.min(1, 0.15 + fire));
      for (let k = 0; k < alight; k++) {
        const size = Math.min(1, 0.3 + 0.9 * fire - (0.35 * k) / TONGUES);
        this.at.setXYZW(n++, feet[k * 3] as number, feet[k * 3 + 1] as number, feet[k * 3 + 2] as number, size);
      }
      this.glowAt.setXYZW(houses++, b.x, groundUnder(b.x, b.z, b.yawRad)[1] + 0.3, b.z, fire);
    });
    this.tongues.visible = this.glow.visible = n > 0;
    (this.tongues.geometry as InstancedBufferGeometry).instanceCount = n;
    (this.glow.geometry as InstancedBufferGeometry).instanceCount = houses;
    if (n === 0) return;
    this.at.needsUpdate = true;
    this.glowAt.needsUpdate = true;
  }
}
