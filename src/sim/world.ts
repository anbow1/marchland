import { type Ladder, stepSiege } from './siege.ts';
import { SIDE_COUNT } from './layout.ts';
import { doorOfX, doorOfZ } from './placement.ts';
import { AI, type AiCharacter, AI_TUNING, ARMS_GOODS, ARMY, BATTLE, BUILDINGS, CAMPAIGN, ERAS, MAP, PAY, PEOPLE, SIM, START_AGE, TOWER, TOWN, UNITS } from '../config.ts';
import { Rng } from '../core/rng.ts';
import { type AiState, createAiState, createDefence, type DefenceState, stepAi, stepDefence } from './ai.ts';
import { armyOf, type BattleSetup, type BattleState, setupBattle, stepBattle, stepDeployment } from './battle.ts';
import { campaignRegiment, type CampaignSetup, type CampaignState, setupCampaign, stepCampaign } from './campaign.ts';
import { stepGenerals, stepMelee, stepMorale } from './combat.ts';
import { createTown, keepRules, stepEconomy, towerPlaces, type Town } from './economy.ts';
import { EventQueue } from './events.ts';
import { type Arrow, createArrowPool, stepMissiles } from './missiles.ts';
import { SpatialGrid, stepAnchors, stepSoldiers } from './movement.ts';
import { doorX, doorZ, KEEP, type Person, returnHome, spawnPerson, stepPeople } from './people.ts';
import { assignSlots, createRegiment, forwardX, forwardZ, newSoldier, type Regiment } from './regiment.ts';
import { cmdBuild, cmdMove, cmdUngarrison, inHomeLand, stepQueues } from './commands.ts';
import { planSite } from './sitePlanner.ts';
import { layWantedStreets, WANTED_EVERY_S } from './streetNet.ts';
import { createNav, type Nav, stampBuilding } from './nav.ts';
import { createStand, type Stand, stepStand } from './trees.ts';
import { createTrade, stepCaravan, stepTrade, type Trade } from './caravans.ts';
import { createHappening, cropFactor, type Happening, stepHappening, workFactor } from './happenings.ts';
import { stepFires } from './fires.ts';
import { createWeather, millFactor, stepWeather, type Weather, type WeatherChoice } from './weather.ts';
import { createPoints, createReign, type Point, type Reign, stepPoints, stepReign } from './points.ts';
import { facingToEnemy, rallyX, rallyZ, townX, townZ } from './terrain.ts';
import { COMPUTER, type Difficulty, PLAYER, RESOURCE_IDS, type Side, type UnitKind } from './types.ts';
import { hypot2 } from '../core/hypot.ts';

// The whole game state and its one fixed update order (rules §10):
//
//   1. computer player thinks (issues the same commands the player does)
//   2. townspeople carry, work and build; then the economy's stores and clocks; trained regiments take the field
//   3. regiments move their formations (anchors, facing, fatigue)
//   4. soldiers look for enemies, steer to their places or their enemy, push apart
//   5. melee blows, blows on buildings
//   6. archers and the keeps shoot; arrows fly and land
//   7. morale, rout and rally; the fallen and the destroyed are cleared
//   8. victory check

/**
 * The towns, indexed by side. A map of two towns has no element 2; nothing on it belongs to side 2, so the
 * type may promise all three (a plain array's index would be 'Town | undefined' at every use).
 */
export type Towns = Town[] & { 0: Town; 1: Town; 2: Town };

