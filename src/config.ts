import type { BuildingKind, Cost, Difficulty, ResourceId, UnitKind } from './sim/types.ts';
import { THREE_TOWNS } from './sim/setting.ts';

// Every tunable of the game in one place, with units (rules §10). Values marked
// "tuned" were set by playing the headless balance tests in tests/; the rest
// name their source.

export const SIM = {
  /** Fixed logic step (rules §5). */
  stepSeconds: 1 / 60,
  /** More than this per rendered frame and the game slows down instead of spiralling. */
  maxStepsPerFrame: 5,
} as const;

export const MAP = {
  /** Playable square, centred on the origin: larger on the map of three towns ('triangle'). */
  sizeM: THREE_TOWNS ? 860 : 680,
  halfM: THREE_TOWNS ? 430 : 340,
  /** The map of three towns: the keeps stand this far from the middle, a third of a circle apart (the player's to the south). */
  triangleRadiusM: 320,
  /** Town centres sit on the diagonal, this far from the origin on each axis (the first place a keep may stand). */
  townOffsetM: 232,
  /**
   * The places the player's keep may stand, (x, z), one picked before the game (src/sim/layout.ts): in
   * the south-west corner, up the west edge, along the south edge. The computer's is always the same
   * place turned half a circle about the middle.
   */
  startSites: [
    [-232, 232],
    [-236, 140],
    [-140, 236],
  ],
  /** Ground is level inside this radius of a keep, then blends into the hills. */
  townFlatRadiusM: 26,
  townBlendRadiusM: 85,
  /** The fortress layout (the campaign's last mission): the computer's keep on a level plateau this wide, raised this much, falling away to the plain by this far; no woods nearer than this. */
  fortressFlatRadiusM: 100,
  fortressBlendRadiusM: 165,
  fortressRiseM: 7,
  fortressClearM: 125,
  /** Peak-to-mean height of the rolling hills, of the finer folds on them, and of the two knolls that flank the field. */
  hillHeightM: 13,
  foldHeightM: 2.2,
  knollHeightM: 15,
  knollRadiusM: 48,
  /** The knolls stand this far to either side of the map's middle. */
  knollOffsetM: 105,
  /** The hills are this much lower on the open field between the towns, where the lines meet. */
  fieldReliefFactor: 0.5,
  /** No trees inside this radius of a town, nor on the open field between the towns. */
  forestClearRadiusM: 66,
  /** The road through the forest (map layout 'forest'): the clearing round each town, and half the width of the ride between them. */
  forestLayoutClearingM: 105,
  /**
   * The crossing (map layout 'river'): a river across the middle, bending this far either side of the
   * line between the knolls, this wide and this deep, with banks this wide; a causeway in the middle and a
   * ford on each knoll's line, this wide along the river, the ford's water this shallow.
   */
  riverBendM: 22,
  riverHalfWidthM: 8,
  riverDepthM: 2.4,
  riverBankM: 22,
  crossingHalfM: 10,
  fordDepthM: 0.25,
  forestRideHalfWidthM: 12,
  fieldHalfWidthM: 46,
  terrainSeed: 7,
  /**
   * The two grey massifs on the flanks, in the corners the towns do not hold: centred this far out on
   * each axis, this wide and this high. Their foothills can be climbed; inside `blockShare` of their
   * radius the rock is sheer, and no one walks, builds or lays a road there.
   */
  mountainOffsetM: 215,
  mountainRadiusM: 92,
  mountainHeightM: 80,
  mountainBlockShare: 0.7,
  /** Rocky crags on the flanks of the field, natural obstacles an army must go round. */
  cragRadiusM: 17,
  cragHeightM: 16,
  cragBlockShare: 0.85,
  /** Where the crags stand, as (forward, side) from the map's middle in the player's axes; the list is its own half-turn. */
  crags: [
    [-70, 150],
    [70, -150],
    [-75, -155],
    [75, 155],
  ],
  /**
   * The valley (map layout 'valley', the campaign's missions 3–4): two ridges of mountains along the way
   * between the keeps, this far to either side of it, from `fromM` to `toM` along it (a peak every `everyM`);
   * at the far end a pass between two spurs this far from the middle.
   */
  valley: { ridgeSideM: 175, fromM: -190, toM: 170, everyM: 52, radiusM: 62, heightM: 46, passAtM: 225, passSideM: 112, passRadiusM: 58 },
} as const;

export const TOWN = {
  /** Buildings a side may have at once. */
  maxBuildings: 64,
  /** A side builds within this distance of its own keep, and no nearer than this to the enemy's. */
  territoryRadiusM: 280,
  /** Besides the keep's circle, a side may build this near any of its own finished buildings: the town grows outward. */
  buildingReachM: 70,
  /** Farms and vineyards may go this far: the farmers walk further out to open land. Woodcutters, quarries and mines may go anywhere. */
  fieldTerritoryRadiusM: 340,
  enemyKeepClearM: 90,
  /** Free ground kept between two buildings' footprints. */
  buildingGapM: 1.5,
  /** The building grid's spacing (a multiple of the road cell): a building per cell leaves room for a street between rows. */
  gridM: 16,
  /** A building needs ground this level: the most its footprint may rise from its lowest to its highest point. */
  maxFootprintRiseM: 2.2,
  /** How near a woodcutter must be to trees, a fisher to water, a quarry or mine to its rock. */
  forestReachM: 26,
  /** A forester (who plants) and a hunter (who stalks) want woods this near, not a stand of grown timber. */
  woodsReachM: 40,
  waterReachM: 16,
  depositReachM: 15,
  /** The lakes: each side's lies this far from its keep (towards the enemy, and to one side), with this radius and depth. */
  lakeForwardM: 70,
  lakeSideM: 62,
  lakeRadiusM: 27,
  lakeDepthM: 2.4,
  /** Outcrops of building stone and of iron ore: radius of each. */
  depositRadiusM: 9,
  /** Footprint radius used for clicks, melee reach on buildings and keeping soldiers out. */
  buildingRadiusM: 5.5,
  keepRadiusM: 11,
  keepHp: 1800,
  /** The keep's garrison shoots at enemies this close, one arrow per interval. */
  keepRangeM: 55,
  keepShotIntervalS: 1,
  keepArrowDamage: 9,
  /** Height the keep's archers shoot from. */
  keepTopM: 13,
  /** Men who have run from a fight gather this far from their keep. */
  refugeRadiusM: 56,
  /** New regiments form up this far from the keep, towards the middle of the map. */
  rallyDistanceM: 66,
  keepGoldPerSecond: 0.4,
  startingStock: { gold: 340, wood: 90, stone: 40, bread: 40 } as Cost,
} as const;

export const PEOPLE = {
  /** The keep's own household: the people a game starts with, and who they are again after a disaster. */
  keepResidents: 8,
  /** People a house holds at levels 1…5. */
  houseResidents: [8, 12, 16, 20, 24] as readonly number[],
  /** A fed house with room takes in a newcomer this often. */
  growSeconds: 30,
  /** Rations one person eats a minute at home (tuned with the soldiers' 0.25: work makes hungrier). */
  rationsPerMinute: 0.3,
  /** Tax from each fed townsman. */
  taxGoldPerSecond: 0.02,
  /** A person walks briskly; under a load the same (a sack, not a millstone). Tuned: at 1.4 the farms' corn did not reach the bakery in time. */
  walkSpeedMs: 2.0,
  /** Units of one good a carrier takes at once on foot (TRANSPORT raises it). */
  carryCapacity: 8,
  /** Seconds to pick a load up or set it down. */
  handlingSeconds: 1,
  /** A building's stores: carriers fill inputs up to the target; work stops when an output reaches its cap. */
  inputTarget: 8,
  outputCap: 24,
  /** Outputs are carried to the keep once a full load lies in the yard; this few when the keep is short of the good or the yard nearly full. */
  clearOutputAt: 4,
  /** Rations a house likes to have in the larder. */
  houseFoodTarget: 5,
  /** Share of the people without a workplace who build while anything is being built; the rest carry. */
  builderShare: 0.3,
  maxBuildersPerSite: 3,
  /** A town keeps at least this many free hands when men are called up: someone has to carry the bread. */
  minFreeAfterCallUp: 4,
  /** Carriers the town always keeps: no worker or builder is taken from the last four, so goods keep moving. */
  minCarriers: 4,
  /** People run for the keep when an enemy regiment is this close, and come back this long after it has gone. */
  fleeRadiusM: 32,
  calmSeconds: 6,
  /** How close a person must be to a door or a spot to be "there". */
  arriveM: 1.2,
  /** Most people a side can have (pool size). */
  maxPerSide: 170,
} as const;

/**
 * The town on a chessboard (src/sim/streets.ts): building squares (TOWN.gridM) in blocks of `blockSquares` ×
 * `blockSquares`, a street `widthCells` road cells wide between blocks; the keep's block reaches `keepBlockHalf`
 * squares out from it (its yard). A building on the grid faces a street, and its road to the keep runs along them.
 */
export const STREETS = { blockSquares: 2, keepBlockHalf: 1, widthCells: 2 };

export const ROADS = {
  /** The grid roads and paths are laid on: one cell is this many metres square. */
  cellM: 2,
  /** A road costs this much stone for every cell it covers (rounded up over the whole stretch). */
  stonePerCell: 0.34,
  /** How fast people walk on a road, on open ground and among trees, as a share of their walking pace. */
  roadSpeedFactor: 1.4,
  /** On a track of trodden earth (the way out to a farm off the town's streets; it costs nothing to lay). */
  trackSpeedFactor: 1.2,
  openSpeedFactor: 1,
  forestSpeedFactor: 0.7,
  /**
   * Cells the path finder may look at in one step of the simulation, all searches together: people who
   * need a way after that wait a step (measured: a 160 m way looks at about 4 000 cells, 1.3 ms).
   */
  cellsPerStep: 8000,
  /** One search gives up after this many cells and the walker goes straight: no single search costs more than about 3 ms. */
  maxCellsPerSearch: 12000,
  /** A goal in water or inside a building is moved to the nearest open cell within this many cells. */
  goalSnapCells: 6,
  /** Way points a path may hold. */
  maxWaypoints: 96,
} as const;

/** A road that finds its own way between two places (src/sim/roadPlan.ts), while the grid is on. */
export const WAYS = {
  /** An end pointed at this near a building's door, a road or a line between two squares is drawn to it (m). */
  doorSnapM: 5,
  roadSnapM: 4,
  lineSnapM: 4,
  /** The lines between the squares draw a road only this near the keep (m): further out it goes as the land lies. */
  gridReachM: 160,
  /** What a cell of 2 m costs the way: a road already there, the line half-way between two squares, a square of the grid, open land further out, wood, a rock outcrop. */
  laidCost: 0.45,
  laneCost: 0.8,
  squareCost: 1.8,
  openCost: 1.25,
  forestCost: 2,
  rockCost: 3,
  /** And more for a cell of a field, and for one right by a house's wall. */
  fieldCost: 8,
  wallsideCost: 1.4,
  /** A bend of 0, 45 and 90 degrees. */
  bendCost: [0, 0.9, 2] as readonly number[],
  /** The least a cell to the goal is taken to cost (the search leans towards the goal by this much). */
  guess: 0.75,
  /** The search looks this many cells past the two ends, and this far round for the nearest road when there is no second end. */
  marginCells: 20,
  seekCells: 45,
  /** And gives up after so many steps. */
  maxLooked: 250_000,
} as const;

