import { cameraPosition, float, fog, max, mix, normalize, pmremTexture, positionWorld, pow, renderGroup, uniform } from 'three/tsl';
import { BackSide, CircleGeometry, Color, DirectionalLight, Mesh, MeshBasicNodeMaterial, type Node, type PerspectiveCamera, PMREMGenerator, Scene, SphereGeometry, Vector3, type WebGPURenderer } from 'three/webgpu';
import { Clouds, haze, lamps, shadowBias, sunHaze } from './atmosphere.ts';
import { AFTERNOON, CLEAR, type LightPreset, lightAt, type SkyWeather } from './daylight.ts';
import type { Quality } from './quality.ts';

// Sun, sky, haze and the environment probe in physical units (rules §2.2–2.3,
// NUMBERS.md "Light"). Everything is multiplied by the pre-exposure before it
// is rendered, so half-float targets never overflow.
//
// The hours and the weather come from daylight.ts as presets, each with its own exposure (set, not metered: the camera
// always looks down at the ground and there are no interiors, BRIEF §11). Everything that follows them is a uniform of
// the render group, so the light moves on in play without a shader being built.

/** Pre-exposure for an EV100 (Lagarde & de Rousiers 2014). */
export function exposureFor(ev100: number): number {
  return 1 / (1.2 * 2 ** ev100);
}

const mix1 = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The zenith's and the horizon's radiance under a sky of this mean; under closed cloud it is nearly the same grey all over. */
function skyColours(preset: LightPreset, mean: number, overcast = 0): [Vector3, Vector3] {
  return [new Vector3(...preset.zenithTint).multiplyScalar(mean * mix1(0.75, 1.25, overcast)), new Vector3(...preset.horizonTint).multiplyScalar(mean * mix1(1.9, 1.4, overcast))];
}

/** Mean reflectance of grassland for the ground half of the probe. */
const GROUND_ALBEDO: readonly [number, number, number] = [0.16, 0.18, 0.09];
const SUN_DISTANCE_M = 400;
/** Texels along a side of the sun's shadow map. */
const SHADOW_PX: Record<Quality, number> = { ultra: 4096, high: 2048, low: 1024, minimal: 1024 };
/** The depth the shadow map covers, from the sun's side (m). */
const SHADOW_NEAR_M = 1;
const SHADOW_FAR_M = SUN_DISTANCE_M * 2;
/** The sky is drawn after the land (opaque things go by this order): only the pixels it shows in are worked out. */
const SKY_ORDER = 1000;

/** The camera sees the preset's full haze up to this height above what it looks at; higher, proportionally less. */
const HAZE_FULL_BELOW_M = 90;
/** Even a fog leaves what the camera looks at in sight, from whatever height: never more air than this (optical depth) up to there. */
const THICKEST = 0.36;

/**
 * The light moves on in steps of so many hours (about a quarter of a degree of the sun's way, every few seconds of
 * play): moved every frame, the edges of the shadows would crawl over their texels without rest.
 */
const HOUR_STEP = 0.02;

export class Lighting {
  // All in the render group, written once a picture. As an object's own they went stale: three refreshes the uniforms of
  // a mesh only when the mesh itself changes, so woods nobody had touched kept the haze of the camera's first place and
  // turned grey seen from high up.
  readonly sun = new DirectionalLight(0xffffff, 1);
  readonly sunDir = new Vector3();
  /** What the sky's light on level ground is, pre-exposed (lux / π × exposure): lights what the water scatters. */
  readonly skyRadiance = uniform(0).setGroup(renderGroup);
  /** The light of the probe against the light it was baked in. */
  private readonly probeTint = uniform(new Vector3(1, 1, 1)).setGroup(renderGroup);
  // Sky radiances as plain vectors (linear RGB, pre-exposed).
  private readonly zenith = uniform(new Vector3()).setGroup(renderGroup);
  private readonly horizon = uniform(new Vector3()).setGroup(renderGroup);
  private readonly sunDirU = uniform(new Vector3()).setGroup(renderGroup);
  private readonly sunGlow = uniform(new Vector3()).setGroup(renderGroup);
  private readonly sunLight = uniform(new Vector3()).setGroup(renderGroup);
  private readonly cloudLit = uniform(new Vector3()).setGroup(renderGroup);
  private readonly cloudDark = uniform(new Vector3()).setGroup(renderGroup);
  private readonly clouds: Clouds;
  private readonly dome: Mesh;
  private readonly probeScene = new Scene();
  private readonly pmrem: PMREMGenerator;
  private readonly centre = new Vector3();
  private shadowRadiusM = 0;
  private hazePerM = 0;
  private shown = '';