export interface World {
  timeS: number;
  rng: Rng;
  /** One town per side on this map (two, or three on 'triangle'), indexed by side. */
  towns: Towns;
  regiments: Regiment[];
  /** The townspeople of both sides. */
  people: Person[];
  /** Clock to the next handing-out of jobs. */
  rolesS: number;
  /** Roads and where buildings stand, for finding ways. */
  nav: Nav;
  arrows: Arrow[];
  events: EventQueue;
  /** -1 while the game is being played. */
  winner: Side | -1;
  nextRegimentId: number;
  /** Null switches the computer player off (tests, sandbox). */
  /** The computers playing a skirmish: one per side but the player's (none in the campaign or the defence). */
  ais: AiState[];
  grid: SpatialGrid;
  keepShotCooldownS: [number, number, number];
  difficulty: Difficulty;
  /** Men each side has brought down, for the end screen. */
  kills: [number, number, number];
  /** Each side's general: the id of the regiment he rides with (-1 none), and when he last fell (game seconds). */
  generals: [number, number, number];
  generalFellAtS: [number, number, number];
  stepCount: number;
  /** The age the game began in (START_AGE); 1 (or absent, an older save) the middle ages. */
  startAge?: number;
  /** Which trees are felled, planted or growing back (trees.ts). */
  stand: Stand;
  /** Gates set into walls, for the view (the rules read nav.wallGate). */
  gates: Gate[];
  /** Ladders standing against walls (sim/siege.ts). Absent = none. */
  ladders?: Ladder[];
  /** The places in the middle worth holding (points.ts). */
  points: Point[];
  /** Played for the land as well as the keep (points.ts): each side's reign. Null (or absent, an older save): the keep alone decides. */
  reign?: Reign | null;
  /** The merchants (caravans.ts) and what befalls the land (happenings.ts); null (or absent, an older save) in a game without them. */
  trade?: Trade | null;
  happening?: Happening | null;
  /** The weather (weather.ts); null (or absent, an older save) a clear sky for the whole game. */
  weather?: Weather | null;
  /** What won it: absent, a keep's fall. */
  wonBy?: 'reign';
  mode: GameMode;
  /** The defence's waves; null in other games. */
  defence: DefenceState | null;
  /** The campaign's mission (sim/campaign.ts); null in other games. */
  campaign: CampaignState | null;
  /** The quick battle (sim/battle.ts); null (or absent, an older save) in other games. */
  battle?: BattleState | null;
}

/** A gate: its side, its wall cells, where its middle is and its line (as nav.wallDir). */
export interface Gate {
  side: Side;
  cells: number[];
  x: number;
  z: number;
  dir: number;
}

export interface WorldOptions {
  seed: number;
  difficulty: Difficulty;
  /** False leaves the computer's town idle. */
  computerPlays: boolean;
  /** The computer's character (skirmish), and the kind of game: a skirmish, the defence (waves), or the tutorial (alone). */
  character?: AiCharacter;
  mode?: GameMode;
  /** The campaign's mission and what it starts from (mode 'campaign'). */
  campaign?: CampaignSetup;
  /** The two armies (mode 'battle'). */
  battle?: BattleSetup;
  /** The age a skirmish begins in: 1 the middle ages (the default), 2 or 3 a later one (START_AGE). */
  startAge?: number;
  /** What a skirmish is played for: the enemy's keep, or a long hold on the places in the middle as well (REIGN). */
  goal?: Goal;
  /** The weather it is played in; clear when not said (the campaign, the tutorial, tests). */
  weather?: WeatherChoice;
  /** Caravans and happenings: only when asked for (the campaign, the tutorial and tests go without). */
  happenings?: boolean;
}

export type Goal = 'keep' | 'land';

export type GameMode = 'skirmish' | 'defence' | 'tutorial' | 'campaign' | 'battle';

