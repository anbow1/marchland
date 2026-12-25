import { WorkersView } from '../render/workersView.ts';
import { AnimalsView } from '../render/animalsView.ts';
import { GroundEffects } from '../render/groundEffects.ts';
import { ShotSmokeView } from '../render/shotSmokeView.ts';
import { type InstancedMesh, type Material, Vector3 } from 'three/webgpu';
import { heightAtM, townX, townZ } from '../sim/terrain.ts';
import { CAMERA, TOWN } from '../config.ts';
import type { BuildingKind } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import { ArmyView } from '../render/armyView.ts';
import { buildForest, type Forest } from '../render/forestView.ts';
import { buildMeadow, cullMeadow } from '../render/meadowView.ts';
import { buildReeds } from '../render/reedsView.ts';
import { PointsView } from '../render/pointsView.ts';
import { createPoints } from '../sim/points.ts';
import { addHorizon } from '../render/horizonView.ts';
import { shareStaticInstanceShaders } from '../render/instancing.ts';
import { Lighting } from '../render/lighting.ts';
import { FlamesView } from '../render/flamesView.ts';
import { RainView } from '../render/rainView.ts';
import { gale, wetness } from '../render/wind.ts';
import { strengthOf } from '../sim/weather.ts';
import { hourOf, type LightChoice, type SkyWeather } from '../render/daylight.ts';
import { Clearings } from '../render/clearings.ts';
import { GroundWorks } from '../render/groundWorks.ts';
import { ContactShadows } from '../render/contactShadows.ts';
import { buildLand } from '../render/landView.ts';
import { type GroundTiles, Markers } from '../render/markers.ts';
import { PeopleView } from '../render/peopleView.ts';
import { MAX_FIRES, SmokeView } from '../render/smokeView.ts';
import { SiegeView } from '../render/siegeView.ts';
import { WallView } from '../render/wallView.ts';
import { VinesView } from '../render/vinesView.ts';
import { CropsView } from '../render/cropsView.ts';
import { type Quality, Stage } from '../render/stage.ts';
import { loadSurfaces, releaseCpuCopies } from '../render/surfaces.ts';
import { buildTerrain, type TerrainGrid } from '../render/terrainView.ts';
import { GrassView } from '../render/grassView.ts';
import { TownView } from '../render/townView.ts';
import { Mounds } from '../render/mounds.ts';
import { warmAllPipelines } from '../render/warmup.ts';
import { FigureShadows } from '../render/figureShadows.ts';
import { ViewCull } from '../render/viewCull.ts';
import type { RtsCamera } from './rtsCamera.ts';

// Everything drawn: builds the scene behind the loading screen, then each
// frame reads the world and the camera and renders. Game logic never sees
// three.js; this is the only place the two meet (rules §10).

/** The building the player is about to place. */
export interface Ghost {
  kind: BuildingKind;
  x: number;
  z: number;
  yawRad: number;
  allowed: boolean;
}

/** Prints one stage of loading in the form the measuring scripts read. */
function logStage(name: string, startMs: number): number {
  const now = performance.now();
  console.log(`[load] ${name}: ${((now - startMs) / 1000).toFixed(2)} s`);
  return now;
}

/** The GPU's context went while the game was loading. */
export class GraphicsLostError extends Error {
  constructor() {
    super('the graphics context was lost while loading');
    this.name = 'GraphicsLostError';
  }
}

/** The share of the resolution the warm-up's frames are drawn at. */
const WARMUP_SCALE = 0.1;

