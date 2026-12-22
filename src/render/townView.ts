import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type YardSpot, yardSpots } from './yardSpots.ts';
import { Box3, BufferAttribute, BufferGeometry, Color, Mesh, Vector3, MeshBasicNodeMaterial, type MeshStandardNodeMaterial, type Node, type Object3D, type Scene } from 'three/webgpu';
import { SIDE_COUNT } from '../sim/layout.ts';
import { CAMPAIGN, TOWN } from '../config.ts';
import { fortressFrame, fortressPoint } from '../sim/fortress.ts';
import { type Building, buildingMaxHp, keepRules } from '../sim/economy.ts';
import { facingToEnemy, HAS_FORTRESS, heightAtM, SIDES, townX, townZ } from '../sim/terrain.ts';
import { BUILDING_KINDS, type BuildingKind, COMPUTER, type Side } from '../sim/types.ts';
import type { World } from '../sim/world.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dot, mix, positionWorld, uniform, vec3 } from 'three/tsl';
import { buildingGeometry, keepGeometry } from './buildingGeometry.ts';
import { type PropModel, setCannonModel, setPigModel, surfacePaint } from './buildingParts.ts';
import { MeshBuilder } from './meshBuilder.ts';
import { houseWindows } from './houseWindows.ts';
import { type SurfaceModel, surfaceModel } from './surfaceModel.ts';
import { TEAM_HEX } from './palette.ts';
import { freshUrl } from '../version.ts';
import { surfaceMaterial, type SurfaceLibrary } from './surfaces.ts';

// The two towns: a mesh for each place in a town's list of buildings and one
// per keep, all with one material. A kind with a model from Blender
// (public/buildings, made by tools/blender/build.py) is drawn with it, its
// moving part (a mill's sails) turning while it works; the others with the
// shapes from code in buildingGeometry.ts. A mesh takes the geometry, the place and
// the facing of whatever stands in its slot. A building under construction is
// built up: first its footings, then its walls rise course by course inside a
// scaffold, the roof last (the same model cut off at the height reached, by one
// material that discards what is above each site's own cut). Geometries are made once per kind, level and side
// and kept. The ghost is the building the player is about to place.

/** The first share of a building's work lays its footings, this high; after that the walls rise to the roof. */
const FOOTING_SHARE = 0.12;
const FOOTING_M = 0.35;
/** The scaffold stands this far out from the walls and reaches this far above the courses laid. */
const SCAFFOLD_OUT_M = 0.55;
const SCAFFOLD_AHEAD_M = 1.4;
const SCAFFOLD_POLE = 0x7a5e44;
const SCAFFOLD_PLANK = 0x9a7a56;
/** No cut: a site's object without one is drawn whole. */
const UNCUT = 1e6;
const GHOST_OK = new Color(0x8fe07a);
/** A post mill's sails at work: about one turn every seven seconds. */
const SAIL_TURN_RAD_S = 0.9;
const GHOST_BAD = new Color(0xe0604a);
/** The keep's size at levels 1…3: the same castle, its walls and towers taller and wider as it is raised. */
const KEEP_SCALE = [0.8, 0.9, 1];
/** A building's size at levels 1…5 (fields and towers keep theirs: their land and their reach are fixed). */
const LEVEL_SIZE = [0.88, 0.95, 1, 1.05, 1.1];

/** How much larger a building is drawn than its model at its level; whatever stands about it by the model's own places (animals in the pen, smoke over the chimney) goes by the same share. */
export function sizeOf(kind: BuildingKind, level: number): number {
  return kind === 'tower' || kind === 'farm' || kind === 'vineyard' ? 1 : (LEVEL_SIZE[level - 1] ?? 1);
}

/** Every house is up to 5% wider, higher or deeper than its neighbour, by where it stands: a street built by hand. */
function varied(b: Building): readonly [number, number, number] {
  if (b.kind !== 'house') return [1, 1, 1];
  const n = Math.abs(Math.floor(b.x * 7) * 31 + Math.floor(b.z * 7) * 17);
  return [0.95 + (n % 11) * 0.01, 0.96 + ((n >> 3) % 9) * 0.01, 0.95 + ((n >> 5) % 11) * 0.01];
}

/** How far behind the host's first rank the camp's ring stands (its middle), m. */
const CAMP_BEHIND_M = 48;

/** A building with less than this share of its strength left smokes and burns. */
const BURNS_BELOW = 0.5;

/** Beyond this distance from the camera a building is drawn from its thinned body (and back within it less the margin). */
const FAR_FROM_M = 160;
const FAR_HYSTERESIS_M = 12;

/** The middle of the camp's ring: behind the host at (campX, campZ), away from the player's town. */
export function campCentre(campX: number, campZ: number): [number, number] {
  const f = facingToEnemy(COMPUTER);
  return [campX - Math.sin(f) * CAMP_BEHIND_M, campZ - Math.cos(f) * CAMP_BEHIND_M];
}

/** At most so many pieces of goods lie before a building (a full yard). */
const YARD_MAX_PIECES = 6;