export function createWorld(options: WorldOptions): World {
  const tuning = AI_TUNING[options.difficulty];
  const world: World = {
    timeS: 0,
    rng: new Rng(options.seed),
    towns: (SIDE_COUNT === 3 ? [createTown(PLAYER), createTown(COMPUTER, tuning.productionFactor), createTown(2, tuning.productionFactor)] : [createTown(PLAYER), createTown(COMPUTER, tuning.productionFactor)]) as Towns,
    regiments: [],
    people: [],
    rolesS: 0,
    nav: createNav(),
    stand: createStand(),
    gates: [],
    points: createPoints(),
    reign: options.goal === 'land' && (options.mode ?? 'skirmish') === 'skirmish' ? createReign() : null,
    trade: options.happenings ? createTrade(options.seed) : null,
    happening: options.happenings ? createHappening(options.seed) : null,
    weather: createWeather(options.weather ?? 'clear', options.seed, options.mode === 'battle'),
    arrows: createArrowPool(),
    events: new EventQueue(),
    winner: -1,
    nextRegimentId: 1,
    mode: options.mode ?? 'skirmish',
    ais: options.computerPlays && (options.mode ?? 'skirmish') === 'skirmish' ? (SIDE_COUNT === 3 ? [createAiState(COMPUTER, options.character ?? 'balanced'), createAiState(2, options.character ?? 'balanced')] : [createAiState(COMPUTER, options.character ?? 'balanced')]) : [],
    defence: options.mode === 'defence' ? createDefence() : null,
    campaign: null,
    // Room for the campaign's larger armies (CAMPAIGN.maxSoldiersPerSide) in any game.
    grid: new SpatialGrid(MAP.halfM + 40, 2, 2 * Math.max(ARMY.maxSoldiersPerSide, CAMPAIGN.maxSoldiersPerSide) + 64),
    keepShotCooldownS: [0, 0, 0],
    difficulty: options.difficulty,
    kills: [0, 0, 0],
    generals: [-1, -1, -1],
    generalFellAtS: [-1e9, -1e9, -1e9],
    stepCount: 0,
    startAge: 1,
  };
  // Begun in a later age: every keep at the age's level, its walls whole, and more in store (START_AGE).
  const age = Math.min(ERAS.length, Math.max(1, Math.round(options.startAge ?? 1)));
  if (age > 1 && world.mode !== 'campaign' && world.mode !== 'battle') {
    world.startAge = age;
    for (const town of world.towns) {
      town.keepLevel = (ERAS[age - 1] as (typeof ERAS)[number]).keepLevel;
      town.keepHp = keepRules(town).hp;
      const extra = START_AGE.stock[age - 1] ?? {};
      for (const id of RESOURCE_IDS) town.stock[id] += extra[id] ?? 0;
      // And barracks and a foundry of the age, standing where the town's planner puts them: the age's arms and
      // guns from the start.
      for (const kind of ['barracks', 'foundry'] as const) {
        const site = planSite(world, town.side, kind);
        if (!site || cmdBuild(world, town.side, kind, site.x, site.z, site.yawRad) !== 'ok') continue;
        const b = town.plots.find((p) => p !== null && p.kind === kind);
        if (b) {
          b.level = town.keepLevel;
          b.constructionLeftS = 0;
          b.matDelivered = b.matTotal;
          b.matWaiting.wood = b.matWaiting.stone = b.matWaiting.planks = 0;
        }
      }
    }
  }
  if (world.mode === 'battle') {
    // No keeps, no people, nothing built: only the two armies.
    world.startAge = age;
    world.battle = setupBattle(world, options.battle ?? { player: armyOf('balanced', age, BATTLE.budget.medium), enemy: armyOf('balanced', age, BATTLE.budget.medium) });
    return world;
  }
  // The player's arms workshops wait for an order; the computer's work as long as there is room.
  for (const good of ARMS_GOODS) world.towns[PLAYER].orders[good] = 0;
  for (const town of world.towns) stampBuilding(world.nav, townX(town.side), townZ(town.side), TOWN.keepRadiusM, true);
  // Each keep starts with its household: the first carriers and builders.
  for (const town of world.towns) {
    const side = town.side;
    for (let i = 0; i < PEOPLE.keepResidents; i++) spawnPerson(world, side, doorX(town, KEEP) + (i % 4) - 1.5, doorZ(town, KEEP) + Math.floor(i / 4) - 0.5, KEEP);
  }
  if (world.mode === 'campaign') world.campaign = setupCampaign(world, options.campaign ?? { mission: 1, carried: [], gold: 0 });
  return world;
}

export function findRegiment(world: World, id: number): Regiment | null {
  if (id < 0) return null;
  for (const r of world.regiments) if (r.id === id) return r;
  return null;
}

/** Living men of a side on the field. */
export function menAlive(world: World, side: Side): number {
  let men = 0;
  for (const r of world.regiments) if (r.side === side) men += r.aliveMen;
  // Men in the towers are soldiers too: they eat and count against the army's limit.
  for (const b of world.towns[side].plots) if (b) men += b.garrison;
  return men;
}