  constructor(
    private readonly renderer: WebGPURenderer,
    private readonly scene: Scene,
    quality: Quality,
  ) {
    this.sun.castShadow = quality !== 'minimal';
    this.sun.shadow.mapSize.setScalar(SHADOW_PX[quality]);
    this.sun.shadow.camera.near = SHADOW_NEAR_M;
    this.sun.shadow.camera.far = SHADOW_FAR_M;
    // The sun as it comes through the clouds. A light's colour node takes the place of its colour and
    // intensity, so both are in it.
    this.clouds = new Clouds(this.sunDirU);
    (this.sun as DirectionalLight & { colorNode?: Node<'vec3'> }).colorNode = this.sunLight.mul(this.clouds.sunShare());
    scene.add(this.sun, this.sun.target);

    this.dome = this.buildDome(5000, true);
    scene.add(this.dome);
    // Haze takes distant ground towards the horizon's colour: the same sky function, so they meet.
    const distanceM = positionWorld.sub(cameraPosition).length();
    // Looking down from high up, the eye is above most of the haze: it thins with the camera's height.
    const hazed = float(1).sub(distanceM.mul(haze).negate().exp());
    const eyeRay = normalize(positionWorld.sub(cameraPosition));
    scene.fogNode = fog(this.horizon.add(sunHaze(eyeRay, this.sunDirU, this.sunGlow)), hazed);

    // The probe: the same sky, and a ground disc lit by sun and sky (bounce light from below).
    this.pmrem = new PMREMGenerator(renderer);
    const probeDome = this.buildDome(50, false);
    this.probeScene.add(probeDome);
    const el = (AFTERNOON.sunElevationDeg * Math.PI) / 180;
    const groundLux = AFTERNOON.sunIlluminanceLux * Math.sin(el) + AFTERNOON.skyIlluminanceLux;
    const k = (groundLux / Math.PI) * exposureFor(AFTERNOON.ev100);
    const groundMat = new MeshBasicNodeMaterial({ name: 'probe ground', color: new Color().setRGB(GROUND_ALBEDO[0] * k, GROUND_ALBEDO[1] * k, GROUND_ALBEDO[2] * k) });
    const ground = new Mesh(new CircleGeometry(48, 24).rotateX(-Math.PI / 2), groundMat);
    ground.position.y = -1.5;
    this.probeScene.add(ground);
    this.setLight(AFTERNOON, 0);
  }

  /** The light of an hour (0–24) in a weather. Cheap: it may be called every frame, and changes something every few seconds. */
  setHour(hour: number, weather: SkyWeather = CLEAR): void {
    const h = Math.round(hour / HOUR_STEP) * HOUR_STEP;
    const key = `${h.toFixed(2)}|${weather.overcast.toFixed(2)}|${weather.mist.toFixed(2)}`;
    if (key === this.shown) return;
    this.shown = key;
    this.setLight(lightAt(h, weather), weather.overcast);
  }