/** Walls are drawn like roads, a cell at a time, and stop everyone; the enemy's men batter them down. */
export const WALLS = {
  /** Stone for each 2 m of wall. */
  stonePerCell: 3,
  /** Blows a cell takes before it falls. */
  hp: 260,
  /** Share of an engine's stone or ball that a wall takes. */
  shotFactor: 0.6,
  /** Share of a soldier's blow that a wall takes: swords and pike butts do little to stone, so a wall wants ladders,
   * a ram (SIEGE) or guns; four men still hack through a stretch in a minute or so. */
  meleeFactor: 0.2,
  /** A stone damages wall cells this far from where it lands, besides any it hits. */
  siegeRadiusM: 2.5,
  /** Only a shot this heavy (a gun's ball, a mortar's stone) breaks wall where it lands. */
  breakingShotMin: 10,
} as const;

/**
 * A gate: set into the side's own wall over this many cells, at this price. The side's own people and
 * soldiers pass through it; to the enemy it is wall, and takes this many blows to break.
 */
export const GATE = {
  /** Ten metres: a regiment's front (six files) goes through without crowding at the posts. */
  cells: 5,
  cost: { wood: 20, stone: 12 },
  hp: 400,
  /** The leaves swing open while one of the side's own men is this close. */
  openRadiusM: 12,
} as const;

/**
 * A siege on foot (sim/siege.ts): ladders and a ram that a regiment of foot makes on the spot and carries to an enemy
 * wall, and men posted along their own side's wall.
 */
export const SIEGE = {
  /** Wood taken from the town's stock, the seconds the regiment stands making it, and its pace with it, as a share. */
  gear: {
    ladders: { cost: { wood: 15 }, makeS: 12, paceFactor: 0.85 },
    ram: { cost: { wood: 40 }, makeS: 25, paceFactor: 0.6 },
  },
  /** With ladders they run the last stretch to the wall (m). */
  rushM: 45,
  /** Ladders go up on this many 2 m stretches side by side, as wide as a gate, so a column gets over; it takes this long. */
  ladderCells: 5,
  raiseS: 5,
  /** Pace over a laddered stretch, as a share of the walk (the 2 m take about 4 s), and how fast a man climbs (m/s). */
  climbFactor: 0.3,
  liftMs: 1.3,
  /** Height of the wall's top, and of the planks behind the merlons where men posted on the wall stand (m). */
  topM: 2.5,
  walkM: 1.75,
  /** A ladder stands this many seconds of one man's pushing (every foe within reach of its foot or top who is not fighting pushes). */
  ladderHoldS: 30,
  ladderPushM: 2.6,
  /** Ladders nobody of their side is near (m) for this long (s) are taken down. */
  ladderIdleM: 45,
  ladderIdleS: 60,
  /** A man on a ladder that is thrown down is hurt this much. */
  fallDamage: 20,
  /** The ram: a blow every so often (s), what it takes off each of three stretches of wall or off a gate, and off a building
   * or the keep; it needs this many men; its roof turns this share of the shots that would have hit. */
  ramEveryS: 2.5,
  ramWall: 26,
  ramGate: 45,
  ramBuilding: 30,
  ramMinMen: 5,
  ramCover: 0.4,
  /** Regiments that storm the same wall keep this far apart along it (m). */
  stormGapM: 12,
  /** The regiment halts this far from the wall's line: with the ram, with ladders, to hack at it by hand (m). */
  standM: { ram: 3.6, ladders: 2.6, hands: 1.7 },
  /** Men on the wall: reach added to their shooting (m), and the share of the shots that still hit them behind the merlons. */
  rangeBonusM: 10,
  coverHitFactor: 0.4,
  /** The computer: how near the wall (m) an army stops to make ladders and a ram, and how far to the side it looks for a gate for the ram. */
  campM: 70,
  gateSearchM: 45,
  /** The ram sets out first; the ladders, the shooters and the rest follow when it is this near the wall (m). */
  ramAheadM: 42,
  /** Its other foot waits this far from the wall while the ladders go up (m). */
  followM: 18,
} as const;

export type SiegeGear = keyof typeof SIEGE.gear;

/** A watchtower's garrison: archers or crossbowmen of one kind, shooting from the top. */
export const TOWER = {
  /** Men it holds at level 1, and one more a level. */
  maxGarrison: 4,
  garrisonPerLevel: 1,
  /** Reach added a level above the first (m). */
  rangePerLevelM: 4,
  /** Height they shoot from, and the reach it adds. */
  topM: 9,
  rangeBonusM: 12,
  /** A regiment sent to the tower goes in once its middle is this close to the door. */
  enterRadiusM: 14,
} as const;

export const FIELDS = {
  /** Strips of land a farm works at levels 1…3: four narrow strips at first, so the corn stands at four
   * stages (each sown a quarter of a season after the last), more as the farm grows. */
  stripsPerLevel: [4, 8, 12, 12, 12] as readonly number[],
  maxStrips: 12,
  /** A strip: this long across the back of the farm, this wide; the first lies this far behind the farm. */
  stripLengthM: 12,
  stripWidthM: 3,
  firstStripM: 10,
  stripGapM: 0.4,
  /** Breaking new ground, sowing, the wait for the corn, and the harvest of one strip, in seconds at level 1. */
  establishSeconds: 7,
  sowSeconds: 5,
  growSeconds: 60,
  harvestSeconds: 6,
  grainPerHarvest: 6,
} as const;

/** Vines: planted once, then they bear every season with no new sowing; slower than corn. */
export const VINES = {
  /** Breaking the ground and planting the vines of one strip, at level 1. */
  plantSeconds: 15,
  /** From planting, or from the last vintage, to ripe grapes (a strip is half the old width: half the work and yield). */
  growSeconds: 110,
  harvestSeconds: 7,
  grapesPerHarvest: 3,
} as const;

/** Wine is a luxury: carried to the houses, drunk there, and a house with wine pays more and grows faster. */
export const WINE = {
  /** Wine one resident drinks a minute while the house has any. */
  perResidentPerMinute: 0.05,
  /** Wine a house likes to keep in its cellar. */
  houseTarget: 3,
  /** Tax multiplier, and the share of the usual time a newcomer takes, in a house with wine. */
  taxFactor: 1.8,
  growFactor: 0.6,
} as const;

/** Trades whose worker goes out to the land and comes back with a load: seconds on the spot and what a trip brings. */
export const GATHER = {
  /** The woodcutter also splits each load at the chopping block in his yard (`splitSeconds`, at `blockX/Z` in the lodge's own space, door towards +Z). */
  woodcutter: { seconds: 8, amount: 8, reachM: 16, splitSeconds: 6, blockX: -1.0, blockZ: 1.8 },
  fisher: { seconds: 10, amount: 3, reachM: 9 },
  /** The hunter stalks in the woods round the spot his lodge looks out on, and brings back a carcass: meat and a hide. */
  hunter: { seconds: 22, meat: 2, hide: 1, roamM: 14 },
} as const;

/**
 * The woods: a woodcutter fells the nearest grown tree within `reachM` of his hut, and plants a sapling by
 * its stump before carrying the wood home, one for every tree. The sapling (this share of a tree's size
 * when set) grows into a tree that can be felled again in `growS`.
 */
export const FORESTRY = {
  reachM: 55,
  /** A woodcutter's hut may stand only where at least this many grown trees are in his reach. */
  minTrees: 20,
  plantSeconds: 4,
  saplingShare: 0.15,
  growS: 600,
  /** A woodcutter's claim on a tree lapses after this (he was called away). */
  claimS: 120,
  /** The forester tends the young trees within this of his hut: he plants by a bare stump, or works round a
   * sapling so it grows `tendBoostS` sooner. */
  foresterReachM: 50,
  tendSeconds: 6,
  tendBoostS: 150,
} as const;

export interface Recipe {
  inputs: Cost;
  outputs: Cost;
  /** Seconds per cycle at level 1, fed. */
  cycleSeconds: number;
}

export interface BuildingDef {
  cost: Cost;
  buildSeconds: number;
  hp: number;
  recipe: Recipe | null;
  /** May be built only once the keep stands at this level (the later ages' buildings). */
  keepLevel?: number;
  /** One to a town: the great building of an age. */
  unique?: boolean;
}

/**
 * Cycle speed and price by level 1…5 (tuned: level 3 pays back in about four minutes). Levels 1–3 are the
 * middle ages; 4 and 5 rebuild the building in the style of the next ages (ERAS), each only once the keep
 * has entered that age.
 */
export const LEVEL_SPEED: readonly number[] = [1, 1.6, 2.3, 2.9, 3.5];
export const LEVEL_COST: readonly number[] = [1, 1.5, 2.5, 3.5, 5];
export const MAX_LEVEL = 5;
/** The highest level of the middle ages: a building rises above it only to the level of its keep (level 4 needs keep 4). */
export const MEDIEVAL_MAX_LEVEL = 3;

/**
 * The ages of a game (keep levels 1–3 are the first, 4 the second, 5 the third). Each opens its own regiments
 * (barracks levels 4 and 5), its buildings' new look (levels 4 and 5) and its one great building.
 */
export const ERAS = [
  { keepLevel: 1, name: 'middleAges' },
  { keepLevel: 4, name: 'earlyModern' },
  { keepLevel: 5, name: 'industrial' },
] as const;
/**
 * A skirmish begun in a later age (the menu's "Age"): every keep starts at the age's level (ERAS) with its
 * walls whole, and this much more in store to build the age's town and arms from. The middle ages start as ever.
 */