/** Regiments marching to man a tower go in when they reach its door: up to its free places, the rest stay out. */
function stepGarrisoning(world: World): void {
  for (const r of world.regiments) {
    if (r.garrisonPlot < 0 || r.aliveMen === 0) continue;
    const b = world.towns[r.side].plots[r.garrisonPlot];
    if (!b || b.kind !== 'tower' || (b.garrisonKind === r.kind && b.garrison >= towerPlaces(b))) {
      r.garrisonPlot = -1;
      continue;
    }
    if (hypot2(r.centreX - doorOfX(b), r.centreZ - doorOfZ(b)) > TOWER.enterRadiusM) continue;
    // Another kind inside: it comes out before the door and these take its places.
    if (b.garrisonKind !== null && b.garrisonKind !== r.kind && b.garrison > 0) cmdUngarrison(world, r.side, r.garrisonPlot);
    let places = towerPlaces(b) - b.garrison;
    for (const s of r.soldiers) {
      if (places === 0) break;
      if (!s.alive) continue;
      s.alive = false;
      s.deadS = 999;
      r.aliveMen -= 1;
      b.garrison += 1;
      places -= 1;
    }
    b.garrisonKind = r.kind;
    r.garrisonPlot = -1;
    world.events.push('garrisoned', b.x, b.z, r.side);
  }
}

/** Puts a new regiment on the field. Tests and the sandbox call this directly; the game goes through recruiting. */
export function spawnRegiment(world: World, side: Side, kind: UnitKind, x: number, z: number, facingRad: number): Regiment {
  const r = createRegiment(world.nextRegimentId++, side, kind, x, z, facingRad);
  world.regiments.push(r);
  return r;
}

/** Regiments being re-armed: when the time is up they become the new kind, wounds and morale kept as shares. */
function stepRearming(world: World, dtSeconds: number): void {
  for (const r of world.regiments) {
    if (r.rearmTo === null || r.aliveMen === 0) continue;
    r.rearmLeftS -= dtSeconds;
    if (r.rearmLeftS > 0) continue;
    const from = r.def;
    const to = UNITS[r.rearmTo];
    for (const s of r.soldiers) if (s.alive) s.hp = (s.hp / from.hp) * to.hp;
    r.morale = (r.morale / from.morale) * to.morale;
    r.kind = r.rearmTo;
    r.def = to;
    r.rearmTo = null;
    world.events.push('rearmed', r.centreX, r.centreZ, r.side);
  }
}

/** A home guard that has chased an enemy out of the town's land stops there and comes back. */
function leashHomeGuards(world: World): void {
  for (const r of world.regiments) {
    // Only one that is on the move (a chase, a march): a guard standing where it was put stays there.
    if (!r.def.defenceOnly || r.aliveMen === 0 || r.state !== 'formed' || r.order === 'hold') continue;
    if (inHomeLand(r.side, r.centreX, r.centreZ)) continue;
    const back = ARMY.homeGuardRadiusM - 10;
    const dx = r.centreX - townX(r.side);
    const dz = r.centreZ - townZ(r.side);
    const d = hypot2(dx, dz) || 1;
    cmdMove(world, r.id, townX(r.side) + (dx / d) * back, townZ(r.side) + (dz / d) * back, null, false);
  }
}

function fieldTrained(world: World, town: Town): void {
  while (town.trained.length > 0) {
    const kind = town.trained.shift() as UnitKind;
    // Each new regiment forms up a little to the side of the last, so they do not stack.
    let sameSide = 0;
    for (const r of world.regiments) if (r.side === town.side) sameSide++;
    const facing = facingToEnemy(town.side);
    const offsetM = ((sameSide % 5) - 2) * 11;
    const x = rallyX(town.side) + Math.cos(facing) * offsetM - Math.sin(facing) * Math.floor(sameSide / 5) * 9;
    const z = rallyZ(town.side) - Math.sin(facing) * offsetM - Math.cos(facing) * Math.floor(sameSide / 5) * 9;
    const r = spawnRegiment(world, town.side, kind, x, z, facing);
    if (world.campaign) campaignRegiment(r);
    world.events.push('recruited', r.centreX, r.centreZ, town.side);
  }
  while (town.reinforced.length > 0) joinRegiment(world, town, town.reinforced.shift() as { id: number; men: number; people: number });
}