/** Every other building of a kind (by where it stands, so it keeps its look) wears the kind's second look, if any. */
function secondLook(b: Building): boolean {
  return ((Math.floor(b.x * 0.5) + Math.floor(b.z * 0.5)) & 1) === 1;
}

export class TownView {
  private readonly material: MeshStandardNodeMaterial;
  private readonly cache = new Map<string, BufferGeometry>();
  private readonly slots: Mesh[][] = [[], [], []];
  private readonly shown: string[][] = [[], [], []];
  private readonly keeps: Mesh[] = [];
  /** What is added round the castle at keep levels 4 and 5 (curtains, gun towers, bastions), one mesh a side. */
  private readonly keepExtras: Mesh[] = [];
  /** The invader's camp of campaign missions 1 and 2 (camp_1.glb); null until its model loads. */
  private camp: Mesh | null = null;
  /** The keep's own looks by level (keepkit_N.glb: 1, 2, 4, 5) and the castle (level 3), per side. */
  private readonly keepLooks = new Map<string, BufferGeometry>();
  /** Each model's highest point (a spire's finial, a tower's roof), where its flag flies; found once per geometry. */
  private readonly tops = new WeakMap<BufferGeometry, Vector3>();
  private readonly spot = new Vector3();
  private readonly ghost: Mesh;
  /** Models from Blender by kind, level and side; empty until loadModels() has run. */
  private readonly models = new Map<string, SurfaceModel>();
  /** The buildings seen from afar (tools/blender/far.py): thinned bodies by kind, level (with 'b' for a second look) and side. */
  private readonly farModels = new Map<string, BufferGeometry>();
  /** Their level-3 scenes, to dress for the later ages when first needed. */
  private readonly farScenes = new Map<string, Object3D>();
  /** Where the camera stands (set each frame by the world view): buildings beyond FAR_FROM_M of it are drawn thinned. */
  private readonly viewer = new Vector3();
  /** The free places for goods, by the building's geometry (worked out once for each). */
  private readonly spots = new WeakMap<BufferGeometry, readonly YardSpot[]>();
  /** The later ages' fronts (levels 4 and 5: machines and street furniture before the door), by kind and level. */
  private readonly fronts = new Map<string, Object3D>();
  /** The level-3 models as loaded, to dress them for the later ages (levels 4 and 5) when first needed. */
  private readonly scenes = new Map<string, Object3D>();
  /** The moving part of each slot's building, shown when its model has one. */
  private readonly movers: Mesh[][] = [[], [], []];
  /** A rubble-stone plinth under each building, filling the gap where the ground falls away on a slope. */
  private readonly plinths: Mesh[][] = [[], [], []];
  private plinthCache: BufferGeometry | null = null;
  /** Building sites: the buildings' own material, cut off above each site's height reached (`userData.cutY`). */
  private readonly siteMaterial: MeshStandardNodeMaterial;
  /** A ruin (the campaign's burnt settlement): its walls cut off low and charred. */
  private readonly ruinMaterial: MeshStandardNodeMaterial;
  /** Each slot's scaffold, shown while its building goes up; geometries by the building's size. */
  private readonly scaffolds: Mesh[][] = [[], [], []];
  private readonly scaffoldCache = new Map<string, BufferGeometry>();