export const START_AGE = {
  stock: [
    {},
    { gold: 1500, wood: 300, planks: 200, stone: 400, iron: 60, grain: 60, bread: 40, musket: 24, powder: 48 },
    { gold: 2200, wood: 400, planks: 300, stone: 600, iron: 120, grain: 80, bread: 60, musket: 36, powder: 72 },
  ] as readonly Partial<Record<ResourceId, number>>[],
} as const;
export const UPGRADE_SECONDS = 15;
/** Share of the price returned when a building is pulled down. */
export const DEMOLISH_REFUND = 0.5;

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  house: { cost: { gold: 40, wood: 10 }, buildSeconds: 10, hp: 250, recipe: { inputs: {}, outputs: { gold: 1 }, cycleSeconds: 2.5 } },
  // The woodcutter, the fisher and the farm have no cycle here: their workers go out to the land (GATHER, FIELDS).
  woodcutter: { cost: { gold: 30 }, buildSeconds: 8, hp: 250, recipe: null },
  // Logs to planks: higher levels of buildings take planks for half their timber (economy.buildingCost).
  sawmill: { cost: { gold: 60, wood: 30, stone: 10 }, buildSeconds: 12, hp: 300, recipe: { inputs: { wood: 2 }, outputs: { planks: 2 }, cycleSeconds: 6 } },
  // The forester and the hunter go out to the woods like the woodcutter (FORESTRY, GATHER).
  forester: { cost: { gold: 35, wood: 10 }, buildSeconds: 8, hp: 250, recipe: null },
  hunter: { cost: { gold: 40, wood: 10 }, buildSeconds: 8, hp: 250, recipe: null },
  fisher: { cost: { gold: 40, wood: 10 }, buildSeconds: 10, hp: 250, recipe: null },
  quarry: { cost: { gold: 40, wood: 10 }, buildSeconds: 10, hp: 300, recipe: { inputs: {}, outputs: { stone: 1 }, cycleSeconds: 6 } },
  farm: { cost: { gold: 40, wood: 10 }, buildSeconds: 10, hp: 250, recipe: null },
  // Grain is ground to flour at the mill before the baker can use it.
  windmill: { cost: { gold: 70, wood: 30 }, buildSeconds: 14, hp: 300, recipe: { inputs: { grain: 2 }, outputs: { flour: 2 }, cycleSeconds: 6 } },
  bakery: { cost: { gold: 50, wood: 15, stone: 5 }, buildSeconds: 12, hp: 300, recipe: { inputs: { flour: 1 }, outputs: { bread: 1 }, cycleSeconds: 5 } },
  pigFarm: { cost: { gold: 60, wood: 20 }, buildSeconds: 12, hp: 250, recipe: { inputs: { grain: 1 }, outputs: { meat: 2, hide: 1 }, cycleSeconds: 12 } },
  // Vines on strips behind the press-house, like a farm's fields: the vintner plants them once and then only picks.
  vineyard: { cost: { gold: 70, wood: 20 }, buildSeconds: 12, hp: 250, recipe: null },
  winery: { cost: { gold: 90, wood: 20, stone: 20 }, buildSeconds: 14, hp: 300, recipe: { inputs: { grapes: 3 }, outputs: { wine: 2 }, cycleSeconds: 12 } },
  butcher: { cost: { gold: 60, wood: 15, stone: 10 }, buildSeconds: 12, hp: 300, recipe: { inputs: { meat: 1 }, outputs: { sausage: 1 }, cycleSeconds: 5 } },
  tannery: { cost: { gold: 60, wood: 15, stone: 10 }, buildSeconds: 12, hp: 300, recipe: { inputs: { hide: 1 }, outputs: { leatherArmor: 1 }, cycleSeconds: 8 } },
  ironMine: { cost: { gold: 80, wood: 25 }, buildSeconds: 14, hp: 300, recipe: { inputs: {}, outputs: { ironOre: 1 }, cycleSeconds: 6 } },
  // Ore is smelted to iron in a bloomery, burning timber (as charcoal) to do it.
  smelter: { cost: { gold: 90, wood: 20, stone: 30 }, buildSeconds: 14, hp: 350, recipe: { inputs: { ironOre: 2, wood: 1 }, outputs: { iron: 2 }, cycleSeconds: 9 } },
  smithy: { cost: { gold: 80, wood: 20, stone: 20 }, buildSeconds: 14, hp: 350, recipe: { inputs: { iron: 1, wood: 1 }, outputs: { weapon: 1 }, cycleSeconds: 7 } },
  armourer: { cost: { gold: 120, wood: 20, stone: 40 }, buildSeconds: 16, hp: 350, recipe: { inputs: { iron: 2 }, outputs: { mailArmor: 1 }, cycleSeconds: 12 } },
  fletcher: { cost: { gold: 60, wood: 20 }, buildSeconds: 12, hp: 250, recipe: { inputs: { wood: 1 }, outputs: { bow: 1 }, cycleSeconds: 8 } },
  stable: { cost: { gold: 100, wood: 40, stone: 10 }, buildSeconds: 14, hp: 300, recipe: { inputs: { grain: 3 }, outputs: { horse: 1 }, cycleSeconds: 25 } },
  barracks: { cost: { gold: 100, wood: 30, stone: 30 }, buildSeconds: 16, hp: 450, recipe: null },
  // A stone tower for up to TOWER.maxGarrison archers or crossbowmen, who shoot further from its top.
  tower: { cost: { gold: 40, wood: 15, stone: 60 }, buildSeconds: 18, hp: 900, recipe: null },
  // Casts guns (level 1 cannon, level 2 mortar) from iron, timber and stone; nobody works here between orders.
  foundry: { cost: { gold: 150, wood: 40, stone: 60 }, buildSeconds: 20, hp: 500, recipe: null },
  // The second age: a gunsmith bores and stocks muskets; a powder mill grinds charcoal (timber) and saltpetre
  // (scraped from stone cellars and dung heaps) into powder.
  gunsmith: { keepLevel: 4, cost: { gold: 160, planks: 30, stone: 40 }, buildSeconds: 24, hp: 400, recipe: { inputs: { iron: 1, wood: 1 }, outputs: { musket: 1 }, cycleSeconds: 10 } },
  powderMill: { keepLevel: 4, cost: { gold: 140, planks: 30, stone: 30 }, buildSeconds: 22, hp: 300, recipe: { inputs: { wood: 2, stone: 1 }, outputs: { powder: 2 }, cycleSeconds: 9 } },
  // The great building of each age, one to a town (GREAT): a cathedral (from keep level 3), a town hall
  // (the second age), a manufactory (the third).
  cathedral: { keepLevel: 3, unique: true, cost: { gold: 900, planks: 120, stone: 500 }, buildSeconds: 240, hp: 2400, recipe: null },
  townHall: { keepLevel: 4, unique: true, cost: { gold: 1500, planks: 200, stone: 500, iron: 40 }, buildSeconds: 240, hp: 2600, recipe: null },
  manufactory: { keepLevel: 5, unique: true, cost: { gold: 2400, planks: 300, stone: 600, iron: 160 }, buildSeconds: 300, hp: 2800, recipe: null },
  // Grain to ale for the tavern.
  brewery: { cost: { gold: 60, wood: 25, stone: 10 }, buildSeconds: 12, hp: 300, recipe: { inputs: { grain: 2 }, outputs: { ale: 2 }, cycleSeconds: 8 } },
  // The innkeeper sells the ale: gold besides the tax.
  tavern: { cost: { gold: 80, wood: 30, stone: 10 }, buildSeconds: 12, hp: 300, recipe: { inputs: { ale: 1 }, outputs: { gold: 2 }, cycleSeconds: 5 } },
  // Raises the heart of every regiment of the side while one stands (CHAPEL).
  chapel: { cost: { gold: 120, wood: 20, stone: 50 }, buildSeconds: 18, hp: 450, recipe: null },
  // Houses round a well take in newcomers sooner (WELL), and its water puts out their fires (FIRE).
  well: { cost: { gold: 25, stone: 15 }, buildSeconds: 6, hp: 200, recipe: null },
  // Sells what the town has too much of and buys what it lacks, at a poor rate (MARKET).
  market: { cost: { gold: 80, wood: 40, stone: 20 }, buildSeconds: 14, hp: 400, recipe: null },
  // A second store of the town's goods: carriers bring to and fetch from whichever store is nearest.
  storehouse: { cost: { gold: 60, wood: 40, stone: 10 }, buildSeconds: 14, hp: 400, recipe: null },
};

/** Experience: kills per man (of the regiment as raised) that make it seasoned, then veterans; what each rank gives. */
export const VETERANS = {
  ranksAt: [0.6, 1.5],
  attackPerRank: 1,
  defencePerRank: 1,
  moralePerRank: 8,
  /** Shooters of each rank hit this much more often. */
  missileHitPerRank: 0.12,
};

/** The captain: the last man of the formation. His fall shakes the regiment; without him it fights and steadies worse. */
export const CAPTAIN = {
  fallShock: 12,
  attackWithout: 1,
  moraleWithout: 10,
  recoverFactorWithout: 0.5,
};

/**
 * The army's general: he rides with one regiment of his side (the player may choose which; else the strongest is
 * given him once the side has `minRegiments`). Regiments within `auraM` of his regiment fight with `morale` more heart;
 * when his regiment breaks or is cut down, every regiment of the side loses `fallShock` at once, and a new general
 * comes after `newAfterS`.
 */
export const GENERAL = { auraM: 45, morale: 6, fallShock: 10, newAfterS: 120, minRegiments: 3 } as const;

/** Filling a thinned regiment by its barracks (militia by the keep): gold and arms for each new man, his walk and his training. */
export const REINFORCE = {
  radiusM: 40,
  /** The regiment must not have fought for this long. */
  quietS: 5,
  /** Training time for a whole regiment's worth; less for fewer. */
  minSeconds: 4,
};

/** Soldiers' pay, taken from the keep's gold once a second. Owed for longer than a minute (and at least minArrears), they lose heart. */
export const PAY = {
  goldPerManPerMinute: 0.2,
  minArrears: 3,
  unpaidMoralePenalty: 15,
};

/**
 * Re-arming a regiment that stands by its barracks (or, for what the keep can make, by the keep): it keeps
 * its men, their fatigue and their record, and is paid for only in what it lacks — the target's equipment
 * less what it already carries, for every man alive, and the difference in gold if the target costs more.
 */
export const REARM = {
  /** How near a finished barracks (or the keep) the regiment must stand. */
  radiusM: 40,
  seconds: 20,
  /**
   * What each kind may become. Mounted stay mounted; engines are not re-armed. Across the ages a regiment keeps
   * its men and its record: the foot of the middle ages take up the musket (with barracks of the second age) and
   * the line infantry's or rifleman's arms (the third), from the militia's levy to the line; the horse go on to
   * cuirassiers, dragoons and hussars. The barracks' level (UNITS[to].barracksLevel) says when.
   */
  paths: {
    militia: ['pikemen', 'archers', 'swordsmen', 'landsknechts', 'crossbowmen', 'musketeers', 'lineInfantry', 'riflemen'],
    pikemen: ['landsknechts', 'swordsmen', 'musketeers', 'lineInfantry'],
    archers: ['crossbowmen', 'musketeers', 'riflemen'],
    swordsmen: ['landsknechts', 'musketeers', 'lineInfantry'],
    landsknechts: ['swordsmen', 'musketeers', 'lineInfantry'],
    crossbowmen: ['musketeers', 'riflemen'],
    lightCavalry: ['heavyCavalry', 'dragoons', 'hussars'],
    heavyCavalry: ['cuirassiers', 'hussars'],
    cannon: [],
    mortar: [],
    musketeers: ['lineInfantry', 'riflemen'],
    cuirassiers: ['hussars'],
    dragoons: ['hussars'],
    lineInfantry: ['riflemen'],
    riflemen: ['lineInfantry'],
    hussars: [],
    falconets: [],
    culverins: [],
    horseGuns: [],
    fieldGuns: [],
  } as Record<UnitKind, readonly UnitKind[]>,
} as const;

export const FOOD = {
  /** One soldier eats this many rations a minute (tuned: 100 men need about two bakeries). */
  soldierRationsPerMinute: 0.25,
  breadRations: 1,
  fishRations: 1,
  /** Sausage feeds two: the reason to run pigs through the butcher. */
  sausageRations: 2,
  /** A starving town works at this speed, pays no tax and its soldiers lose this much top morale. */
  starvingSpeedFactor: 0.5,
  starvingMoralePenalty: 25,
} as const;