/**
 * New men join a regiment in the field: the fallen are replaced, the captain first, and they come up from
 * behind the formation. Its experience is spread over more men. A regiment gone meanwhile sends them home.
 */
function joinRegiment(world: World, town: Town, order: { id: number; men: number; people: number }): void {
  const r = findRegiment(world, order.id);
  if (!r || r.aliveMen === 0) {
    returnHome(world, town.side, order.people, rallyX(town.side), rallyZ(town.side));
    return;
  }
  const before = r.aliveMen;
  let left = order.men;
  const backM = r.radiusM + 4;
  // Filled beyond its places (the campaign's regiments grow to CAMPAIGN.regimentMaxMen): new places, as dead men to be filled below.
  let free = 0;
  for (const s of r.soldiers) if (!s.alive && s.deadS !== 999) free++;
  while (free < left && r.soldiers.length < r.maxMen) {
    const s = newSoldier(r, r.soldiers.length);
    s.alive = false;
    r.soldiers.push(s);
    free++;
  }
  r.initialMen = Math.max(r.initialMen, r.soldiers.length);
  for (const s of r.soldiers) {
    if (left === 0) break;
    // Men in a tower are still the regiment's: their places stay theirs.
    if (s.alive || s.deadS === 999) continue;
    s.alive = true;
    s.hp = r.def.hp;
    s.deadS = 0;
    s.target = null;
    s.wallCell = -1;
    s.attackCooldownS = 0.5;
    s.x = r.centreX - forwardX(r.facingRad) * backM + world.rng.gauss();
    s.z = r.centreZ - forwardZ(r.facingRad) * backM + world.rng.gauss();
    s.vx = 0;
    s.vz = 0;
    r.aliveMen += 1;
    left--;
  }
  if (r.aliveMen > 0) r.xp *= before / r.aliveMen;
  assignSlots(r);
  world.events.push('reinforced', r.centreX, r.centreZ, r.side);
}

/**
 * Soldiers' pay, once a second: owed by the man and taken from the keep's gold in whole pieces as far as it
 * goes. What the chest cannot meet stays owed; when more than a minute's pay is owing the army is unpaid,
 * and it is paid again only once the arrears are cleared.
 */
function payArmy(world: World): void {
  for (const town of world.towns) {
    // The waves of the defence are not the computer's own men: nobody pays them.
    if ((world.defence && town.side === COMPUTER) || town.absent) continue;
    const perMinute = menAlive(world, town.side) * PAY.goldPerManPerMinute;
    town.payOwed += perMinute / 60;
    const paid = Math.min(Math.floor(town.payOwed), Math.max(0, Math.floor(town.stock.gold)));
    town.stock.gold -= paid;
    town.payOwed -= paid;
    if (!town.unpaid && town.payOwed > Math.max(PAY.minArrears, perMinute)) {
      town.unpaid = true;
      world.events.push('unpaid', 0, 0, town.side);
    } else if (town.unpaid && town.payOwed < 1) {
      town.unpaid = false;
      world.events.push('paid', 0, 0, town.side);
    }
  }
}

/** The towns' step: people, the economy's stores and clocks, trained regiments taking the field. */
function stepTowns(world: World, dtSeconds: number): void {
  stepPeople(world, dtSeconds);
  const pace = { mill: millFactor(world), work: workFactor(world), crops: cropFactor(world) };
  for (const town of world.towns) {
    const wasStarving = town.starving;
    stepEconomy(town, dtSeconds, menAlive(world, town.side), pace);
    if (town.starving !== wasStarving) world.events.push(town.starving ? 'starving' : 'fed', 0, 0, town.side);
    fieldTrained(world, town);
    while (town.finishedPlots.length > 0) {
      const plot = town.finishedPlots.pop() as number;
      const b = plot >= 0 ? town.plots[plot] : null;
      if (b) {
        world.events.push('built', b.x, b.z, town.side);
        // A great building is news on every side.
        if (BUILDINGS[b.kind].unique) world.events.push('greatBuilt', b.x, b.z, town.side);
      }
      // The keep raised a level; from the fourth on, a new age.
      else if (plot === -1) {
        world.events.push('keepRaised', townX(town.side), townZ(town.side), town.side);
        if (town.keepLevel >= 4) world.events.push('ageEntered', townX(town.side), townZ(town.side), town.side);
      }
      // Transport raised a level.
      else if (plot === -2) world.events.push('transportRaised', townX(town.side), townZ(town.side), town.side);
    }
  }
}

