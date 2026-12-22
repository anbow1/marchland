import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Group, Mesh } from 'three/webgpu';
import { RtsCamera } from '../app/rtsCamera.ts';
import { ArmyView } from '../render/armyView.ts';
import { Clearings } from '../render/clearings.ts';
import { buildForest } from '../render/forestView.ts';
import { GroundWorks } from '../render/groundWorks.ts';
import { addHorizon } from '../render/horizonView.ts';
import { buildLand } from '../render/landView.ts';
import { AFTERNOON, Lighting } from '../render/lighting.ts';
import { TEAM_HEX } from '../render/palette.ts';
import { AnimalsView } from '../render/animalsView.ts';
import { ContactShadows } from '../render/contactShadows.ts';
import { SmokeView } from '../render/smokeView.ts';
import { type Quality, Stage } from '../render/stage.ts';
import { surfaceModel } from '../render/surfaceModel.ts';
import { loadSurfaces, surfaceMaterial } from '../render/surfaces.ts';
import { buildTerrain } from '../render/terrainView.ts';
import { TownView } from '../render/townView.ts';
import { cmdBuildRoad } from '../sim/commands.ts';
import { type Site, startBuilding } from '../sim/economy.ts';
import { stampBuilding } from '../sim/nav.ts';
import { heightAtM } from '../sim/terrain.ts';
import { BUILDING_KINDS, type BuildingKind, RESOURCE_IDS } from '../sim/types.ts';
import { createWorld, spawnRegiment } from '../sim/world.ts';

// A page for looking at the buildings, not part of the game: each kind in a row of its five levels, on the
// game's ground and under its light, drawn by the game's own TownView (sizes, plinths, the later ages'
// dress and fronts, moving parts, far bodies). `?kinds=house,farm` picks kinds (a town holds 64 buildings:
// twelve kinds a page), `?far` stands the viewer far off, so the thinned bodies are drawn, `?site=0.4` shows
// them being built, `?q=` the quality. `?dir=<folder>&level=1` looks instead at candidate models not yet in the game
// (another folder with an index.json of the same shape), one level at a time. `window.__place(x, z, distance,
// yaw)` and `window.__spots` (where each building stands) are for the screenshot script.

interface Entry {
  file: string;
  triangles: number;
}

const params = new URLSearchParams(location.search);
const level = Number(params.get('level') ?? 1);
const quality = (params.get('q') ?? 'high') as Quality;
// `?dir=` another folder with an index.json of the same shape (candidates not yet in the game).
const dir = params.get('dir');
const index = (await (await fetch(`./${dir ?? 'buildings'}/index.json`)).json()) as Record<string, Entry>;
const kinds = dir ? [...new Set(Object.keys(index).map((key) => key.split(':')[0] as string))] : (params.get('kinds')?.split(',') ?? BUILDING_KINDS.slice(0, 12));

const LEVELS = 5;
const COLUMNS = dir ? 4 : LEVELS;
const PITCH_X = 16;
const PITCH_Z = 20;
const ORIGIN_X = -149;
const ORIGIN_Z = 104;
const spots: Record<string, { x: number; z: number }> = {};
const names = dir ? kinds : kinds.flatMap((kind) => Array.from({ length: LEVELS }, (_, i) => `${kind}:${i + 1}`));
names.forEach((kind, i) => {
  spots[kind] = { x: ORIGIN_X + (i % COLUMNS) * PITCH_X, z: ORIGIN_Z + Math.floor(i / COLUMNS) * PITCH_Z };
});

const canvas = document.getElementById('view') as HTMLCanvasElement;
const stage = new Stage(canvas, { quality, maxPixelRatio: 1 });
await stage.init();
const lighting = new Lighting(stage.renderer, stage.scene, AFTERNOON, quality);
const surfaces = await loadSurfaces(stage.renderer, quality, () => {});

const world = createWorld({ seed: 1, difficulty: 'normal', computerPlays: false });
world.towns[0].stock.stone = 1000;
const rows = Math.ceil(names.length / COLUMNS);
for (let r = 0; r < rows; r++) {
  const z = ORIGIN_Z + r * PITCH_Z - PITCH_Z / 2 + 1;
  cmdBuildRoad(world, 0, ORIGIN_X - 12, z, ORIGIN_X + (COLUMNS - 1) * PITCH_X + 12, z);
}
for (const spot of Object.values(spots)) stampBuilding(world.nav, spot.x, spot.z, 7.5, true);
const works = new GroundWorks();
works.update(world, 1);
stage.scene.add(buildTerrain(surfaces, works.texture, quality === 'minimal'));
addHorizon(stage.scene);
const land = buildLand(surfaces, (AFTERNOON.skyIlluminanceLux / Math.PI) * lighting.exposure);
for (const part of land.parts) stage.scene.add(part);
const trees = buildForest(quality, surfaces).meshes;
for (const mesh of trees) stage.scene.add(mesh);
const clearings = new Clearings();
for (const s of land.scattered) clearings.add(s.mesh, s.reachM);
for (const mesh of trees) clearings.add(mesh, 2.4);
clearings.update(world);
await lighting.bakeProbe(stage.camera);