export interface UnitDef {
  /** Men in a regiment; for siege engines, the number of engines (each with its crew). */
  men: number;
  /** Townspeople each man (or engine) takes from the town: 1, or an engine's crew. */
  crew: number;
  /** Men abreast in the default formation. */
  files: number;
  fileSpacingM: number;
  rankSpacingM: number;
  cavalry: boolean;
  /** A siege engine: it shoots and can be wrecked, but its crew does not fight hand to hand. */
  engine: boolean;
  /** Barracks level that trains it. */
  barracksLevel: number;
  /** Where it is raised: the barracks, or the foundry (guns); `barracksLevel` is then the foundry's level. */
  trainedAt: 'barracks' | 'foundry';
  goldCost: number;
  /** Equipment taken from the stock, per man (per engine). */
  equipment: Cost;
  recruitSeconds: number;
  hp: number;
  attack: number;
  defence: number;
  /** Share of a blow the armour takes, 0…1. */
  armour: number;
  damage: number;
  reachM: number;
  attackIntervalS: number;
  /** Added to attack against mounted men (pikes). */
  bonusVsCavalry: number;
  /** Added to attack for the first seconds of a charge, and the morale shock to whoever receives it. */
  chargeBonus: number;
  chargeShock: number;
  /** Chance that a shield (or an engine's timbers) stops a missile that would otherwise hit. */
  missileBlock: number;
  /** 0 for melee units. */
  missileRangeM: number;
  /** Nothing closer than this can be shot at (engines cannot depress that far). */
  missileMinRangeM: number;
  missileDamage: number;
  /** Share of the target's armour the missile ignores. */
  missilePierce: number;
  missileSpeedMs: number;
  /** Lobbed on the steep trajectory instead of the flat one. */
  missileHighArc: boolean;
  /** Everyone within this distance of where it lands is hurt; 0 = one man at most. */
  missileSplashM: number;
  /** A gun's ball goes on along the ground this far after it lands, striking whoever stands in its way. */
  missileRollM?: number;
  /** A shield on the arm: defence points added against blows from the front (missileBlock is its use against shot). */
  shieldDefence?: number;
  /** A firearm: a ball, a report and a puff of smoke (and powder from the stock) instead of an arrow. */
  firearm?: boolean;
  /**
   * How the man is armed and armoured, for the recruiting list and the books: 'militia' (townsmen, no armour),
   * 'leather' (leather armour: pikes, bows, crossbows, light horse), 'heavy' (plate or mail: swordsmen,
   * landsknechts, knights), 'engine' (guns). Absent = 'engine'.
   */
  armourClass?: 'militia' | 'leather' | 'heavy' | 'uniform' | 'engine';
  /** Aim error against the usual (MISSILE.spreadAtRangeM): a mortar's stone is deadly where it falls, but falls wide. */
  missileSpreadFactor?: number;
  /** Damage one missile does to a building. */
  missileSiegeDamage: number;
  reloadS: number;
  morale: number;
  walkSpeedMs: number;
  runSpeedMs: number;
  turnRateRadS: number;
  /**
   * A gun travels limbered (hitched behind its team) and fires unlimbered: the seconds its crew takes to unhitch
   * it on stopping, and as long again to hitch it before it can move off. Absent = no limber (everything not a gun).
   */
  limberS?: number;
  /** Unlimbered, a gun fires only at what lies within ±GUNS.arcRad of its facing; its crew heaves it round this fast (rad/s). */
  aimTurnRadS?: number;
  /** Horses drawing the gun and its limber on the march (0 = dragged by the crew or by oxen off the board). */
  teamHorses?: number;
  bodyRadiusM: number;
  /** Gold paid to the enemy for each man of this unit they bring down. */
  bounty: number;
  /** A home guard: takes orders only within ARMY.homeGuardRadiusM of its own keep; re-arm it to take it further. */
  defenceOnly: boolean;
}

// Speeds: a marching man 1.4 m/s, a running armed man about 3 m/s, a horse at
// the trot 3.5–4 and at the gallop 8–11 m/s (common gait figures); an engine
// is dragged at a crawl. Missile speeds: a war arrow 45–55 m/s, a crossbow
// bolt about 60, a torsion engine's bolt 70 (published reconstructions).
// Everything else in this table is game balance, tuned in tests/.
const NO_MISSILE = { missileRangeM: 0, missileMinRangeM: 0, missileDamage: 0, missilePierce: 0, missileSpeedMs: 0, missileHighArc: false, missileSplashM: 0, missileSiegeDamage: 0, reloadS: 0 };
const FOOT = { ...NO_MISSILE, trainedAt: 'barracks' as const, defenceOnly: false, crew: 1, men: 12, files: 6, fileSpacingM: 1.15, rankSpacingM: 1.4, cavalry: false, engine: false, walkSpeedMs: 1.4, turnRateRadS: 1.2, bodyRadiusM: 0.36, recruitSeconds: 10, reachM: 1.6, attackIntervalS: 1.5, bonusVsCavalry: 0, missileBlock: 0 };
const HORSE = { ...NO_MISSILE, trainedAt: 'barracks' as const, defenceOnly: false, crew: 1, men: 8, files: 4, fileSpacingM: 1.9, rankSpacingM: 3.2, cavalry: true, engine: false, walkSpeedMs: 3.6, turnRateRadS: 0.9, bodyRadiusM: 0.75, recruitSeconds: 14, attackIntervalS: 1.5, bonusVsCavalry: 0, missileBlock: 0 };
const ENGINE = { trainedAt: 'foundry' as const, defenceOnly: false, cavalry: false, engine: true, attack: 0, defence: 0, armour: 0, damage: 0, reachM: 0, attackIntervalS: 1, bonusVsCavalry: 0, chargeBonus: 0, chargeShock: 0, turnRateRadS: 0.5, recruitSeconds: 20 };

export const UNITS: Record<UnitKind, UnitDef> = {
  // Townsmen with a shield and a spear: cheap, steady enough behind the shield, quick to run.
  // A spear and a wooden shield made at the keep (one timber a man), no armour: raised before there is a barracks.
  militia: { ...FOOT, armourClass: 'militia', defenceOnly: true, barracksLevel: 0, goldCost: 30, equipment: { wood: 1 }, hp: 24, attack: 4, defence: 5, armour: 0, damage: 4, chargeBonus: 1, chargeShock: 1, missileBlock: 0.2, shieldDefence: 1, morale: 45, runSpeedMs: 3.1, bounty: 1 },
  // In leather: a hedge of pikes with a small shield on the arm, the answer to horsemen, open to arrows.
  pikemen: { ...FOOT, armourClass: 'leather', barracksLevel: 1, goldCost: 50, equipment: { weapon: 1, leatherArmor: 1 }, hp: 30, attack: 6, defence: 7, shieldDefence: 1.5, armour: 0.2, damage: 5, reachM: 3.0, bonusVsCavalry: 8, chargeBonus: 1, chargeShock: 2, morale: 60, runSpeedMs: 2.9, missileBlock: 0.35, bounty: 2 },
  archers: { ...FOOT, armourClass: 'leather', barracksLevel: 1, goldCost: 50, equipment: { bow: 1, leatherArmor: 1 }, hp: 24, attack: 3, defence: 3, armour: 0.2, damage: 3, reachM: 1.4, attackIntervalS: 1.6, chargeBonus: 0, chargeShock: 0, missileRangeM: 80, missileDamage: 20, missileSpeedMs: 45, missileSiegeDamage: 1.5, reloadS: 6, morale: 50, runSpeedMs: 3.1, bounty: 2 },
  // Heavy: sword, shield and full armour: the line that wins a straight fight on foot and stands under shot.
  swordsmen: { ...FOOT, armourClass: 'heavy', barracksLevel: 2, goldCost: 90, equipment: { weapon: 1, mailArmor: 1 }, hp: 36, attack: 9, defence: 9, armour: 0.45, damage: 7, attackIntervalS: 1.4, chargeBonus: 2, chargeShock: 3, missileBlock: 0.4, shieldDefence: 1.5, morale: 75, runSpeedMs: 2.6, bounty: 3 },
  // Heavy: landsknechts, heavy pikemen in the Swiss manner (they were halberdiers until 2026-11-30): a long pike in
  // both hands, half-armour and a large shield on the left forearm. They outreach every other foot, stop horses dead
  // and stand under arrows (a shield wall too); slower to turn a blow into a kill than swordsmen.
  landsknechts: { ...FOOT, armourClass: 'heavy', barracksLevel: 2, goldCost: 100, equipment: { weapon: 1, mailArmor: 1 }, hp: 34, attack: 9, defence: 7, armour: 0.4, damage: 8, reachM: 3.6, bonusVsCavalry: 8, chargeBonus: 2, chargeShock: 3, missileBlock: 0.45, shieldDefence: 2, morale: 72, runSpeedMs: 2.6, bounty: 3 },
  // Slow to span, flat-shooting, and a bolt goes through mail.
  crossbowmen: { ...FOOT, armourClass: 'leather', barracksLevel: 2, goldCost: 80, equipment: { bow: 1, leatherArmor: 1, wood: 1 }, hp: 26, attack: 4, defence: 5, armour: 0.2, damage: 4, reachM: 1.4, chargeBonus: 0, chargeShock: 0, missileBlock: 0.3, missileRangeM: 70, missileDamage: 30, missilePierce: 0.6, missileSpeedMs: 60, missileSiegeDamage: 2, reloadS: 10, morale: 55, runSpeedMs: 2.9, bounty: 3 },
  // In leather: spear, sword and shield on a fast horse.
  lightCavalry: { ...HORSE, armourClass: 'leather', barracksLevel: 2, goldCost: 100, equipment: { horse: 1, weapon: 1, leatherArmor: 1 }, hp: 40, attack: 7, defence: 5, armour: 0.2, damage: 6, reachM: 1.9, chargeBonus: 8, chargeShock: 9, missileBlock: 0.2, shieldDefence: 1, morale: 65, runSpeedMs: 8.5, bounty: 4 },
  // Heavy: knights in armour, a lance for the charge that breaks a line, then sword and shield.
  heavyCavalry: { ...HORSE, armourClass: 'heavy', barracksLevel: 3, goldCost: 160, equipment: { horse: 1, weapon: 1, mailArmor: 1 }, hp: 52, attack: 10, defence: 9, armour: 0.45, damage: 8, reachM: 2.1, chargeBonus: 13, chargeShock: 15, morale: 85, runSpeedMs: 7.5, missileBlock: 0.35, shieldDefence: 1.5, bounty: 6 },
  // Two field guns cast at the foundry: a ball on a flat line to 120 m that goes through any armour and
  // knocks holes in walls; helpless once reached.
  cannon: { ...ENGINE, limberS: 12, aimTurnRadS: 0.12, teamHorses: 0, crew: 3, men: 2, files: 2, fileSpacingM: 5, rankSpacingM: 5, barracksLevel: 1, goldCost: 140, equipment: { iron: 6, wood: 6 }, hp: 80, missileBlock: 0.7, missileRangeM: 120, missileMinRangeM: 10, missileDamage: 55, missilePierce: 0.9, missileSpeedMs: 110, missileHighArc: false, missileSplashM: 0, missileRollM: 12, missileSiegeDamage: 30, reloadS: 10, morale: 55, walkSpeedMs: 0.9, runSpeedMs: 0.9, bodyRadiusM: 1.4, bounty: 8 },
  // One mortar (the foundry's second level): it lobs a heavy ball high over walls; it scatters a formation
  // and brings down walls, towers and the keep. Cannot shoot closer than 40 m.
  // ---- The second age (keep 4, barracks 4): muskets beside the last pikes, armoured horse with pistols. ----
  // In leather and a felt hat: a musket that kills through any armour to 75 m but loads slowly and throws
  // wide; in melee they club with the butt.
  musketeers: { ...FOOT, armourClass: 'leather', firearm: true, barracksLevel: 4, goldCost: 110, equipment: { musket: 1, powder: 1, leatherArmor: 1 }, hp: 28, attack: 5, defence: 5, armour: 0.2, damage: 4, reachM: 1.4, chargeBonus: 0, chargeShock: 0, missileRangeM: 80, missileDamage: 38, missilePierce: 0.75, missileSpeedMs: 150, missileSiegeDamage: 2, missileSpreadFactor: 1.3, reloadS: 12, morale: 60, runSpeedMs: 3.0, bounty: 3 },
  // Heavy: cuirassiers, the knights' heirs in breastplate and helmet; sword and pistols, the charge still.
  cuirassiers: { ...HORSE, armourClass: 'heavy', barracksLevel: 4, goldCost: 190, equipment: { horse: 1, weapon: 1, mailArmor: 1, powder: 1 }, hp: 54, attack: 10, defence: 9, armour: 0.45, damage: 8, reachM: 2.0, chargeBonus: 12, chargeShock: 14, missileBlock: 0.25, morale: 85, runSpeedMs: 7.6, bounty: 6 },
  // In leather: dragoons, musketeers on horseback: they ride to a place and shoot from the saddle.
  dragoons: { ...HORSE, files: 5, men: 10, armourClass: 'leather', firearm: true, barracksLevel: 4, goldCost: 130, equipment: { horse: 1, musket: 1, powder: 1, leatherArmor: 1 }, hp: 44, attack: 7, defence: 6, armour: 0.2, damage: 5, reachM: 1.9, chargeBonus: 7, chargeShock: 6, missileRangeM: 75, missileDamage: 36, missilePierce: 0.7, missileSpeedMs: 150, missileSiegeDamage: 1, missileSpreadFactor: 1.4, reloadS: 11, morale: 70, runSpeedMs: 8.0, bounty: 5 },
  // ---- The third age (keep 5, barracks 5): uniform and no armour; flintlocks and rifles. ----
  // Line infantry: a flintlock with a bayonet, loaded in 14 s, fired by the rank; the bayonet holds horse off.
  lineInfantry: { ...FOOT, armourClass: 'uniform', firearm: true, barracksLevel: 5, goldCost: 120, equipment: { musket: 1, powder: 1 }, hp: 32, attack: 8, defence: 7, armour: 0.05, damage: 6, reachM: 1.9, bonusVsCavalry: 6, chargeBonus: 2, chargeShock: 3, missileRangeM: 90, missileDamage: 36, missilePierce: 0.85, missileSpeedMs: 170, missileSiegeDamage: 2, missileSpreadFactor: 1.2, reloadS: 10, morale: 72, runSpeedMs: 3.0, bounty: 3 },
  // Riflemen: a rifled barrel, slow to load but true to 130 m; few, in green, for picking off.
  riflemen: { ...FOOT, armourClass: 'uniform', firearm: true, barracksLevel: 5, goldCost: 150, equipment: { musket: 1, powder: 1, iron: 1 }, hp: 26, attack: 3, defence: 3, armour: 0.05, damage: 4, reachM: 1.4, chargeBonus: 0, chargeShock: 0, missileRangeM: 130, missileDamage: 36, missilePierce: 0.85, missileSpeedMs: 200, missileSiegeDamage: 1, missileSpreadFactor: 0.6, reloadS: 20, morale: 50, runSpeedMs: 3.2, bounty: 3 },
  // Hussars: the fastest horse of all, sabre in hand, for raids and pursuit.
  hussars: { ...HORSE, armourClass: 'uniform', barracksLevel: 5, goldCost: 150, equipment: { horse: 1, weapon: 1 }, hp: 46, attack: 10, defence: 7, armour: 0.1, damage: 7, reachM: 1.9, chargeBonus: 12, chargeShock: 12, morale: 90, runSpeedMs: 9.2, bounty: 4 },
  mortar: { ...ENGINE, limberS: 20, aimTurnRadS: 0.08, teamHorses: 0, crew: 5, men: 1, files: 1, fileSpacingM: 8, rankSpacingM: 8, barracksLevel: 2, goldCost: 200, equipment: { iron: 10, stone: 8 }, hp: 120, missileBlock: 0.8, missileRangeM: 150, missileMinRangeM: 40, missileDamage: 30, missilePierce: 0.5, missileSpeedMs: 50, missileHighArc: true, missileSplashM: 3.5, missileSpreadFactor: 3, missileSiegeDamage: 110, reloadS: 15, morale: 60, walkSpeedMs: 0.6, runSpeedMs: 0.6, bodyRadiusM: 2.0, bounty: 15 },
  // The second age's guns (foundry 4). Falconets: small guns a horse can pull at a trot, cheap, a light ball
  // to 110 m. Culverins: long heavy guns on a siege carriage, the age's reach (170 m), dear and slow.
  falconets: { ...ENGINE, limberS: 6, aimTurnRadS: 0.3, teamHorses: 2, crew: 2, men: 2, files: 2, fileSpacingM: 4, rankSpacingM: 4, barracksLevel: 4, goldCost: 110, equipment: { iron: 4, wood: 3, powder: 3 }, hp: 60, missileBlock: 0.6, missileRangeM: 110, missileMinRangeM: 8, missileDamage: 45, missilePierce: 0.85, missileSpeedMs: 120, missileHighArc: false, missileSplashM: 0, missileRollM: 10, missileSiegeDamage: 14, reloadS: 7, morale: 60, walkSpeedMs: 1.8, runSpeedMs: 1.8, bodyRadiusM: 1.1, bounty: 6 },
  culverins: { ...ENGINE, limberS: 15, aimTurnRadS: 0.1, teamHorses: 4, crew: 3, men: 2, files: 2, fileSpacingM: 5, rankSpacingM: 5, barracksLevel: 4, goldCost: 220, equipment: { iron: 8, wood: 5, powder: 6 }, hp: 90, missileBlock: 0.7, missileRangeM: 170, missileMinRangeM: 12, missileDamage: 60, missilePierce: 0.9, missileSpeedMs: 140, missileHighArc: false, missileSplashM: 0, missileRollM: 16, missileSiegeDamage: 40, reloadS: 11, morale: 60, walkSpeedMs: 0.9, runSpeedMs: 0.9, bodyRadiusM: 1.5, bounty: 11 },
  // The third age's guns (foundry 5). Horse guns: light guns galloping with the cavalry, cheap, to 140 m.
  // Field guns: the heavy battery, the farthest reach of all (210 m), a ball that rolls on through a column.
  horseGuns: { ...ENGINE, limberS: 5, aimTurnRadS: 0.3, teamHorses: 4, crew: 3, men: 2, files: 2, fileSpacingM: 4.5, rankSpacingM: 4.5, barracksLevel: 5, goldCost: 150, equipment: { iron: 5, wood: 3, powder: 4 }, hp: 70, missileBlock: 0.65, missileRangeM: 140, missileMinRangeM: 8, missileDamage: 52, missilePierce: 0.9, missileSpeedMs: 150, missileHighArc: false, missileSplashM: 0, missileRollM: 14, missileSiegeDamage: 18, reloadS: 6, morale: 65, walkSpeedMs: 2.8, runSpeedMs: 2.8, bodyRadiusM: 1.2, bounty: 8 },
  fieldGuns: { ...ENGINE, limberS: 10, aimTurnRadS: 0.18, teamHorses: 4, crew: 4, men: 2, files: 2, fileSpacingM: 5, rankSpacingM: 5, barracksLevel: 5, goldCost: 260, equipment: { iron: 10, wood: 5, powder: 8 }, hp: 100, missileBlock: 0.7, missileRangeM: 210, missileMinRangeM: 12, missileDamage: 65, missilePierce: 0.95, missileSpeedMs: 170, missileHighArc: false, missileSplashM: 0, missileRollM: 20, missileSiegeDamage: 45, reloadS: 8, morale: 65, walkSpeedMs: 1.4, runSpeedMs: 1.4, bodyRadiusM: 1.5, bounty: 12 },
};