  private setLight(preset: LightPreset, overcast: number): void {
    const exposure = exposureFor(preset.ev100);
    const az = (preset.sunAzimuthDeg * Math.PI) / 180;
    const el = (preset.sunElevationDeg * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    this.sunDirU.value.copy(this.sunDir);
    // A sky of uniform luminance L lights level ground with πL, so L = E/π at the mean; the zenith is
    // darker and the horizon brighter than that mean (clear-sky distribution, roughly 1 : 3).
    const mean = (preset.skyIlluminanceLux / Math.PI) * exposure;
    this.skyRadiance.value = mean;
    const [zenith, horizon] = skyColours(preset, mean, overcast);
    this.zenith.value.copy(zenith);
    this.horizon.value.copy(horizon);
    // Behind closed cloud the sun is a paler place in the sky, if that.
    this.sunGlow.value.set(...preset.sunTint).multiplyScalar(mean * 5 * (1 - 0.9 * overcast));
    this.sunLight.value.set(...preset.sunTint).multiplyScalar(preset.sunIlluminanceLux * exposure);
    // A cloud's sunny side a little under white paper in this light, its base the grey of the overcast sky.
    this.cloudLit.value.set(preset.sunTint[0], preset.sunTint[1] * 1.03, preset.sunTint[2] * 1.14).multiplyScalar(mean * mix1(3.4, 1.9, overcast));
    this.cloudDark.value.set(0.8, 0.88, 1).multiplyScalar(mean * mix1(1.35, 1, overcast));
    this.clouds.setCover(overcast);
    this.hazePerM = preset.hazePerM;
    lamps.value = preset.lamps;
    // The probe was baked in the afternoon's light: its sky takes this hour's, colour by colour.
    const baked = (AFTERNOON.skyIlluminanceLux / Math.PI) * exposureFor(AFTERNOON.ev100);
    const [zenith0, horizon0] = skyColours(AFTERNOON, baked);
    this.probeTint.value.copy(zenith).add(horizon).divide(zenith0.add(horizon0));
  }

  /** The way shadows fall on the ground (unit). */
  get away(): { x: number; z: number } {
    const flat = Math.hypot(this.sunDir.x, this.sunDir.z);
    return { x: -this.sunDir.x / flat, z: -this.sunDir.z / flat };
  }

  /** Radiance of the sky in a direction: zenith to horizon, with the sun's glow round the sun. */
  private skyColour(direction: Node<'vec3'>): Node<'vec3'> {
    const up = max(direction.y, 0);
    const toHorizon = pow(float(1).sub(up), 3);
    const base = mix(this.zenith, this.horizon, toHorizon);
    const nearSun = max(direction.dot(this.sunDirU), 0);
    return base.add(sunHaze(direction, this.sunDirU, this.sunGlow).mul(toHorizon)).add(this.sunGlow.mul(pow(nearSun, 24).mul(0.25).add(pow(nearSun, 900).mul(40))));
  }

  /** A ball of sky round the eye; without the clouds and the sun for the probe, baked once while they move. */
  private buildDome(radiusM: number, whole: boolean): Mesh {
    const mat = new MeshBasicNodeMaterial({ name: 'sky', side: BackSide, depthWrite: false, fog: false });
    const direction = normalize(positionWorld.sub(cameraPosition));
    mat.colorNode = whole ? this.clouds.over(this.skyColour(direction), direction, this.cloudLit, this.cloudDark) : mix(this.zenith, this.horizon, pow(float(1).sub(max(direction.y, 0)), 3));
    const dome = new Mesh(new SphereGeometry(radiusM, 32, 16), mat);
    dome.frustumCulled = false;
    dome.renderOrder = SKY_ORDER;
    return dome;
  }

  /** Bakes the environment probe, in the afternoon's light (see setLight). Call once behind the loading screen. */
  async bakeProbe(camera: PerspectiveCamera): Promise<void> {
    // The probe's materials must be compiled before the synchronous bake, or it draws nothing.
    await this.renderer.compileAsync(this.probeScene, camera);
    await this.pmrem.compileCubemapShader();
    const target = this.pmrem.fromScene(this.probeScene, 0, 0.1, 100, { size: 128 });
    this.scene.environmentNode = pmremTexture(target.texture).mul(this.probeTint);
  }

  /**
   * Per frame: keeps the dome on the camera and fits the one shadow map to the ground the camera
   * sees. `focus` is the point on the ground the camera looks at, `viewRadiusM` how far the view
   * reaches from it. The radius moves in steps and the centre snaps to texels, so shadow edges do
   * not crawl while panning. `timeS`: the picture's clock, for the clouds.
   */
  update(camera: PerspectiveCamera, focusX: number, focusY: number, focusZ: number, viewRadiusM: number, timeS = 0): void {
    this.clouds.update(timeS);
    this.dome.position.copy(camera.position);
    const share = Math.min(1, Math.max(0.12, HAZE_FULL_BELOW_M / Math.max(1, camera.position.y - focusY)));
    const away = Math.hypot(camera.position.x - focusX, camera.position.y - focusY, camera.position.z - focusZ);
    haze.value = Math.min(this.hazePerM * share, THICKEST / Math.max(1, away));
    // Half-octave steps between 30 m and 420 m (the whole map from the highest camera).
    const radius = 2 ** (Math.ceil(Math.log2(Math.min(420, Math.max(30, viewRadiusM))) * 2) / 2);
    const cam = this.sun.shadow.camera;
    const texelM = (2 * radius) / this.sun.shadow.mapSize.x;
    if (radius !== this.shadowRadiusM) {
      const { bias, normalBias } = shadowBias(texelM, SHADOW_FAR_M - SHADOW_NEAR_M);
      this.sun.shadow.bias = bias;
      this.sun.shadow.normalBias = normalBias;
      this.shadowRadiusM = radius;
      cam.left = -radius;
      cam.right = radius;
      cam.top = radius;
      cam.bottom = -radius;
      cam.updateProjectionMatrix();
    }
    this.centre.set(Math.round(focusX / texelM) * texelM, focusY, Math.round(focusZ / texelM) * texelM);
    this.sun.target.position.copy(this.centre);
    this.sun.position.copy(this.centre).addScaledVector(this.sunDir, SUN_DISTANCE_M);
  }
}