export class WorldView {
  readonly stage: Stage;
  private lighting!: Lighting;
  private town!: TownView;
  /** The earth banked up under the buildings on slopes (mounds.ts). */
  private mounds!: Mounds;
  private army!: ArmyView;
  private workers!: WorkersView;
  private animals!: AnimalsView;
  private shotSmoke!: ShotSmokeView;
  /** Dust behind horses, earth thrown up by shot and the marks it leaves (groundEffects.ts). */
  private groundEffects!: GroundEffects;
  private markers!: Markers;
  private people!: PeopleView;
  private vines!: VinesView;
  private crops!: CropsView;
  private smoke!: SmokeView;
  private walls!: WallView;
  private siege!: SiegeView;
  private forest!: Forest;
  private points!: PointsView;
  private readonly smokeSources = new Float32Array(220 * 3);
  /** The burning buildings: x, y, z and how badly, each. */
  private readonly fires = new Float32Array(MAX_FIRES * 4);
  /** Where the buildings' flags fly this frame (TownView.flagSpots): x, y, z, side, size each. */
  private readonly flagSpots: number[] = [];
  private readonly works = new GroundWorks();
  /** Soft shade on the ground round every building (contactShadows.ts). */
  private contact: ContactShadows | null = null;
  /** The shade under men, horses and carts, on Very low only (it has no shadow maps). */
  private shades: FigureShadows | null = null;
  private readonly cull: ViewCull;
  /** How many times further off than on High men and houses are drawn in full (Ultra). */
  private readonly finer: number;
  private grass!: GrassView;
  private meadow: InstancedMesh[] = [];
  private clockS = 0;
  private flames!: FlamesView;
  private rain!: RainView;
  /** The sky's state for the light, as the weather has it. */
  private readonly sky: SkyWeather = { overcast: 0, mist: 0 };
  private readonly forward = new Vector3();
  /** The hour of the day (daylight.ts): as the player chose it, from the hour this game began at; or held at one (captures). */
  lightChoice: LightChoice = 'passing';
  startHour = 16;
  fixedHour: number | null = null;
  /** The hour of the day in the picture. */
  hour = 12;
  private readonly clearings = new Clearings();
  private readonly offset = { x: 0, y: 0, z: 0 };
  private readonly ndc = new Vector3();

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    // Phones render at 2× device pixels and let the governor lower the scale (rules §9).
    // Low (tablets, phones): one and a half pixels per CSS pixel, about half a Retina screen's (one pixel
    // was too soft on an iPad); the governor may take it down to one, no further.
    // Ultra: on an ordinary screen a quarter more pixels each way than it shows, for a sharper picture.
    this.stage = new Stage(canvas, { quality, maxPixelRatio: quality === 'minimal' ? 1 : quality === 'low' ? 1.5 : 2, minPixelRatio: quality === 'ultra' ? 1.25 : 0 });
    this.finer = quality === 'ultra' ? 2 : 1;
    this.cull = new ViewCull(this.finer);
  }

  async load(onProgress: (share: number) => void): Promise<void> {
    const t0 = performance.now();
    let t = t0;
    await this.stage.init();
    t = logStage('renderer', t);
    onProgress(0.15);
    const scene = this.stage.scene;
    const quality = this.stage.settings.quality;
    this.lighting = new Lighting(this.stage.renderer, scene, quality);
    this.rain = new RainView(scene, quality, this.lighting.skyRadiance);
    const surfaces = await loadSurfaces(this.stage.renderer, quality, (share) => onProgress(0.15 + share * 0.25));
    t = logStage('textures', t);
    const terrain = buildTerrain(surfaces, this.works.texture, quality === 'minimal', quality === 'ultra' ? 1.6 : 1);
    scene.add(terrain);
    this.grass = new GrassView(terrain.userData['grid'] as TerrainGrid, this.works.texture, quality);
    // Minimal: no blades at all (the ground's own colour reads as grass from above).
    this.grass.field.group.visible = quality !== 'minimal';
    scene.add(this.grass.field.group);
    const land = buildLand(surfaces, this.lighting.skyRadiance, quality === 'minimal');
    for (const part of land.parts) scene.add(part);
    addHorizon(scene);
    t = logStage('terrain', t);
    onProgress(0.45);
    this.forest = buildForest(quality, surfaces);
    for (const mesh of this.forest.meshes) scene.add(mesh);
    this.meadow = [...buildMeadow(quality), ...buildReeds(quality)];
    for (const mesh of this.meadow) scene.add(mesh);
    t = logStage('forest', t);
    onProgress(0.55);
    this.town = new TownView(scene, surfaces, this.finer);
    this.mounds = new Mounds(scene, terrain.material as Material);
    if (quality === 'minimal') {
      const away = this.lighting.away;
      this.contact = new ContactShadows(scene, away);
      this.shades = new FigureShadows(scene, away.x, away.z);
    } else {
      this.contact = new ContactShadows(scene);
    }
    const models = await this.town.loadModels(import.meta.env.BASE_URL);
    this.town.warm();
    this.people = new PeopleView(scene, surfaces);
    this.people.goodsSpots = (b, side) => this.town.goodsSpots(b, side);
    // The modelled townsfolk (about 1 500 triangles each, a few hundred people at most) on every preset:
    // the built figures read as blocks.
    await Promise.all([this.people.loadCarts(import.meta.env.BASE_URL), this.people.loadTownsfolk(import.meta.env.BASE_URL)]);
    // After the townsfolk: their loads are held in the hands, not on the shoulder.
    await this.people.loadGoods(import.meta.env.BASE_URL);
    this.vines = new VinesView(scene, surfaces);
    this.crops = new CropsView(scene);
    this.smoke = new SmokeView(scene);
    this.flames = new FlamesView(scene);
    this.points = new PointsView(scene, surfaces, createPoints());
    await this.points.load(import.meta.env.BASE_URL);
    this.walls = new WallView(scene, surfaces);
    this.siege = new SiegeView(scene, surfaces);
    await this.walls.loadModel(import.meta.env.BASE_URL);
    this.workers = new WorkersView(scene);
    await this.workers.load(import.meta.env.BASE_URL);
    this.shotSmoke = new ShotSmokeView(scene);
    this.groundEffects = new GroundEffects(scene, quality);
    this.animals = new AnimalsView(scene);
    await this.animals.load(import.meta.env.BASE_URL);
    this.army = new ArmyView(scene);
    await this.army.loadBodies(import.meta.env.BASE_URL);
    this.markers = new Markers(scene);
    for (const view of [this.people, this.army, this.contact, this.shades]) if (view) view.groundAt = this.mounds.groundAt;
    shareStaticInstanceShaders(this.stage.renderer, scene);
    for (const s of land.scattered) this.clearings.add(s.mesh, s.reachM);
    for (const mesh of this.forest.meshes) if (mesh.name !== 'stumps') this.clearings.add(mesh, 2.4);
    for (const mesh of this.meadow) this.clearings.add(mesh, 0.7);
    t = logStage(`towns and armies (${models} building models)`, t);
    onProgress(0.7);
    await this.lighting.bakeProbe(this.stage.camera);
    t = logStage('sky probe', t);
    onProgress(0.85);
    // Build every pipeline now by drawing one of everything, so nothing compiles in play.
    this.stage.camera.position.set(0, 120, 120);
    this.stage.camera.lookAt(0, 0, 0);
    this.lighting.update(this.stage.camera, 0, 0, 0, 150, 0);
    // Drawn small: the shader builds are the same at any size, and these frames are not seen.
    this.stage.setScale(WARMUP_SCALE);
    await warmAllPipelines(scene, () => this.stage.render(), (share) => onProgress(0.85 + share * 0.14), () => !this.stage.lost);
    this.stage.setScale(1);
    if (this.stage.lost) throw new GraphicsLostError();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    // Everything has been drawn once, so the GPU holds every scan: the CPU copies can go.
    console.log(`[load] released ${(releaseCpuCopies(surfaces) / 1e6).toFixed(0)} MB of texture copies`);
    logStage('warm-up', t);
    console.log(`[load] total: ${((performance.now() - t0) / 1000).toFixed(2)} s`);
    onProgress(1);
  }

  /** Draws a frame of the world as it is now. `ghost` is the building being placed and `tiles` the road or fields being laid, if any. */
  /** The weather in the picture: the light's sky, the rain, how wet it is and how it blows. */
  private showWeather(world: World, frameSeconds: number): void {
    const rain = strengthOf(world, 'rain');
    const fog = strengthOf(world, 'fog');
    gale.value = strengthOf(world, 'gale');
    this.sky.overcast = Math.max(rain, 0.55 * fog, 0.35 * gale.value);
    this.sky.mist = Math.max(fog, 0.07 * rain);
    // Soaked within half a minute of rain; it takes minutes to dry.
    const wet = wetness.value;
    wetness.value = rain > wet ? Math.min(rain, wet + frameSeconds / 25) : Math.max(rain, wet - frameSeconds / 150);
    this.rain.update(rain, this.stage.camera.getWorldDirection(this.forward), frameSeconds);
  }

  render(world: World, camera: RtsCamera, selected: ReadonlySet<number>, selectedPlot: number, ghost: Ghost | null, tiles: GroundTiles | null, frameSeconds: number): void {
    const pose = camera.shown;
    const targetY = heightAtM(pose.targetX, pose.targetZ);
    camera.offset(this.offset);
    const cam = this.stage.camera;
    const cx = pose.targetX + this.offset.x;
    const cz = pose.targetZ + this.offset.z;
    // Up close and level the camera could dip into a slope behind it: it rides over the ground instead.
    const floorY = Math.max(heightAtM(cx, cz), heightAtM((cx + pose.targetX) / 2, (cz + pose.targetZ) / 2), roofsUnder(world, cx, cz)) + CAMERA.clearanceM;
    cam.position.set(cx, Math.max(targetY + this.offset.y, floorY), cz);
    cam.lookAt(pose.targetX, targetY, pose.targetZ);
    cam.updateMatrixWorld();
    // The view reaches further along the ground the flatter the camera looks.
    const reachM = (pose.distanceM * 0.75) / Math.sin(camera.pitch());
    this.clockS += frameSeconds;
    this.showWeather(world, frameSeconds);
    this.hour = this.fixedHour ?? hourOf(this.lightChoice, world.timeS, this.startHour);
    this.lighting.setHour(this.hour, this.sky);
    if (this.shades) {
      const away = this.lighting.away;
      this.shades.awayX = away.x;
      this.shades.awayZ = away.z;
      this.contact?.setAway(away.x, away.z);
    }
    this.lighting.update(cam, pose.targetX, targetY, pose.targetZ, reachM, this.clockS);
    this.works.update(world, frameSeconds);
    this.grass.update(cam.position, targetY, this.clockS, frameSeconds, cam.fov, this.stage.renderer.domElement.height);
    cullMeadow(this.meadow, cam.position);
    this.clearings.update(world);
    this.town.setViewer(cam.position.x, cam.position.y, cam.position.z);
    this.mounds.update(world);
    this.town.update(world, frameSeconds);
    this.contact?.update(world);
    this.town.setGhost(ghost ? ghost.kind : null, ghost?.x ?? 0, ghost?.z ?? 0, ghost?.yawRad ?? 0, ghost?.allowed ?? false);
    this.cull.set(cam, this.stage.renderer.domElement.height, this.stage.settings.quality !== 'minimal');
    this.shades?.begin();
    this.people.update(world, this.cull, this.shades);
    this.vines.update(world);
    this.crops.update(world);
    this.walls.update(world, frameSeconds);
    this.siege.update(world);
    this.forest.update(world.stand, world.timeS);
    this.points.update(world, world.timeS);
    this.smoke.update(this.smokeSources, this.town.smokeSources(world, this.smokeSources), frameSeconds, this.fires, this.town.burning(world, this.fires));
    this.flames.update((visit) => this.town.alight(world, visit), this.clockS);
    this.army.update(world, this.cull, this.shades);
    this.workers.update(world, this.cull, this.shades);
    this.animals.update(world, this.people.harnessed, this.people.harnessedCount, this.cull, this.shades);
    this.shades?.end();
    this.shotSmoke.update(frameSeconds);
    this.groundEffects.update(world, this.cull, frameSeconds);
    this.markers.update(world, selected, selectedPlot, pose.yawRad, tiles);
    this.town.flagSpots(world, this.flagSpots);
    this.markers.updateFlags(this.flagSpots, performance.now() / 1000);
    this.markers.updateReach(world, ghost ? ghost.kind : null, pose.distanceM);
    this.stage.render();
  }

  /** A gun or a mortar fired from (x, z): its flash and smoke. */
  gunSmoke(x: number, z: number, mortar: boolean): void {
    this.shotSmoke.shot(x, z, mortar);
  }

  /** A ball or a bomb came down at (x, z): earth thrown up, dust, and the mark it leaves. */
  shotFell(x: number, z: number): void {
    this.groundEffects.shotFell(x, z);
  }

  musketSmoke(x: number, z: number): void {
    this.shotSmoke.musket(x, z);
  }

  /** Screen position (CSS pixels) of a world point; false when it is behind the camera. */
  project(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    this.ndc.set(x, y, z).applyMatrix4(this.stage.camera.matrixWorldInverse);
    // Cull in view space, not by the projected depth (rules §7).
    if (this.ndc.z > -0.5) return false;
    this.ndc.applyMatrix4(this.stage.camera.projectionMatrix);
    out.x = (this.ndc.x * 0.5 + 0.5) * this.stage.canvas.clientWidth;
    out.y = (-this.ndc.y * 0.5 + 0.5) * this.stage.canvas.clientHeight;
    return true;
  }

  /** The ray through a screen point: origin and unit direction written into `out`. */
  screenRay(screenX: number, screenY: number, out: { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }): void {
    const cam = this.stage.camera;
    this.ndc.set((screenX / this.stage.canvas.clientWidth) * 2 - 1, -(screenY / this.stage.canvas.clientHeight) * 2 + 1, 0.5).unproject(cam);
    this.ndc.sub(cam.position).normalize();
    out.ox = cam.position.x;
    out.oy = cam.position.y;
    out.oz = cam.position.z;
    out.dx = this.ndc.x;
    out.dy = this.ndc.y;
    out.dz = this.ndc.z;
  }
}

/** Ridge heights the camera must clear, sloping off just outside a building, so it never ends up inside a house or the keep. */
const ROOF_M = 11;
const KEEP_ROOF_M = 24;
function roofsUnder(world: World, x: number, z: number): number {
  let top = -Infinity;
  const lift = (bx: number, bz: number, radiusM: number, heightM: number): void => {
    const d = Math.hypot(x - bx, z - bz);
    if (d > radiusM + 6) return;
    const t = Math.min(1, Math.max(0, (radiusM + 6 - d) / 6));
    top = Math.max(top, heightAtM(bx, bz) + heightM * t * t * (3 - 2 * t));
  };
  for (const town of world.towns) {
    if (!town.absent) lift(townX(town.side), townZ(town.side), TOWN.keepRadiusM, KEEP_ROOF_M);
    for (const b of town.plots) if (b) lift(b.x, b.z, TOWN.buildingRadiusM, ROOF_M);
  }
  return top;
}