/** Guns in the field: they fire only at what lies within this of the way they face (±15°). */
export const GUNS = {
  arcRad: (15 * Math.PI) / 180,
  /**
   * A heavy shot (a gun's ball, a mortar's stone: siege damage of WALLS.breakingShotMin and more) does this many
   * times its siege damage to a keep: the age of the gun is the end of the castle, and a war between equals ends.
   */
  keepFactor: 3,
};

export const ARMY = {
  /** 100 a side: 200 soldiers on the field at most (the brief's ceiling); the campaign allows CAMPAIGN.maxSoldiersPerSide. */
  maxSoldiersPerSide: 100,
  maxRecruitQueue: 3,
  /** Soldiers may move this much faster than their regiment to regain their place. */
  catchUpFactor: 1.3,
  footAccelMs2: 6,
  horseAccelMs2: 5,
  /** The regiment waits (at this share of its speed) when its men lag this far behind their places on average. */
  cohesionLagM: 2.5,
  cohesionSlowFactor: 0.35,
  /**
   * Men this far behind their places on average for this long, and not fighting (shut out by a wall the
   * formation went round, lost at a ford): the formation goes back to them and finds its way again.
   */
  regroupLagM: 30,
  regroupAfterS: 5,
  /** …or this far behind with a wall or water between their middle and the formation. */
  regroupWalledLagM: 8,
  /** A soldier takes on an enemy this close; with an attack order, a little further. */
  engageRadiusM: 5,
  engageRadiusAttackingM: 7,
  /** Shooting archers and men on a move order only fight whoever is this close. */
  selfDefenceRadiusM: 2.5,
  /** …but never strays further than this from his place in the formation. */
  leashM: 8,
  targetSearchIntervalS: 0.2,
  /** Round walls: files while marching in column, how near a way point counts as reached, how far the goal may move before the way is found again, and how often it is looked at (on failure, retried after `routeRetryS`). */
  columnFiles: 3,
  /** Orders a regiment may have waiting (Shift). */
  maxQueuedOrders: 12,
  routeReachM: 3,
  routeGoalSlackM: 6,
  routeCheckS: 1,
  routeRetryS: 6,
  /** Regiments run for the last stretch of an attack. */
  runWithinM: 55,
  /** A regiment in melee turns towards its enemy this slowly: a second attacker keeps a flank for a while. */
  engagedTurnRateRadS: 0.35,
  forestFootSpeedFactor: 0.85,
  forestHorseSpeedFactor: 0.6,
  /** A home guard (militia) goes no further than this from its own keep: the town, its fields and villages. */
  homeGuardRadiusM: 115,
  /** Fallen soldiers sink into the ground and are removed after this long. */
  bodySeconds: 6,
} as const;

export const COMBAT = {
  baseHitChance: 0.22,
  hitChancePerPoint: 0.025,
  minHitChance: 0.1,
  maxHitChance: 0.9,
  /** Added to the chance to hit a man from the side / from behind / while he runs away. */
  flankHitBonus: 0.15,
  rearHitBonus: 0.3,
  routingHitBonus: 0.2,
  /** A man running away defends himself this poorly. */
  routingDefenceFactor: 0.5,
  /** cos of the angle from the target's facing: above = front, below rear = rear, between = flank. */
  frontCos: 0.3,
  rearCos: -0.5,
  chargeSeconds: 4,
  /** A regiment that was at charging speed this recently still charges when its first blow lands. */
  chargeMemoryS: 1.5,
  chargeDamageFactor: 1.5,
  /** A regiment must be moving at this share of its run speed for contact to count as a charge. */
  chargeMinSpeedShare: 0.7,
  /** Spears set against a frontal charge take this share of its bonus and shock. */
  bracedChargeFactor: 0.25,
  damageSpread: 0.2,
  /** Damage to walls per blow, as a share of the unit's damage. */
  siegeDamageFactor: 0.5,
} as const;

export const FATIGUE = {
  /** Seconds of running, or of fighting, that take a fresh regiment to exhaustion (tuned). */
  footRunSecondsToExhaust: 70,
  horseRunSecondsToExhaust: 110,
  meleeSecondsToExhaust: 150,
  /** Seconds to recover fully while marching / while standing. */
  walkSecondsToRecover: 180,
  restSecondsToRecover: 50,
  /** An exhausted regiment loses this much attack and defence, and this share of its run speed. */
  skillPenalty: 3,
  runSpeedLoss: 0.3,
} as const;

export const MORALE = {
  /** Lost per man killed, for a regiment of 12 (scaled for other sizes). */
  casualtyShock: 8.5,
  flankHitShock: 0.5,
  rearHitShock: 1,
  arrowHitShock: 0.6,
  /** A rank's volley of musketry crashing into a regiment shakes it, hit or miss: this much heart per ball fired at it. */
  volleyShockPerBall: 0.5,
  /** To every regiment a mortar's ball lands among. */
  stoneShock: 6,
  killBoost: 0.5,
  recoverPerSecond: 1.5,
  /** While running away with no enemy near. */
  routRecoverPerSecond: 4,
  rallyAt: 30,
  /** A friendly regiment breaking within this distance costs morale; an enemy one lifts it. */
  contagionRadiusM: 35,
  friendRoutShock: 6,
  enemyRoutBoost: 5,
  /** Below this share of its first strength a routing regiment never rallies. */
  shatteredShare: 0.25,
  safeFromEnemyM: 22,
} as const;