const material = surfaceMaterial(surfaces, 'building');
const loader = new GLTFLoader();
const spinning: Mesh[] = [];
const report: Record<string, { triangles: number; smoke: number; parts: string[] }> = {};
const town = dir ? null : new TownView(stage.scene, surfaces);
if (town) {
  await town.loadModels('./');
  // The town's own keep and the enemy's stay where they are, out of the picture.
  names.forEach((name, slot) => {
    const [kind, at] = name.split(':') as [BuildingKind, string];
    const spot = spots[name] as { x: number; z: number };
    const site: Site = { x: spot.x, z: spot.z, yawRad: 0, spotX: spot.x, spotZ: spot.z, strips: [] };
    for (const good of RESOURCE_IDS) world.towns[0].stock[good] = 10_000;
    const b = world.towns[0].plots[startBuilding(world.towns[0], kind, site)];
    if (!b) throw new Error(`no room for ${name} (slot ${slot})`);
    b.level = Number(at);
    b.workRate = 1;
    b.residents = 4;
    b.cycleStarted = true;
    b.constructionTotalS = 100;
    b.constructionLeftS = params.has('site') ? 100 * (1 - Number(params.get('site'))) : 0;
  });
}
const contact = town ? new ContactShadows(stage.scene) : null;
const animals = town ? new AnimalsView(stage.scene) : null;
await animals?.load('./');
const smoke = town ? new SmokeView(stage.scene) : null;
const smokeSources = new Float32Array(220 * 3);
for (const kind of dir ? kinds : []) {
  const entry = index[`${kind}:${level}`];
  if (!entry) continue;
  const gltf = await loader.loadAsync(`./${dir}/${entry.file}`);
  const model = surfaceModel(gltf.scene, surfaces, TEAM_HEX[0]);
  const spot = spots[kind] as { x: number; z: number };
  const group = new Group();
  group.position.set(spot.x, heightAtM(spot.x, spot.z), spot.z);
  const body = new Mesh(model.body, material);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  for (const part of model.parts) {
    const mesh = new Mesh(part.geometry, material);
    mesh.position.copy(part.pivot);
    mesh.castShadow = true;
    group.add(mesh);
    spinning.push(mesh);
  }
  stage.scene.add(group);
  report[kind] = { triangles: entry.triangles, smoke: model.smoke.length, parts: model.parts.map((p) => p.name) };
}

// Men for scale on the road before each row.
for (let r = 0; r < rows; r++) spawnRegiment(world, 0, 'swordsmen', ORIGIN_X - 8, ORIGIN_Z + r * PITCH_Z - PITCH_Z / 2 + 1, 0);
const army = new ArmyView(stage.scene);
army.update(world);

const camera = new RtsCamera(ORIGIN_X + PITCH_X * 1.5, ORIGIN_Z + PITCH_Z / 2, 0);
const offset = { x: 0, y: 0, z: 0 };
function place(x: number, z: number, distanceM: number, yawRad: number, tiltRad = 0): void {
  camera.goal.targetX = x;
  camera.goal.targetZ = z;
  camera.goal.distanceM = distanceM;
  camera.goal.yawRad = yawRad;
  camera.goal.tiltRad = tiltRad;
  camera.snap();
}
place(ORIGIN_X + PITCH_X * 1.5, ORIGIN_Z + PITCH_Z / 2, 90, 0);
let frames = 0;
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  // The sails turn about the windshaft (the part's own Z, towards the front).
  for (const mesh of spinning) mesh.rotation.z += dt * 0.9;
  const pose = camera.shown;
  const y = heightAtM(pose.targetX, pose.targetZ);
  camera.offset(offset);
  stage.camera.position.set(pose.targetX + offset.x, y + offset.y, pose.targetZ + offset.z);
  stage.camera.lookAt(pose.targetX, y, pose.targetZ);
  stage.camera.updateMatrixWorld();
  if (town) {
    world.timeS += dt;
    town.setViewer(stage.camera.position.x + (params.has('far') ? 400 : 0), stage.camera.position.y, stage.camera.position.z);
    town.update(world, dt);
    contact?.update(world);
    animals?.update(world, [], 0);
    smoke?.update(smokeSources, town.smokeSources(world, smokeSources), dt, new Float32Array(4), 0);
  }
  lighting.update(stage.camera, pose.targetX, y, pose.targetZ, pose.distanceM * 1.3);
  stage.render();
  frames++;
  if (frames > 3) (window as unknown as { __ready: boolean }).__ready = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.assign(window, { __place: place, __report: report, __spots: spots });