export function stepWorld(world: World, dtSeconds: number): void {
  if (world.winner !== -1) return;
  if (world.battle?.phase === 'deploy') {
    stepDeployment(world);
    return;
  }
  world.timeS += dtSeconds;
  if (world.weather && world.stepCount % 60 === 0) stepWeather(world, world.weather, 1);
  for (const ai of world.ais) stepAi(world, ai, dtSeconds);
  if (world.defence) stepDefence(world, world.defence, dtSeconds);
  if (world.campaign) stepCampaign(world, world.campaign, dtSeconds);
  if (world.battle) stepBattle(world, world.battle, dtSeconds);
  else stepTowns(world, dtSeconds);
  stepRearming(world, dtSeconds);
  stepGarrisoning(world);
  // Once a second is enough to turn back a guard that has run too far.
  if (world.stepCount % 60 === 0 && !world.battle) {
    leashHomeGuards(world);
    stepStand(world.stand, world.timeS);
    stepPoints(world, 1);
    stepFires(world, 1);
    if (world.happening) stepHappening(world, world.happening, 1);
    if (world.trade) stepTrade(world, world.trade, 1);
    const lord = world.reign ? stepReign(world, world.reign, 1) : -1;
    if (lord !== -1 && world.winner === -1) {
      world.winner = lord;
      world.wonBy = 'reign';
      world.events.push('gameOver', 0, 0, lord);
    }
    payArmy(world);
  }
  // The player's streets that wait for stone (the computer lays its own in ai.ts).
  if (world.stepCount % Math.round(WANTED_EVERY_S / SIM.stepSeconds) === 0) layWantedStreets(world, PLAYER, AI.roadStoneReserve);
  if (world.trade) stepCaravan(world, world.trade, dtSeconds);
  stepQueues(world);
  stepSiege(world, dtSeconds);
  stepAnchors(world, dtSeconds);
  stepSoldiers(world, dtSeconds);
  stepMelee(world);
  stepMissiles(world, dtSeconds);
  stepMorale(world, dtSeconds);
  stepGenerals(world);
  for (const town of world.towns) {
    if (town.keepHp <= 0 && !town.absent && world.winner === -1) {
      if (world.towns.length === 2) {
        world.winner = town.side === PLAYER ? COMPUTER : PLAYER;
        world.events.push('gameOver', 0, 0, world.winner);
      } else if (town.side === PLAYER) {
        // Three towns: the player's keep fell; the stronger of the others has the field.
        const others = world.towns.filter((t) => t.side !== PLAYER && !t.absent);
        world.winner = others.reduce((a, b) => (menAlive(world, b.side) > menAlive(world, a.side) ? b : a)).side;
        world.events.push('gameOver', 0, 0, world.winner);
      } else {
        // A computer's keep fell: its town is out of the game, and the last one standing wins.
        fallTown(world, town.side);
        if (world.towns.every((t) => t.side === PLAYER || t.absent)) {
          world.winner = PLAYER;
          world.events.push('gameOver', 0, 0, PLAYER);
        }
      }
    }
  }
}

/**
 * A side out of a game of three: its men desert, its people leave, its buildings stand burnt out (ruins
 * no one works), its computer stops. The town counts as absent from then on.
 */
export function fallTown(world: World, side: Side): void {
  const town = world.towns[side];
  town.absent = true;
  // What it held in the middle is anybody's again.
  for (const p of world.points) if (p.owner === side) p.owner = -1;
  world.ais = world.ais.filter((ai) => ai.side !== side);
  world.regiments = world.regiments.filter((r) => r.side !== side);
  world.people = world.people.filter((p) => p.side !== side);
  for (const b of town.plots) if (b) b.ruin = true;
  world.events.push('townFell', townX(side), townZ(side), side);
}