export const MISSILE = {
  /** The keep's garrison shoots war arrows: about 45–55 m/s off the bow (published longbow tests). */
  arrowSpeedMs: 45,
  gravityMs2: 9.81,
  /** Aim error (standard deviation) at full range, shrinking linearly to a third up close. */
  spreadAtRangeM: 2.2,
  /** An arrow hits a man standing within this distance of where it lands. */
  hitRadiusM: 0.9,
  /** Of the shots that come down by a man, the share that strikes him (before his shield and armour): 25 to 50
   * dead for 250 crossbow bolts at an advancing regiment (tests/combat.test.ts). */
  hitChance: 0.75,
  /** Seconds between one rank's volley and the next (foot with firearms fire by ranks; each man still reloads in full). */
  volleyGapS: 4,
  /** A gun's ball rolling through the ranks strikes this share of the men in its path. */
  ballStrikeChance: 0.75,
  /** Men one ball can strike on its way through the ranks. */
  ballMaxStruck: 4,
  forestHitFactor: 0.5,
  /** Height the arrow leaves from and arrives at (a man's chest). */
  chestHeightM: 1.3,
  poolSize: 256,
} as const;

export interface AiTuning {
  /** Multiplies the computer's production speed. */
  productionFactor: number;
  /** Men the first attack wave needs, and how many more each later wave asks for. */
  firstWaveMen: number;
  waveGrowthMen: number;
  /** A wave leaves this long after the previous one even if it is below strength (if it has two regiments). */
  waveTimeoutS: number;
}

/**
 * Formations and stances (regiment.ts). Open order stands the men `looseSpacingFactor` apart: arrows hit
 * `looseHitFactor` as often, but in melee its men defend `looseDefence` points worse. A wedge of horse
 * charges with `wedgeCharge` times the bonus and shock, and defends `wedgeDefence` points worse. A
 * shield wall turns `shieldBlockFactor` times the arrows (to at most `shieldBlockMax`), marches at
 * `shieldSpeedFactor` and strikes `shieldAttack` points worse. A pike wall stands: a charge into its front
 * gets nothing, the horse that charge it are struck `pikeWallVsHorse` times as hard, and it defends
 * `pikeWallDefence` points better.
 */
export const FORMATION = {
  looseSpacingFactor: 1.9,
  looseHitFactor: 0.5,
  looseDefence: 2,
  wedgeCharge: 1.6,
  wedgeDefence: 1.5,
  shieldBlockFactor: 2,
  shieldBlockMax: 0.85,
  shieldSpeedFactor: 0.55,
  shieldAttack: 3,
  pikeWallVsHorse: 2,
  pikeWallDefence: 3,
  /** Ranks a player may set a foot regiment to. */
  rankChoices: [2, 3, 4, 6],
} as const;

/**
 * High ground: shooters reach up to `rangeBonus` further over ground this much lower (in full at
 * `fullRiseM`); a charge down a slope of more than `slopeM` strikes `downhillCharge` times as hard; a
 * man striking up such a slope does it `uphillAttack` points worse.
 */
export const ELEVATION = {
  rangeBonus: 0.15,
  fullRiseM: 8,
  slopeM: 1.5,
  downhillCharge: 1.25,
  uphillAttack: 1,
} as const;

/**
 * The computer's character, on top of its difficulty. `waveMen` and `waveWait` scale the size of its
 * attack waves and how long it waits for them; a raider also sends a regiment every `raidEveryS` to burn
 * buildings out beyond the enemy's town.
 */
export const AI_CHARACTERS = {
  balanced: { waveMen: 1, waveWait: 1, raidEveryS: 0 },
  builder: { waveMen: 1.5, waveWait: 1.35, raidEveryS: 0 },
  raider: { waveMen: 0.75, waveWait: 0.85, raidEveryS: 150 },
} as const;
export type AiCharacter = keyof typeof AI_CHARACTERS;

/**
 * The defence: the player's town alone, waves marching from the enemy's keep every `waveEveryS` from
 * `firstWaveS`, each bigger than the last; standing at `lengthS` wins.
 */
/** The campaign (blueprint/CAMPAIGN.md, sim/campaign.ts). */
export const CAMPAIGN = {
  /** Soldiers a side may field, and men a regiment may be filled up to at its barracks (recruited at its kind's strength). */
  maxSoldiersPerSide: 200,
  regimentMaxMen: 20,
  /** Regiments carried from one mission to the next, the strongest first. */
  carryRegiments: 8,
  /** Of the gold left at a mission's end, this share goes on, at most this much. */
  carryGoldShare: 0.5,
  carryGoldMax: 800,
  /** Two regiments of a kind merge when their middles are this close. */
  mergeRadiusM: 30,
  /** Mission 1: what the invader demands and how long he gives. */
  tribute: { gold: 600, bread: 200, weapon: 40 },
  tributeSeconds: 1800,
  /** Where the invader camps: this far along the line from the player's keep to the far one. */
  campAlong: 0.64,
  /** The invader's host in mission 1 (full regiments of CAMPAIGN.regimentMaxMen): two hundred men. */
  invaders: ['heavyCavalry', 'heavyCavalry', 'swordsmen', 'swordsmen', 'swordsmen', 'landsknechts', 'landsknechts', 'crossbowmen', 'crossbowmen', 'crossbowmen'],
  /** Mission 2: what is left in the camp once he has scattered to plunder, and the foragers who come back. */
  campGarrison: ['swordsmen', 'landsknechts', 'crossbowmen'],
  foragers: ['lightCavalry', 'swordsmen'],
  foragersBackEveryS: 300,
  /** Mission 1: won once every regiment of the host has been fleeing this long without a break. */
  routWinS: 180,
  /**
   * Mission 3: the settlement (the village in the middle of the map) held by the enemy: its garrison, the
   * crossbowmen in its watchtower, how far the garrison goes out to fight, and the relief, when it comes
   * and how long it waits at a settlement still his before his whole force marches on the town.
   */
  settlementGarrison: ['swordsmen', 'pikemen', 'landsknechts', 'crossbowmen', 'archers'],
  towerCrossbowmen: 4,
  garrisonReachM: 140,
  reliefAtS: 720,
  relief: ['heavyCavalry', 'swordsmen', 'crossbowmen'],
  reliefStrikesAfterS: 180,
  /** Mission 4: the army to raise (men, regiments) and the keep's level; the raids on the way, when and who. */
  /** Mission 4: what burnt in the settlement in mission 3, round its market, to rebuild for half the price. */
  ruins: ['house', 'house', 'house', 'bakery', 'windmill', 'market'],
  armyGoalMen: 160,
  armyGoalRegiments: 10,
  keepGoalLevel: 3,
  raids: [
    { atS: 480, kinds: ['lightCavalry', 'swordsmen'] },
    { atS: 960, kinds: ['lightCavalry', 'swordsmen', 'crossbowmen'] },
    { atS: 1440, kinds: ['heavyCavalry', 'swordsmen', 'landsknechts', 'crossbowmen'] },
  ],
  /**
   * Mission 5, the fortress (map layout 'fortress'), in metres about the computer's keep: across (`halfWidthM`
   * either side) and along the way to the player's camp (`backM` behind, `frontM` before). The outer ring has
   * eight towers and its gate in the front wall, the inner four and its gate in its left wall (no straight way
   * from one to the other); the donjon stands in the inner yard. Its walls take `wallHpFactor` times the blows.
   */
  fortress: {
    outer: { halfWidthM: 62, backM: 56, frontM: 56 },
    inner: { halfWidthM: 42, backM: 40, frontM: 30 },
    donjonAtM: -10,
    donjonHalfM: 17,
    wallHpFactor: 2,
    towerCrossbowmen: 2,
  },
  /**
   * Mission 5: his town between the fortress's rings — (kind, across as a share of the side yard's middle,
   * along) — its stock, how often his barracks send out a regiment (while they stand) and which, in turn;
   * and his keep's strength (the donjon: not worth battering).
   */
  fortressTown: [
    ['house', -1, -42], ['house', -1, -24], ['house', 1, -42], ['house', 1, -24],
    ['bakery', -1, 18], ['smithy', 1, 18], ['barracks', -0.86, 44], ['storehouse', 0.86, 44],
  ],
  fortressStock: { gold: 50000, bread: 20000, flour: 2000, iron: 400, wood: 1000, stone: 1000 },
  fortressRecruitEveryS: 300,
  fortressRecruits: ['swordsmen', 'crossbowmen', 'pikemen'],
  fortressKeepHp: 1000000,
  /** Mission 5: who holds the fortress — between the rings, at the outer gate (they sally at the guns), and the lord's guard in the inner yard. */
  fortressGarrison: ['crossbowmen', 'swordsmen', 'pikemen', 'landsknechts'],
  sally: ['heavyCavalry', 'swordsmen'],
  guard: ['heavyCavalry', 'heavyCavalry'],
  /** The sally goes out when a gun or mortar of the player's comes this near the outer gate, at most this often, and back after this long. */
  sallyWithinM: 230,
  sallyEveryS: 240,
  sallyForS: 150,
  /** His relief, from behind the player's camp, and when. */
  fortressRelief: ['heavyCavalry', 'swordsmen', 'crossbowmen'],
  fortressReliefAtS: 900,
  /** The player's siege train at the start, and the second star: a breach this soon, and no engine lost. */
  siegeTrain: ['cannon', 'cannon', 'mortar', 'mortar'],
  breachStarS: 600,
  /** Lost when the player has had no regiment at all for this long. */
  noArmyLostS: 60,
  /**
   * Mission 6, the bastion: the fortress of mission 5 in the second age. Its walls are faced for guns (`wallHpFactor`
   * times the player's), musketeers man its towers; who holds it, sallies and guards; his relief; the player's
   * siege train, army, keep level and stock (the age's workshops stand: gunsmith, powder mill, market).
   */
  bastion: {
    wallHpFactor: 3,
    towerMen: 3,
    towerKind: 'musketeers',
    garrison: ['musketeers', 'pikemen', 'musketeers', 'landsknechts'],
    sally: ['cuirassiers', 'dragoons'],
    guard: ['cuirassiers', 'cuirassiers'],
    recruits: ['musketeers', 'pikemen', 'musketeers'],
    relief: ['cuirassiers', 'musketeers', 'dragoons'],
    siegeTrain: ['culverins', 'culverins', 'falconets', 'falconets'],
    army: ['musketeers', 'musketeers', 'musketeers', 'pikemen', 'landsknechts', 'cuirassiers', 'cuirassiers', 'dragoons'],
    keepLevel: 4,
    stock: { gold: 2500, planks: 200, wood: 300, stone: 300, iron: 80, bread: 300, musket: 48, powder: 160, leatherArmor: 24 },
  },
} as const;

/** Which kinds a side buys its army from, by the age (index 0 the middle ages), and the armies the computer (or a hurried player) fills by, in the order they are bought. */
export type BattleStyle = 'balanced' | 'foot' | 'shot' | 'horse';
export const BATTLE_STYLES: readonly BattleStyle[] = ['balanced', 'foot', 'shot', 'horse'];
export type BattleSize = 'small' | 'medium' | 'large' | 'huge';