  /** A rubble-stone block, 8.6 m square and 1 m deep below its top (scaled down to the ground by each building). */
  private get plinthGeometry(): BufferGeometry {
    if (!this.plinthCache) {
      const stone = 0x8a8478;
      const b = new MeshBuilder(0, new Map([[stone, surfacePaint(this.lib, 'rubble')]]));
      b.box(0, -1, 0, 8.6, 1, 8.6, stone);
      this.plinthCache = b.build();
    }
    return this.plinthCache;
  }
  private readonly ghostMaterial: MeshBasicNodeMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly lib: SurfaceLibrary,
  ) {
    this.material = surfaceMaterial(lib, 'building', true);
    this.siteMaterial = surfaceMaterial(lib, 'building site', true);
    const cut = uniform(UNCUT).onObjectUpdate((frame) => (frame.object?.userData['cutY'] as number | undefined) ?? UNCUT);
    this.siteMaterial.maskNode = positionWorld.y.lessThan(cut);
    // A site not yet finished is drawn grey (its own colours washed out), so it reads as unbuilt at a glance;
    // it takes its colours when the last course is laid.
    const own = this.siteMaterial.colorNode as Node<'vec3'>;
    const grey = dot(own, vec3(0.299, 0.587, 0.114)).mul(1.1);
    this.siteMaterial.colorNode = mix(own, vec3(grey), 0.85);
    this.ruinMaterial = surfaceMaterial(lib, 'ruin', true);
    this.ruinMaterial.maskNode = positionWorld.y.lessThan(cut);
    // Soot: the stone and timber darkened, blackest towards the broken tops.
    const ruinOwn = this.ruinMaterial.colorNode as Node<'vec3'>;
    this.ruinMaterial.colorNode = ruinOwn.mul(0.32).add(vec3(0.03, 0.025, 0.02));
    for (const side of SIDES) {
      const tx = townX(side);
      const tz = townZ(side);
      const keep = new Mesh(keepGeometry(TEAM_HEX[side], lib), this.material);
      keep.name = `keep ${side}`;
      keep.position.set(tx, heightAtM(tx, tz), tz);
      // Banner and gate towards the enemy.
      // Square to the town's grid (its streets run along the map's axes), turned the quarter nearest the enemy.
      const towards = SIDE_COUNT === 3 ? facingToEnemy(side) - Math.PI / 2 : side === 0 ? Math.PI / 4 : -Math.PI * 0.75;
      keep.rotation.y = Math.round(towards / (Math.PI / 2)) * (Math.PI / 2);
      keep.castShadow = true;
      keep.receiveShadow = true;
      scene.add(keep);
      this.keeps.push(keep);
      // Until its models load it holds the keep's own shape (hidden): an empty geometry breaks the shader warm-up.
      const extra = new Mesh(keep.geometry, this.material);
      extra.name = `keep works ${side}`;
      extra.position.copy(keep.position);
      extra.rotation.y = keep.rotation.y;
      extra.castShadow = true;
      extra.receiveShadow = true;
      extra.visible = false;
      scene.add(extra);
      this.keepExtras.push(extra);
      for (let slot = 0; slot < TOWN.maxBuildings; slot++) {
        const mesh = new Mesh(this.geometry('house', 1, side), this.material);
        mesh.name = `building ${side}/${slot}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = false;
        scene.add(mesh);
        (this.slots[side] as Mesh[]).push(mesh);
        const mover = new Mesh(this.geometry('house', 1, side), this.material);
        mover.castShadow = true;
        mover.visible = false;
        mesh.add(mover);
        (this.movers[side] as Mesh[]).push(mover);
        const scaffold = new Mesh(this.geometry('house', 1, side), this.siteMaterial);
        scaffold.castShadow = true;
        scaffold.visible = false;
        mesh.add(scaffold);
        (this.scaffolds[side] as Mesh[]).push(scaffold);
        const plinth = new Mesh(this.plinthGeometry, this.material);
        plinth.name = `plinth ${side}/${slot}`;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        plinth.visible = false;
        scene.add(plinth);
        (this.plinths[side] as Mesh[]).push(plinth);
        (this.shown[side] as string[]).push('');
      }
    }
    this.ghostMaterial = new MeshBasicNodeMaterial({ name: 'ghost', transparent: true, opacity: 0.55, depthWrite: false, fog: false });
    this.ghost = new Mesh(this.geometry('house', 1, 0), this.ghostMaterial);
    this.ghost.name = 'placement ghost';
    this.ghost.visible = false;
    this.ghost.renderOrder = 3;
    scene.add(this.ghost);
  }

  /**
   * A scaffold about a building of this size: poles a little out from its walls, a plank walk with a rail
   * along every side at each storey's height, up to the eaves.
   */
  private scaffoldGeometry(box: Box3 | null): BufferGeometry {
    const [x0, x1, z0, z1, top] = box
      ? [box.min.x - SCAFFOLD_OUT_M, box.max.x + SCAFFOLD_OUT_M, box.min.z - SCAFFOLD_OUT_M, box.max.z + SCAFFOLD_OUT_M, Math.max(2.4, box.max.y * 0.8)]
      : [-4, 4, -4, 4, 4];
    const key = [x0, x1, z0, z1, top].map((v) => v.toFixed(1)).join(':');
    const cached = this.scaffoldCache.get(key);
    if (cached) return cached;
    const b = new MeshBuilder(0, new Map([[SCAFFOLD_PLANK, surfacePaint(this.lib, 'boards')], [SCAFFOLD_POLE, surfacePaint(this.lib, 'bark')]]));
    const along = (from: number, to: number): number[] => {
      const n = Math.max(1, Math.round((to - from) / 2.4));
      return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
    };
    for (const x of along(x0, x1)) for (const z of [z0, z1]) b.box(x, 0, z, 0.12, top, 0.12, SCAFFOLD_POLE);
    for (const z of along(z0, z1).slice(1, -1)) for (const x of [x0, x1]) b.box(x, 0, z, 0.12, top, 0.12, SCAFFOLD_POLE);
    const [cx, cz, wx, wz] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.5, z1 - z0 + 0.5];
    for (let y = 1.5; y < top - 0.3; y += 1.6) {
      for (const z of [z0, z1]) {
        b.box(cx, y, z, wx, 0.06, 0.55, SCAFFOLD_PLANK);
        b.box(cx, y + 0.95, z + (z === z0 ? -0.22 : 0.22), wx, 0.07, 0.07, SCAFFOLD_POLE);
      }
      for (const x of [x0, x1]) {
        b.box(x, y, cz, 0.55, 0.06, wz, SCAFFOLD_PLANK);
        b.box(x + (x === x0 ? -0.22 : 0.22), y + 0.95, cz, 0.07, 0.07, wz, SCAFFOLD_POLE);
      }
    }
    // A ladder up the front.
    for (const dx of [-0.25, 0.25]) b.box(cx + 1.2 + dx, 0, z1 + 0.35, 0.07, top, 0.07, SCAFFOLD_POLE);
    for (let y = 0.3; y < top; y += 0.35) b.box(cx + 1.2, y, z1 + 0.35, 0.5, 0.04, 0.05, SCAFFOLD_PLANK);
    const geometry = b.build();
    this.scaffoldCache.set(key, geometry);
    return geometry;
  }

  /**
   * Loads every model listed in `<base>buildings/index.json`. A model that fails to load leaves its
   * kind on the shapes from code, with a warning: the game is playable without them.
   */
  async loadModels(base: string): Promise<number> {
    // The sty's pigs (a plain mesh; buildings built from code use it once it is here).
    try {
      const pig = await fetch(`${base}props/pig.json`);
      if (pig.ok) setPigModel((await pig.json()) as PropModel);
      const cannon = await fetch(`${base}props/cannon.json`);
      if (cannon.ok) setCannonModel((await cannon.json()) as PropModel);
    } catch {
      // Built pigs then.
    }
    const response = await fetch(freshUrl(base, 'buildings/index.json'));
    if (!response.ok) {
      console.warn(`[models] no index at ${base}buildings/index.json (${response.status}): buildings keep their shapes from code`);
      return 0;
    }
    const index = (await response.json()) as Record<string, { file: string; front?: boolean; far?: string }>;
    const loader = new GLTFLoader();
    // Several levels may share one file (tools/blender/convert.py's one_file): fetched and parsed once.
    const files = new Map<string, ReturnType<GLTFLoader['loadAsync']>>();
    const load = (file: string): ReturnType<GLTFLoader['loadAsync']> => {
      let job = files.get(file);
      if (!job) {
        job = loader.loadAsync(freshUrl(base, `buildings/${file}`));
        files.set(file, job);
      }
      return job;
    };
    const jobs = Object.entries(index).map(async ([key, entry]) => {
      const [kind, level] = key.split(':') as [BuildingKind, string];
      if ((kind as string) === 'keep') {
        // The keep from Buckstone Castle (tools/blender/keep.py): one model, both sides, each its own flag.
        try {
          const gltf = await loader.loadAsync(freshUrl(base, `buildings/${entry.file}`));
          // Its own flag is a stiff sheet: the waving one of the markers (Markers.updateFlags) flies there instead.
          gltf.scene.getObjectByName('flag')?.removeFromParent();
          for (const side of SIDES) {
            const body = surfaceModel(gltf.scene, this.lib, TEAM_HEX[side]).body;
            (this.keeps[side] as Mesh).geometry = body;
            this.keepLooks.set(`3:${side}`, body);
          }
        } catch (error) {
          console.warn(`[models] ${entry.file} did not load: ${String(error)}`);
        }
        return;
      }
      if ((kind as string) === 'camp') {
        // The invader's camp (tools/blender/town.py camp): placed by update() in the missions that have one.
        try {
          const gltf = await load(entry.file);
          const mesh = new Mesh(surfaceModel(gltf.scene, this.lib, TEAM_HEX[COMPUTER]).body, this.material);
          mesh.name = 'camp';
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.visible = false;
          this.scene.add(mesh);
          this.camp = mesh;
        } catch (error) {
          console.warn(`[models] ${entry.file} did not load: ${String(error)}`);
        }
        return;
      }
      if ((kind as string) === 'keepkit') {
        // The keep's looks at its other levels (tools/blender/buildings.py keepkit).
        try {
          const gltf = await load(entry.file);
          for (const side of SIDES) this.keepLooks.set(`${level}:${side}`, surfaceModel(gltf.scene, this.lib, TEAM_HEX[side]).body);
        } catch (error) {
          console.warn(`[models] ${entry.file} did not load: ${String(error)}`);
        }
        return;
      }
      if (!(BUILDING_KINDS as readonly string[]).includes(kind)) return;
      try {
        const gltf = await load(entry.file);
        if (entry.front) {
          // Levels 4 and 5: only the age's machines before the front; joined to the level-3 model in modelOf.
          this.fronts.set(`${kind}:${level}`, gltf.scene);
          return;
        }
        // A second look ('1b'…'3b'): every other building of the kind wears it.
        const second = level.endsWith('b');
        const n = Number.parseInt(level, 10);
        const era = n >= 4 ? n - 2 : 1;
        for (const side of SIDES) this.models.set(`${kind}:${level}:${side}`, this.withWindows(surfaceModel(gltf.scene, this.lib, TEAM_HEX[side], era), kind, level));
        if (n === 3) this.scenes.set(second ? `${kind}b` : kind, gltf.scene);
        if (entry.far) {
          const far = await load(entry.far);
          for (const side of SIDES) this.farModels.set(`${kind}:${level}:${side}`, surfaceModel(far.scene, this.lib, TEAM_HEX[side], era).body);
          if (n === 3) this.farScenes.set(second ? `${kind}b` : kind, far.scene);
        }
      } catch (error) {
        console.warn(`[models] ${entry.file} did not load: ${String(error)}`);
      }
    });
    await Promise.all(jobs);
    if (HAS_FORTRESS) await this.loadDonjon(base, loader);
    // Shown buildings pick up their models at the next update.
    for (const shown of this.shown) shown.fill('');
    return this.models.size / 2;
  }

  /**
   * The fortress's donjon (map layout 'fortress'): cut out of the Medieval Castle model (its walls and towers are
   * the game's own, laid by the scenario, so they can be breached), stood in the inner yard facing the player.
   */
  private async loadDonjon(base: string, loader: GLTFLoader): Promise<void> {
    try {
      const gltf = await loader.loadAsync(freshUrl(base, 'buildings/fortress_1.glb'));
      const body = surfaceModel(gltf.scene, this.lib, TEAM_HEX[1]).body;
      const g = cutOut(body, DONJON_IN_MODEL);
      g.translate(-(DONJON_IN_MODEL.minX + DONJON_IN_MODEL.maxX) / 2, 0, -(DONJON_IN_MODEL.minZ + DONJON_IN_MODEL.maxZ) / 2);
      const mesh = new Mesh(g, this.material);
      mesh.name = 'donjon';
      const [x, z] = fortressPoint(0, CAMPAIGN.fortress.donjonAtM);
      mesh.position.set(x, heightAtM(x, z), z);
      mesh.rotation.y = fortressFrame().yawRad;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    } catch (error) {
      console.warn(`[models] fortress_1.glb did not load: ${String(error)}`);
    }
  }

  /**
   * The model of a building at a level: as loaded for levels 1–3; for 4 and 5 (the later ages) the level-3
   * model dressed in that age's surfaces (surfaceModel's ERA_LOOK) with the age's front joined to it (machines and
   * street furniture before the door, tools/blender/era.py), made the first time it is asked for.
   */
  private modelOf(kind: BuildingKind, level: number, side: Side, second = false): SurfaceModel | undefined {
    if (second) {
      const own = this.models.get(`${kind}:${level}b:${side}`);
      if (own) return own;
      if (level > 3 && this.scenes.has(`${kind}b`)) return this.modelOfLater(kind, level, side, true);
      // No second look for this kind or level: the first.
    }
    const known = this.models.get(`${kind}:${level}:${side}`);
    if (known || level <= 3) return known;
    return this.modelOfLater(kind, level, side, false);
  }

  /** A house gets its side and back windows (houseWindows.ts); anything else stays as it is. */
  private withWindows(model: SurfaceModel, kind: BuildingKind, look: string): SurfaceModel {
    const windows = kind === 'house' ? houseWindows(look, this.lib) : null;
    const body = windows ? mergeGeometries([model.body, windows]) : null;
    if (!body) return model;
    body.computeBoundingBox();
    body.computeBoundingSphere();
    return { ...model, body };
  }

  /** Levels 4 and 5: the level-3 model (of the first or second look) in the age's surfaces, with the age's front. */
  private modelOfLater(kind: BuildingKind, level: number, side: Side, second: boolean): SurfaceModel | undefined {
    if (level <= 3) return undefined;
    const key = `${kind}:${level}${second ? 'b' : ''}:${side}`;
    const known = this.models.get(key);
    if (known) return known;
    const scene = this.scenes.get(second ? `${kind}b` : kind) ?? this.scenes.get(kind);
    if (!scene) return undefined;
    const look = second && this.scenes.has(`${kind}b`) ? '3b' : '3';
    let dressed = this.withWindows(surfaceModel(scene, this.lib, TEAM_HEX[side], level - 2), kind, look);
    const frontScene = this.fronts.get(`${kind}:${level}`);
    if (frontScene) {
      // The building and its age's front in one geometry; the front's turning part (a flywheel) if it has one.
      const front = surfaceModel(frontScene, this.lib, TEAM_HEX[side], level - 2);
      const body = mergeGeometries([dressed.body, front.body]);
      if (body) {
        body.computeBoundingBox();
        body.computeBoundingSphere();
        dressed = { body, parts: front.parts.length > 0 ? front.parts : dressed.parts, smoke: [...dressed.smoke, ...front.smoke] };
      }
    }
    this.models.set(key, dressed);
    return dressed;
  }

  /** Where goods can lie before a building, clear of what its model has in the yard (in the model's own metres). */
  goodsSpots(b: Building, side: Side): readonly YardSpot[] {
    const geometry = this.geometry(b.kind, b.level, side, secondLook(b));
    let spots = this.spots.get(geometry);
    if (!spots) {
      spots = yardSpots(geometry, YARD_MAX_PIECES);
      this.spots.set(geometry, spots);
    }
    return spots;
  }

  private geometry(kind: BuildingKind, level: number, side: Side, second = false): BufferGeometry {
    const key = `${kind}:${level}:${side}`;
    const model = this.modelOf(kind, level, side, second);
    if (model) return model.body;
    let g = this.cache.get(key);
    if (!g) {
      g = buildingGeometry(kind, level, TEAM_HEX[side], this.lib);
      this.cache.set(key, g);
    }
    return g;
  }

  /**
   * The thinned body of a building for the far view, or null where there is none: as loaded for levels 1–3; for 4 and 5
   * the level-3 one in the age's surfaces with the age's front joined (made the first time it is asked for).
   */
  private farGeometry(kind: BuildingKind, level: number, side: Side, second: boolean): BufferGeometry | null {
    const look = second && this.farModels.has(`${kind}:${Math.min(level, 3)}b:${side}`) ? 'b' : '';
    const key = `${kind}:${level}${look}:${side}`;
    const known = this.farModels.get(key);
    if (known || level <= 3) return known ?? null;
    const scene = this.farScenes.get(`${kind}${look}`);
    if (!scene) return null;
    const parts = [surfaceModel(scene, this.lib, TEAM_HEX[side], level - 2).body];
    const frontScene = this.fronts.get(`${kind}:${level}`);
    if (frontScene) parts.push(surfaceModel(frontScene, this.lib, TEAM_HEX[side], level - 2).body);
    const body = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    if (!body) return null;
    body.computeBoundingBox();
    body.computeBoundingSphere();
    this.farModels.set(key, body);
    return body;
  }

  /** The camera's place, each frame before update(): it decides which buildings are drawn thinned. */
  setViewer(x: number, y: number, z: number): void {
    this.viewer.set(x, y, z);
  }

  /** Makes every geometry the player can call up, so the first click on a building does not hitch. */
  warm(): void {
    for (const side of SIDES) {
      for (const kind of BUILDING_KINDS) {
        this.geometry(kind, 1, side);
      }
    }
  }

  /** Shows the building about to be placed (null hides it), green where it may stand and red where not. */
  setGhost(kind: BuildingKind | null, x: number, z: number, yawRad: number, allowed: boolean): void {
    this.ghost.visible = kind !== null;
    if (kind === null) return;
    this.ghost.geometry = this.geometry(kind, 1, 0);
    this.ghost.position.set(x, groundUnder(x, z, yawRad)[1] + 0.05, z);
    this.ghost.rotation.y = yawRad;
    this.ghostMaterial.color.copy(allowed ? GHOST_OK : GHOST_BAD);
  }

  /**
   * Where the sides' flags fly: on the highest point of each standing keep and finished watchtower, as drawn now.
   * Writes x, y, z, side, size per flag to `out` (a keep's flag is larger than a tower's); returns how many.
   */
  flagSpots(world: World, out: number[]): number {
    out.length = 0;
    for (const town of world.towns) {
      const side = town.side;
      const keep = this.keeps[side] as Mesh;
      if (keep.visible && town.keepHp > 0) this.pushTop(keep, keep.geometry, side, KEEP_FLAG_SIZE, out);
      town.plots.forEach((b, slot) => {
        if (!b || b.kind !== 'tower' || b.constructionLeftS > 0) return;
        const mesh = (this.slots[side] as Mesh[])[slot] as Mesh;
        if (mesh.visible) this.pushTop(mesh, (mesh.userData['near'] as BufferGeometry | undefined) ?? mesh.geometry, side, TOWER_FLAG_SIZE, out);
      });
    }
    return out.length / 4;
  }

  private pushTop(mesh: Mesh, geometry: BufferGeometry, side: number, size: number, out: number[]): void {
    let top = this.tops.get(geometry);
    if (!top) {
      top = highestPoint(geometry);
      this.tops.set(geometry, top);
    }
    mesh.updateMatrixWorld();
    this.spot.copy(top).applyMatrix4(mesh.matrixWorld);
    out.push(this.spot.x, this.spot.y, this.spot.z, side, size);
  }

  /**
   * Writes x, y, z and how badly it burns (0–1) of every building with less than half its strength left, and of a
   * battered keep, into `out`; returns how many. An attacker sees which house is about to fall.
   */
  burning(world: World, out: Float32Array): number {
    let n = 0;
    const capacity = out.length / 4;
    const add = (x: number, y: number, z: number, left: number): void => {
      if (left <= 0 || left >= BURNS_BELOW || n >= capacity) return;
      out.set([x, y, z, Math.min(1, (BURNS_BELOW - left) / 0.4)], n++ * 4);
    };
    for (const town of world.towns) {
      const keep = this.keeps[town.side] as Mesh;
      if (keep.visible) add(keep.position.x, keep.position.y + 6, keep.position.z, town.keepHp / keepRules(town).hp);
      town.plots.forEach((b, slot) => {
        if (!b || b.ruin || b.constructionLeftS > 0) return;
        const mesh = (this.slots[town.side] as Mesh[])[slot] as Mesh;
        add(b.x, mesh.position.y + (mesh.userData['height'] as number) * 0.6, b.z, b.hp / buildingMaxHp(b.kind, b.level));
      });
    }
    return n;
  }

  /**
   * Writes x, y, z of every point smoke rises from now into `out`; returns how many. A house smokes
   * while people live in it; a workshop while someone works there; the smelter's clamp always.
   */
  smokeSources(world: World, out: Float32Array): number {
    let n = 0;
    const capacity = out.length / 3;
    for (const town of world.towns) {
      for (const b of town.plots) {
        if (!b || b.constructionLeftS > 0) continue;
        const model = this.modelOf(b.kind, b.level, town.side, secondLook(b));
        if (!model || model.smoke.length === 0) continue;
        const busy = b.kind === 'house' ? b.residents > 0 : b.workRate > 0 || b.kind === 'smelter';
        if (!busy) continue;
        const y = groundUnder(b.x, b.z, b.yawRad)[1];
        const size = sizeOf(b.kind, b.level);
        const [wide, high, deep] = varied(b);
        const cos = Math.cos(b.yawRad) * size;
        const sin = Math.sin(b.yawRad) * size;
        for (const point of model.smoke) {
          if (n >= capacity) return n;
          out[n * 3] = b.x + point.x * wide * cos + point.z * deep * sin;
          out[n * 3 + 1] = y + point.y * size * high;
          out[n * 3 + 2] = b.z - point.x * wide * sin + point.z * deep * cos;
          n++;
        }
      }
    }
    return n;
  }

  update(world: World, frameSeconds = 0): void {
    const c = world.campaign;
    if (this.camp) {
      // Missions 1 and 2: the camp's ring stands behind the host drawn up before it, its gate towards the town.
      const shown = c !== null && c.mission <= 2;
      this.camp.visible = shown;
      if (shown && c) {
        const [x, z] = campCentre(c.campX, c.campZ);
        this.camp.position.set(x, heightAtM(x, z), z);
        this.camp.rotation.y = facingToEnemy(COMPUTER);
      }
    }
    for (const town of world.towns) {
      const side = town.side;
      const keep = this.keeps[side] as Mesh;
      // Each level its own look: a timber gród, a stone tower keep, the castle, then the castle with gun towers and
      // curtains, then ringed and bastioned. Without those models, the castle grows with the level.
      const level = Math.max(1, Math.min(5, town.keepLevel));
      const own = this.keepLooks.get(`${Math.min(level, 3) === 3 ? 3 : level}:${side}`);
      if (own && keep.geometry !== own) keep.geometry = own;
      const size = own ? 1 : (KEEP_SCALE[level - 1] ?? 1);
      // A fallen one is a stump of its walls.
      keep.scale.set(size, town.keepHp > 0 ? size : 0.22, size);
      // No town at all on this side (the invader's camp in the campaign).
      keep.visible = !town.absent;
      const extra = this.keepExtras[side] as Mesh;
      const works = level >= 4 ? this.keepLooks.get(`${level}:${side}`) : undefined;
      if (works && extra.geometry !== works) extra.geometry = works;
      extra.visible = !town.absent && works !== undefined && town.keepHp > 0;
      for (let slot = 0; slot < TOWN.maxBuildings; slot++) {
        const b: Building | null = town.plots[slot] ?? null;
        const mesh = (this.slots[side] as Mesh[])[slot] as Mesh;
        const shown = this.shown[side] as string[];
        const key = b ? `${b.kind}:${b.level}:${b.x.toFixed(1)}:${b.z.toFixed(1)}:${b.yawRad.toFixed(2)}` : '';
        if (key !== shown[slot]) {
          shown[slot] = key;
          mesh.visible = b !== null;
          if (!b) ((this.plinths[side] as Mesh[])[slot] as Mesh).visible = false;
          const mover = (this.movers[side] as Mesh[])[slot] as Mesh;
          mover.visible = false;
          mover.userData['part'] = false;
          if (b) {
            mesh.geometry = this.geometry(b.kind, b.level, side, secondLook(b));
            mesh.userData['near'] = mesh.geometry;
            mesh.userData['far'] = this.farGeometry(b.kind, b.level, side, secondLook(b));
            mesh.userData['isFar'] = false;
            const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
            mesh.userData['height'] = box ? box.max.y : 4;
            ((this.scaffolds[side] as Mesh[])[slot] as Mesh).geometry = this.scaffoldGeometry(body(mesh.geometry));
            // On a slope the building stands on the highest ground under it (no wall sinks into the hill);
            // a plinth of rubble stone fills in down to the lowest.
            const [low, high] = groundUnder(b.x, b.z, b.yawRad);
            mesh.position.set(b.x, high, b.z);
            mesh.rotation.y = b.yawRad;
            // Each level a size up as well as its own model: a small first building, a grander last one (the
            // footprint stays within the plot). Its sails and scaffold, its children, grow with it.
            const grow = sizeOf(b.kind, b.level);
            const [wide, high01, deep] = varied(b);
            mesh.scale.set(grow * wide, grow * high01, grow * deep);
            mesh.userData['height'] = (mesh.userData['height'] as number) * grow * high01;
            const plinth = (this.plinths[side] as Mesh[])[slot] as Mesh;
            plinth.visible = high - low > 0.4;
            plinth.position.set(b.x, high + 0.02, b.z);
            plinth.rotation.y = b.yawRad;
            // A watchtower stands on a narrower footing than a house.
            const narrow = b.kind === 'tower' ? 0.62 : 1;
            plinth.scale.set(narrow, high - low + 0.4, narrow);
            const part = this.modelOf(b.kind, b.level, side, secondLook(b))?.parts[0];
            if (part) {
              mover.geometry = part.geometry;
              mover.position.copy(part.pivot);
              mover.userData['part'] = true;
            }
          }
        }
        if (b) {
          // Sails turn while the mill grinds.
          const mover = (this.movers[side] as Mesh[])[slot] as Mesh;
          if (mover.visible && b.cycleStarted && b.workRate > 0 && b.constructionLeftS <= 0) mover.rotation.z += frameSeconds * SAIL_TURN_RAD_S * b.workRate;
          const built = b.constructionLeftS > 0 && b.constructionTotalS > 0 ? 1 - b.constructionLeftS / b.constructionTotalS : 1;
          const site = built < 1;
          // From afar the thinned body (not for a site or a ruin: they are cut by height, and the near model holds the cut).
          const far = mesh.userData['far'] as BufferGeometry | null;
          if (far) {
            const d = Math.hypot(b.x - this.viewer.x, b.z - this.viewer.z, (mesh.position.y - this.viewer.y) * 0.5);
            const wasFar = mesh.userData['isFar'] === true;
            const wantFar = !site && !b.ruin && (wasFar ? d > FAR_FROM_M - FAR_HYSTERESIS_M : d > FAR_FROM_M);
            if (wantFar !== wasFar) {
              mesh.geometry = wantFar ? far : (mesh.userData['near'] as BufferGeometry);
              mesh.userData['isFar'] = wantFar;
            }
          }
          const scaffold = (this.scaffolds[side] as Mesh[])[slot] as Mesh;
          if (b.ruin) {
            // Burnt out: the walls broken off at under half their height, black with soot; no roof, no sails.
            mesh.material = this.ruinMaterial;
            mover.visible = false;
            scaffold.visible = false;
            mesh.userData['cutY'] = mesh.position.y + (mesh.userData['height'] as number) * RUIN_SHARE;
            continue;
          }
          mesh.material = site ? this.siteMaterial : this.material;
          mover.visible = mover.userData['part'] === true && !site;
          scaffold.visible = site && built >= FOOTING_SHARE;
          if (site) {
            // Footings first, then the walls course by course; the scaffold keeps a little ahead of them.
            const height = mesh.userData['height'] as number;
            const rise = built < FOOTING_SHARE ? 0 : (built - FOOTING_SHARE) / (1 - FOOTING_SHARE);
            const cutY = mesh.position.y + FOOTING_M + Math.max(0, height - FOOTING_M) * rise;
            mesh.userData['cutY'] = cutY;
            scaffold.userData['cutY'] = cutY + SCAFFOLD_AHEAD_M;
          } else mesh.userData['cutY'] = UNCUT;
        }
      }
    }
  }
}

/**
 * The building's body without its yard: the box about whatever stands above 45% of its height (walls
 * and roof; not the piles, fences and stalls about it), down to the ground.
 */
function body(geometry: BufferGeometry): Box3 | null {
  const cached = bodies.get(geometry);
  if (cached !== undefined) return cached;
  const position = geometry.getAttribute('position');
  let top = 0;
  for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
  const box = new Box3();
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < top * 0.45) continue;
    box.expandByPoint(point.fromBufferAttribute(position, i));
  }
  const found = box.isEmpty() ? null : box;
  if (found) found.min.y = 0;
  bodies.set(geometry, found);
  return found;
}
const bodies = new WeakMap<BufferGeometry, Box3 | null>();

/** A ruin's walls stand to this share of the building's height. */
const RUIN_SHARE = 0.38;

/**
 * The lowest and highest ground under a building's footprint (a square about 8 m across, turned with it),
 * from nine points: its floor goes at the highest.
 */
/** The buildings' flags (markers.ts) on a keep and on a watchtower: times the plain flag (a 3.2 m pole, 1.9 m of cloth). */
const KEEP_FLAG_SIZE = 1.9;
const TOWER_FLAG_SIZE = 1.35;

/** The highest vertex of a geometry, in its own frame. */
function highestPoint(geometry: BufferGeometry): Vector3 {
  const position = geometry.getAttribute('position');
  const top = new Vector3(0, -Infinity, 0);
  if (!position) return top.set(0, 0, 0);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > top.y) top.set(position.getX(i), y, position.getZ(i));
  }
  return top;
}

export function groundUnder(x: number, z: number, yawRad: number): [number, number] {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  for (const a of [-3.8, 0, 3.8]) {
    for (const b of [-3.8, 0, 3.8]) {
      const h = heightAtM(x + a * c + b * s, z - a * s + b * c);
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
  }
  return [low, high];
}

/** The donjon's footprint in the Medieval Castle model (metres, its gate towards +Z): the keep in the middle of its yard. */
const DONJON_IN_MODEL = { minX: -19, maxX: 18, minZ: -46, maxZ: -8 };

/** The triangles of a geometry whose middles lie over a box (x, z), as a geometry of their own. */
function cutOut(source: BufferGeometry, box: { minX: number; maxX: number; minZ: number; maxZ: number }): BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  const pos = g.getAttribute('position');
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const x = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const z = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ) keep.push(t);
  }
  const out = new BufferGeometry();
  for (const [name, attr] of Object.entries(g.attributes)) {
    const size = attr.itemSize;
    const src = attr.array as Float32Array;
    const dst = new (src.constructor as Float32ArrayConstructor)(keep.length * 3 * size);
    keep.forEach((t, k) => dst.set(src.subarray(t * size, (t + 3) * size), k * 3 * size));
    out.setAttribute(name, new BufferAttribute(dst, size, attr.normalized));
  }
  out.computeBoundingSphere();
  return out;
}