/** The quick battle: two bought armies, no towns; won when nothing of the other side stands in formation (sim/battle.ts). */
export const BATTLE = {
  /**
   * What horse, guns and shooters (a mounted one counts as both) cost here, as a share of their recruiting price. In a
   * town's game horse and guns are dear for the horses and the iron behind them and for what they do on the march and
   * against walls; in one straight fight for equal gold an army of horse lost every time at the full price, and one of
   * shooters won every time.
   */
  priceShare: { cavalry: 0.62, engine: 0.7, shooter: 1.7 },
  /** Gold an army may cost: about 6, 10 and 16 regiments; the huge battle's are twice as strong and cost twice as much. */
  budget: { small: 500, medium: 900, large: 1500, huge: 3000 } as Record<BattleSize, number>,
  /**
   * The huge battle (offered on computers): regiments of `men` times their usual strength (guns are as many as ever),
   * drawn up `extraRanks` deeper than usual and the rest broader (or the men at the back would never fight), so that
   * three hundred men a side are no harder to lead than half as many; more gold in the later ages, whose arms
   * are dearer (by age), and its own limits. The computer's share of the gold (`foeBudget`) moves the limits too, or a
   * richer enemy would have nothing to spend it on.
   */
  huge: { men: 2, extraRanks: 1, goldByAge: [1, 1.2, 1.6], maxRegiments: 16, maxMen: 300 },
  /** The computer's gold as a share of the player's. */
  foeBudget: { easy: 0.8, normal: 1, hard: 1.25 } as Record<Difficulty, number>,
  maxRegiments: 16,
  /** The armies are drawn up this far each side of the middle (m), and the player may move his no nearer to it than `frontM`, no farther back than `backM`, no wider than `wideM` either way. */
  lineM: 80,
  frontM: 50,
  backM: 170,
  wideM: 150,
  /** The computer goes from marching to fighting once a regiment of its is this near an enemy (m)… */
  contactM: 110,
  /** …and with guns in its army lets them play this long (s) before it marches. */
  gunsPlayS: 45,
  /** Its horse rides this far out past the end of the enemy's line before it turns on him (m). */
  wingM: 40,
  /** Marching up, its line halts this far short of the enemy's middle (m). */
  marchToM: 60,
  /** A side with nothing in formation for this long (s) has lost the field. */
  routWinS: 10,
  kinds: [
    ['pikemen', 'swordsmen', 'landsknechts', 'archers', 'crossbowmen', 'lightCavalry', 'heavyCavalry', 'cannon', 'mortar'],
    ['pikemen', 'swordsmen', 'landsknechts', 'musketeers', 'lightCavalry', 'cuirassiers', 'dragoons', 'falconets', 'culverins'],
    ['lineInfantry', 'riflemen', 'musketeers', 'hussars', 'cuirassiers', 'dragoons', 'horseGuns', 'fieldGuns', 'mortar'],
  ] as readonly (readonly UnitKind[])[],
  styles: [
    {
      balanced: ['pikemen', 'swordsmen', 'archers', 'lightCavalry', 'landsknechts', 'crossbowmen', 'cannon', 'heavyCavalry'],
      foot: ['swordsmen', 'pikemen', 'landsknechts', 'swordsmen', 'archers', 'landsknechts'],
      shot: ['archers', 'crossbowmen', 'pikemen', 'archers', 'cannon', 'landsknechts', 'crossbowmen', 'pikemen'],
      horse: ['heavyCavalry', 'lightCavalry', 'pikemen', 'lightCavalry', 'archers', 'heavyCavalry'],
    },
    {
      balanced: ['musketeers', 'pikemen', 'cuirassiers', 'landsknechts', 'musketeers', 'falconets', 'dragoons'],
      foot: ['musketeers', 'landsknechts', 'pikemen', 'swordsmen', 'musketeers', 'pikemen'],
      shot: ['musketeers', 'pikemen', 'musketeers', 'falconets', 'musketeers', 'dragoons', 'pikemen', 'culverins'],
      horse: ['cuirassiers', 'dragoons', 'lightCavalry', 'pikemen', 'musketeers', 'cuirassiers'],
    },
    {
      balanced: ['lineInfantry', 'hussars', 'lineInfantry', 'riflemen', 'horseGuns', 'lineInfantry', 'cuirassiers'],
      foot: ['lineInfantry', 'lineInfantry', 'riflemen', 'lineInfantry', 'musketeers'],
      shot: ['riflemen', 'lineInfantry', 'horseGuns', 'lineInfantry', 'riflemen', 'fieldGuns'],
      horse: ['hussars', 'cuirassiers', 'lineInfantry', 'hussars', 'dragoons', 'horseGuns'],
    },
  ] as readonly Record<BattleStyle, readonly UnitKind[]>[],
};

/** Most men a side can ever have on the field, in any game (the hardest huge battle's enemy): what the lists of men are made for. */
export const MOST_MEN_A_SIDE = Math.max(ARMY.maxSoldiersPerSide, CAMPAIGN.maxSoldiersPerSide, Math.round(BATTLE.huge.maxMen * Math.max(...Object.values(BATTLE.foeBudget))));

export const DEFENCE = {
  firstWaveS: 420,
  waveEveryS: 240,
  lengthS: 1800,
  /** The regiments of each wave in turn, cycling, and how many the first wave has (one more every second wave). */
  rota: ['pikemen', 'archers', 'swordsmen', 'lightCavalry', 'crossbowmen', 'landsknechts', 'heavyCavalry'],
  /** A defence begun in a later age: its waves in that age's arms (index 0 the second age, 1 the third). */
  rotaLater: [
    ['musketeers', 'pikemen', 'cuirassiers', 'musketeers', 'dragoons', 'landsknechts', 'falconets'],
    ['lineInfantry', 'riflemen', 'hussars', 'lineInfantry', 'cuirassiers', 'horseGuns', 'fieldGuns'],
  ],
  firstWaveRegiments: 1,
} as const;

export const AI_TUNING: Record<Difficulty, AiTuning> = {
  easy: { productionFactor: 0.7, firstWaveMen: 36, waveGrowthMen: 8, waveTimeoutS: 420 },
  normal: { productionFactor: 1, firstWaveMen: 24, waveGrowthMen: 12, waveTimeoutS: 330 },
  hard: { productionFactor: 1.35, firstWaveMen: 48, waveGrowthMen: 16, waveTimeoutS: 260 },
};

/**
 * The keep's three levels. Each lets the barracks rise as far as `barracks`, lets the town build as far as
 * `territoryM` (farms and vineyards `fieldsM`), takes `hp` blows and shoots every `shotIntervalS`; `cost`
 * is the price of rising to it, the work taking KEEP_UPGRADE_SECONDS. A game starts at the first.
 */
export const KEEP_LEVELS = [
  { hp: TOWN.keepHp, territoryM: TOWN.territoryRadiusM, fieldsM: TOWN.fieldTerritoryRadiusM, barracks: 1, shotIntervalS: TOWN.keepShotIntervalS, cost: {} },
  { hp: 2600, territoryM: 330, fieldsM: 390, barracks: 2, shotIntervalS: 0.75, cost: { gold: 250, wood: 60, stone: 120 } },
  { hp: 3600, territoryM: 380, fieldsM: 440, barracks: 3, shotIntervalS: 0.5, cost: { gold: 500, wood: 100, stone: 240 } },
  // The second age (early modern): the keep becomes a bastioned residence; barracks 4 trains musket and pike.
  { hp: 4800, territoryM: 420, fieldsM: 480, barracks: 4, shotIntervalS: 0.4, cost: { gold: 1200, planks: 200, stone: 400, iron: 40 } },
  // The third age (early contemporary, the 19th century): barracks 5 trains line infantry and rifles.
  { hp: 6000, territoryM: 460, fieldsM: 520, barracks: 5, shotIntervalS: 0.3, cost: { gold: 2200, planks: 300, stone: 600, iron: 120 } },
] as const;
export const KEEP_UPGRADE_SECONDS = 60;
/** Entering a new age takes longer than raising the keep within one: seconds by the level being raised to. */
export const KEEP_UPGRADE_SECONDS_BY_LEVEL: readonly number[] = [0, 60, 60, 180, 240];

/**
 * Transport, by level: what a carrier takes in one trip and how much faster he goes. Level 2 gives every
 * carrier a handcart, level 3 a horse and wagon (it needs the keep at `keepLevel`). Raised at the keep, in
 * `seconds`, for `cost`.
 */
export const TRANSPORT = [
  { capacity: PEOPLE.carryCapacity, pace: 1, keepLevel: 1, seconds: 0, cost: {} },
  { capacity: 14, pace: 1, keepLevel: 1, seconds: 45, cost: { gold: 120, wood: 60 } },
  { capacity: 20, pace: 1.35, keepLevel: 2, seconds: 60, cost: { gold: 260, wood: 100, horse: 6 } },
] as const;

/** The player's arms workshops start with nothing ordered: they make arms only when arms are ordered (the computer works unlimited). */
/**
 * The market: what each good is worth in gold. It is sold for `sellShare` of that and bought for `buyShare`,
 * `lot` at a time — a way out of a stalled chain, never a way to get rich.
 */
export const MARKET = {
  lot: 10,
  /** What a lot fetches (share of its value) and costs, by the market's level: each level narrows the spread. */
  sellShareByLevel: [0.6, 0.68, 0.76, 0.82, 0.88],
  buyShareByLevel: [1.6, 1.45, 1.32, 1.22, 1.14],
  value: { gold: 1, wood: 1, planks: 2, stone: 1.5, grain: 1, flour: 1.5, grapes: 1, wine: 4, ale: 2.5, bread: 2, fish: 2, meat: 2, sausage: 3, hide: 2, leatherArmor: 6, ironOre: 2, iron: 5, weapon: 8, mailArmor: 12, bow: 5, horse: 15, musket: 14, powder: 4 },
} as const;

/** A chapel: every regiment of the side, at home or away, fights with this much more heart while one stands. */
/** A chapel: every regiment of the side fights with `morale` more heart while one stands, `perLevel` more a level above the first. */
export const CHAPEL = { morale: 6, perLevel: 2 } as const;

/**
 * A storehouse, each level above the first: carriers pick up and set down at it this share faster, and choose
 * it over a nearer store as if its door were this many metres closer (a bigger store with more hands at the door).
 */
export const STOREHOUSE = { handlingPerLevel: 0.15, pullPerLevelM: 10 } as const;

/** A well: houses within `reachM` of one take in newcomers this much sooner (their wait times `growFactor`). */
export const WELL = { reachM: 40, reachPerLevelM: 10, growFactor: 0.75 } as const;

/**
 * Fires in the towns (sim/fires.ts). `fire` is 0–1 of how well alight a building is. One left alone goes from its first
 * flames to a blaze in under half a minute, and a blaze eats the whole of a building's strength in `burnsDownS`.
 */
export const FIRE = {
  /** Struck by an enemy when below this share of its strength, a building catches; how well alight it is at first. */
  catchesBelow: 0.5,
  startsAt: 0.2,
  growsPerSecond: 0.033,
  burnsDownS: 160,
  /** What a well in reach takes off a second (each level above the first a little more): a level 1 well has a blaze out in a minute. */
  wellPerSecond: 0.05,
  wellPerLevel: 0.012,
  rainPerSecond: 0.06,
  /** Nobody carries buckets with the enemy's men this near the building (m, beyond the regiment's own reach). */
  enemyM: 14,
  /** Above this it throws sparks: to buildings within `leapM` (the next square of the grid is 16 m off), by this chance a second each. */
  leapsAbove: 0.5,
  leapM: 18,
  leapPerSecond: 0.006,
  /** Straight downwind in a full gale: so many times as far, so many times as often. */
  galeLeap: 1.8,
  galeChance: 2.5,
  /** Sparks on a roof with a well in reach: this share of them catch. */
  wellGuards: 0.4,
  /** Left alone this long, a building is mended: from nothing to whole in `mendS`. */
  mendAfterS: 45,
  mendS: 420,
  /** Built of stone: these do not burn. */
  stone: ['tower', 'well', 'chapel', 'cathedral'] as readonly BuildingKind[],
} as const;

export const ARMS_GOODS = ['weapon', 'bow', 'leatherArmor', 'mailArmor', 'horse', 'musket', 'powder'] as const;

/** How much a carrier's choice of errand leans towards (or away from) a good the player marked high (or low). */
export const PRIORITY = { high: 1500, low: -900 } as const;

/**
 * Places in the middle worth holding: a rich mine and a quarry on the two knolls, a village in the middle
 * of the field. All lie on the line halfway between the keeps, as far from one as from the other. A side
 * takes one by standing a regiment by it for `holdS` with no enemy within `clearM`; while it holds it, the
 * goods come to its keep (a minute's worth below).
 */
export const POINTS = {
  holdS: 20,
  radiusM: 16,
  clearM: 30,
  list: [
    { kind: 'mine', sideM: 105, perMinute: { ironOre: 8 } },
    { kind: 'quarry', sideM: -105, perMinute: { stone: 10 } },
    { kind: 'village', sideM: 0, perMinute: { gold: 15, grain: 6 } },
  ],
} as const;

/**
 * A skirmish played for the land as well (the menu's „goal"): a side that holds at least `places` of the places in the
 * middle reigns, and its clock runs (twice as fast with all of them, `allRate`); it stands while it does not reign, and
 * never runs back. The first to reign `seconds` in all wins, as if the other keep had fallen. `warnLeftS`: the seconds
 * left at which both are told.
 */
export const REIGN = { places: 2, seconds: 720, allRate: 2, warnLeftS: [300, 120, 60] } as const;

/**
 * The weather (sim/weather.ts), the same for both sides. Times in game seconds: the first turn, a clear spell, a foul one,
 * how long each takes to come on or go over. `odds`: how often each comes. Everything else is a factor at its full.
 */
export const WEATHER = {
  firstS: [240, 420],
  /** A quick battle is short: it turns sooner. */
  firstInBattleS: [15, 180],
  clearS: [300, 540],
  foulS: [150, 270],
  comesOnS: 40,
  odds: { rain: 4, fog: 2.5, gale: 3 },
  /** The way the wind blows (a unit direction on the ground), always the same: smoke, flags and clouds show it. */
  windX: 0.6,
  windZ: 0.8,
  /** Wet strings and damp powder, mud off the roads, and a charge that slips. */
  rain: { bowRange: 0.85, bowSpread: 1.25, powderReload: 1.5, footMarch: 0.88, horseMarch: 0.8, engineMarch: 0.65, charge: 0.6 },
  /** Nobody shoots at what he cannot see; gunners fire at where it should be. */
  fog: { range: 0.6, gunRange: 0.75, spread: 1.2 },
  /** Arrows thrown wide, and carried by this share farther straight downwind (as much shorter against it); mills run faster. */
  gale: { spread: 1.7, carry: 0.15, mill: 1.35 },
} as const;

/**
 * The merchants' caravan (sim/caravans.ts). Times in game seconds, distances in metres. What it carries: gold, and one of
 * `goods`; both grow to double by `richAfterS`.
 */
export const CARAVAN = {
  firstS: [280, 400],
  everyS: [260, 420],
  wagons: 3,
  /** From one wagon to the next; how close together the points of the way behind them are kept. */
  gapM: 8,
  trailM: 1.5,
  /** Slower than men on foot, and on a road faster (ROADS). */
  paceMs: 1.9,
  /** They rest at every place on their way. */
  restS: 25,
  /** A regiment this near them for `takeS`, and no enemy within `clearM`, takes them under its guard. */
  takeM: 12,
  clearM: 26,
  takeS: 5,
  /** This near the keep they are home. */
  homeM: 20,
  gold: 140,
  richAfterS: 2400,
  goods: [{ iron: 24 }, { weapon: 12 }, { mailArmor: 8 }, { horse: 6 }, { planks: 45 }, { stone: 60 }, { bow: 14 }, { bread: 60 }] as readonly Partial<Record<ResourceId, number>>[],
} as const;

/** What befalls every town at once now and then (sim/happenings.ts). Times in game seconds, the rest factors. */
export const HAPPENINGS = {
  firstS: [180, 300],
  everyS: [200, 340],
  lastsS: { harvest: 120, fair: 120, masters: 120, sickness: 90, volunteers: 10, sparks: 10 },
  harvestGrowth: 2,
  mastersWork: 1.35,
  sicknessWork: 0.75,
  /** A fair: a good fetches this much more and costs this much less, within what keeps buying to sell from paying (shares of its value). */
  fairSell: 1.25,
  fairSellMost: 0.95,
  fairBuy: 0.75,
  fairBuyLeast: 1,
  /** A regiment of these comes to the keep for nothing. */
  volunteers: 'militia',
  /** No sparks on the thatch before the towns have had time to dig a well. */
  sparksAfterS: 480,
} as const;

export const AI = {
  /** Played for the land: from this share of a foe's reign the computer sends its army to the places, not to the keep… */
  reignAnswerShare: 0.25,
  /** …if it has this share of the men standing there; past `reignDesperateShare` whatever it has. */
  reignOddsShare: 0.7,
  reignDesperateShare: 0.7,
  /** And it looks at the places this often (s), not every `pointsLookS`. */
  reignLookS: 6,
  /** Every so often (s) it looks whether a regiment at home can reach the merchants (CARAVAN), this far off at most (m). */
  caravanLookS: 6,
  caravanReachM: 330,
  /** A part of the foe's army (horse, shooters, heavy armour) this large is answered in the call-ups (ai.ts counterKinds). */
  counterShare: 0.35,
  /** A war of three: after this long, two computers no longer split their foes but fall on the same one. */
  gangUpAfterS: 3600,
  /** …and then a computer joins another's assault on their common foe at once, with at least this many regiments. */
  joinWithRegiments: 3,
  /** In an assault on a town a computer's guns fire on the keep, and on enemy regiments only this close. */
  gunGuardM: 40,
  /** In a later age: below this many muskets (and this much iron) the computer buys iron, then muskets, and powder,
   * keeping this much gold besides its upgrade reserve (ai.ts buyForArms). */
  armsMusketTarget: 24,
  armsIronTarget: 20,
  armsReserveGold: 100,
  /** Map of three towns: a side another computer's wave is already marching on counts as this many men stronger (so the two do not always fall on the same one). */
  sharedFoeMen: 40,
  /** The market: below this much gold the computer sells a lot of a good it has at least `marketSurplus` of. */
  marketSellBelowGold: 120,
  marketSurplus: 120,
  marketSells: ['grain', 'flour', 'grapes', 'wine', 'ale', 'hide', 'ironOre', 'sausage'] as const,
  thinkIntervalS: 1,
  /** The computer forms a pike wall when enemy horse come this near, and raises shields for this long after an arrow strikes. */
  pikeWallAtM: 55,
  /** The wall across the approach: stone in hand before it is begun, how far out from the keep, half its length. */
  wallStone: 260,
  /** While saving for the keep's second level, the computer recruits only with this much gold over its price. */
  keepSavingMarginGold: 60,
  /** …and only once it has this many regiments in the field: the first waves are not held back. */
  keepSavingAfterRegiments: 3,
  /** Before a new age (keep 4 and 5) it saves only once it has this many regiments (else armies of the age stay small). */
  ageSavingAfterRegiments: 8,
  /** At most one gun regiment for this many others. */
  regimentsPerGun: 2,
  wallForwardM: 104,
  wallHalfM: 34,
  /** Regiments of an army that make ladders and the ram before a closed wall and go in together; the others follow. */
  stormers: 4,
  /** Its shooters go up on its wall when an enemy is this near it (m), and come down when none is within half as far again. */
  manWallAtM: 130,
  shieldsUnderFireS: 4,
  /** How often the computer looks for a place in the middle to take. */
  pointsLookS: 20,
  /** The computer turns its whole army on anything that comes this close to its keep. */
  defendRadiusM: 95,
  /** A wave that has lost this share of its men goes home. */
  retreatLossShare: 0.7,
  /** Gold kept back before spending on upgrades. */
  upgradeReserveGold: 220,
  /** A long game: the computer starts into the later ages (keep 4 and 5) after this many seconds. */
  agesAfterS: 50 * 60,
  /** Stone the computer keeps for buildings: roads are laid only with what is left over. */
  roadStoneReserve: 30,
  /** Regiments of militia the computer keeps as a home guard at most. */
  maxGuardRegiments: 2,
  /** Free hands the computer keeps at home for every building it has, on top of the town's minimum. */
  freeHandsPerBuilding: 0.15,
} as const;

/**
 * Carts on the roads keep their distance: one stands while another of its town is within `wagonGapM` (a
 * horse and wagon) or `barrowGapM` (a handcart) ahead and within `laneM` to the side, going its way or
 * standing; after `queueS` it goes on regardless.
 */
export const CARTS = { wagonGapM: 5.5, barrowGapM: 2.6, laneM: 1.8, queueS: 4 };

/** Bays round the keep where carriers hand goods over (`outM` from its wall), and where idle carriers wait (from `idleFromM` out). */
export const KEEP_BAYS = { count: 10, outM: 2.5, idleFromM: 9 };

export const CAMERA = {
  /** Close enough to read a soldier's kit and a roof's thatch; below `closeFromM` the camera levels out towards `pitchCloseRad`. */
  minDistanceM: 9,
  closeFromM: 25,
  pitchCloseRad: 0.36,
  /** Far enough to see the whole 680 m map at once on a wide screen. */
  maxDistanceM: 1430,
  startDistanceM: 110,
  /** Pitch below the horizon at `closeFromM` and at the far end: flatter up close to see the ranks, nearly straight down from afar to read the map. */
  pitchNearRad: 0.68,
  pitchFarRad: 1.36,
  fovDeg: 40,
  /** Pan speed as a share of the camera distance per second. */
  panSpeedPerDistance: 0.9,
  rotateSpeedRadS: 1.4,
  /** Turn for each pixel the mouse is dragged with the middle button held. */
  rotateDragRadPerPx: 0.006,
  /** Tilt for each pixel the mouse is dragged forward or back with the right button held, and the bounds of the tilt the player may add to the pitch the zoom gives. */
  tiltDragRadPerPx: 0.004,
  minTiltRad: -0.55,
  maxTiltRad: 0.5,
  /** The pitch never goes flatter or steeper than these, however zoom and tilt add up. */
  minPitchRad: 0.2,
  /** The camera never goes nearer the ground (or a roof's ridge under it) than this. */
  clearanceM: 2.5,
  maxPitchRad: 1.5,
  /** Turn of one press of the on-screen rotate buttons. */
  rotateStepRad: Math.PI / 4,
  zoomStepFactor: 1.18,
  /** Time constant of the smoothing (s): tuned by hand, feels right at 60 fps. */
  smoothingS: 0.12,
  edgeScrollPx: 14,
} as const;

/**
 * What a town's great building gives while it stands (BUILDINGS[kind].unique): the cathedral lifts the heart
 * of every regiment and fills the houses sooner; the town hall brings in more gold; the manufactory makes
 * every workshop work faster.
 */
export const GREAT = {
  cathedralMorale: 8,
  cathedralGrowthFactor: 0.75,
  townHallGoldFactor: 1.25,
  manufactoryProductionFactor: 1.2,
  /** Each level above the first adds this: morale, and to the town hall's and manufactory's factors. */
  cathedralMoralePerLevel: 2,
  townHallGoldPerLevel: 0.05,
  manufactoryPerLevel: 0.05,
} as const;
