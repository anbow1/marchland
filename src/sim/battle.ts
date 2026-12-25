import { AI, BATTLE, type BattleSize, type BattleStyle, CAMPAIGN, MAP, MOST_MEN_A_SIDE, UNITS } from '../config.ts';
import { hypot2 } from '../core/hypot.ts';
import { adjustStances, bestTarget, fight } from './ai.ts';
import { battleLineSpots, cmdAttackRegiment, cmdMove } from './commands.ts';
import { assignSlots, fillRegiment, isEngaged, type Regiment, slotX, slotZ, updateCentre } from './regiment.ts';
import { facingToEnemy, isImpassable } from './terrain.ts';
import { COMPUTER, type CommandResult, PLAYER, type Side, type UnitKind } from './types.ts';
import { spawnRegiment, type World } from './world.ts';

// The quick battle: no towns, two armies bought for the same gold (the computer's more or less of it by the
// difficulty) and drawn up either side of the middle. First the player sets his regiments out, by the same move
// orders as ever, carried out at once inside his part of the field, while the clock stands; then the battle, until
// one side has nothing left in formation.

export interface BattleSetup {
  player: readonly UnitKind[];
  enemy: readonly UnitKind[];
  /** Medium when left out. Only the huge one matters here: its regiments are twice as strong. */
  size?: BattleSize;
}

/** What an army may be: its gold, how many regiments and men, and how many times stronger than usual its regiments are. */
export interface BattleTerms {
  gold: number;
  regiments: number;
  men: number;
  strength: number;
}

/** The terms of a size of battle in an age; `share` of the gold for the computer's, by the difficulty. */
export function battleTerms(size: BattleSize, age: number, share = 1): BattleTerms {
  const gold = Math.round(BATTLE.budget[size] * share);
  if (size !== 'huge') return { gold, regiments: BATTLE.maxRegiments, men: CAMPAIGN.maxSoldiersPerSide, strength: 1 };
  const { goldByAge, maxRegiments, maxMen, men } = BATTLE.huge;
  return { gold: Math.round(gold * (goldByAge[age - 1] ?? 1)), regiments: Math.round(maxRegiments * share), men: Math.round(maxMen * share), strength: men };
}

export interface BattleState {
  phase: 'deploy' | 'fight';
  /** Which sides the computer leads (tests set both). */
  auto: [boolean, boolean];
  /** It has come to blows (by side): from marching in line to fighting. */
  contact: [boolean, boolean];
  /** Horse of the computer's that has ridden round the enemy's wing (or need not): it charges from now on. */
  ridden: number[];
  /** Seconds each side has had nothing in formation. */
  routS: [number, number];
  /** Men each side brought. */
  startMen: [number, number];
  thinkS: number;
  /** Clock to the once-a-second look at who still stands. */
  secondS: number;
}

/** What a regiment costs in a quick battle (whole tens); one of twice the men twice as much, guns the same. */
export function battlePrice(kind: UnitKind, strength = 1): number {
  const def = UNITS[kind];
  const share = def.engine ? BATTLE.priceShare.engine : (def.cavalry ? BATTLE.priceShare.cavalry : 1) * (def.missileRangeM > 0 ? BATTLE.priceShare.shooter : 1);
  return Math.round((def.goldCost * share) / 10) * 10 * (def.engine ? 1 : strength);
}
/** Men (or guns) in a regiment of the battle. */
const menOf = (kind: UnitKind, strength: number): number => UNITS[kind].men * (UNITS[kind].engine ? 1 : strength);
export const armyPrice = (kinds: readonly UnitKind[], strength = 1): number => kinds.reduce((sum, kind) => sum + battlePrice(kind, strength), 0);
export const armyMen = (kinds: readonly UnitKind[], strength = 1): number => kinds.reduce((sum, kind) => sum + menOf(kind, strength), 0);

/** True when one more regiment of `kind` fits the gold, the number of regiments and the men a side may field. */
export function fitsArmy(army: readonly UnitKind[], kind: UnitKind, { gold, regiments, men, strength }: BattleTerms): boolean {
  return army.length < regiments && armyPrice(army, strength) + battlePrice(kind, strength) <= gold && armyMen(army, strength) + menOf(kind, strength) <= men;
}

/** An army of a style for its gold: the style's list bought in turn, over and over, what no longer fits passed by. */
export function armyOf(style: BattleStyle, age: number, terms: BattleTerms): UnitKind[] {
  const list = (BATTLE.styles[age - 1] ?? BATTLE.styles[0])?.[style] ?? [];
  const army: UnitKind[] = [];
  for (let missed = 0, i = 0; missed < list.length; i++) {
    const kind = list[i % list.length] as UnitKind;
    if (fitsArmy(army, kind, terms)) {
      army.push(kind);
      missed = 0;
    } else missed++;
  }
  return army;
}

/** The kinds a side may buy in an age. */
export const kindsOfAge = (age: number): readonly UnitKind[] => BATTLE.kinds[age - 1] ?? (BATTLE.kinds[0] as readonly UnitKind[]);

/** An army as a word for the page's address ('pikemen.2-archers.3'), and back: only kinds of the age, only what the gold buys. */
export function armyToText(army: readonly UnitKind[]): string {
  const counts = new Map<UnitKind, number>();
  for (const kind of army) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].map(([kind, n]) => `${kind}.${n}`).join('-');
}

export function armyFromText(text: string, age: number, terms: BattleTerms): UnitKind[] {
  const army: UnitKind[] = [];
  for (const part of text.split('-')) {
    const [name, n] = part.split('.');
    const kind = kindsOfAge(age).find((k) => k === name);
    if (!kind) continue;
    for (let i = 0; i < Math.min(terms.regiments, Number(n) || 0); i++) if (fitsArmy(army, kind, terms)) army.push(kind);
  }
  return army;
}

/** Straight at the enemy from the middle of the field, as a unit vector. */
function ahead(side: Side): [number, number] {
  const f = facingToEnemy(side);
  return [Math.sin(f), Math.cos(f)];
}

/**
 * Where a regiment sent to (x, z) before the battle may stand: inside its side's part of the field, off water and
 * sheer rock (drawn back from it towards its own rear). Null when there is no such place behind the point.
 */
export function deploySpot(side: Side, x: number, z: number): [number, number] | null {
  const [fx, fz] = ahead(side);
  // How far behind the middle, and how far to the side of the line between the keeps.
  let back = Math.min(BATTLE.backM, Math.max(BATTLE.frontM, -(x * fx + z * fz)));
  const across = Math.min(BATTLE.wideM, Math.max(-BATTLE.wideM, x * fz - z * fx));
  for (; back <= BATTLE.backM; back += 4) {
    const px = -fx * back + fz * across;
    const pz = -fz * back - fx * across;
    if (Math.abs(px) < MAP.halfM - 10 && Math.abs(pz) < MAP.halfM - 10 && !isImpassable(px, pz)) return [px, pz];
  }
  return null;
}

/** Stands a regiment on a spot at once, every man in his place, its guns unhitched. */
function standAt(r: Regiment, x: number, z: number, facingRad: number): void {
  r.anchorX = r.destX = x;
  r.anchorZ = r.destZ = z;
  r.facingRad = r.destFacingRad = facingRad;
  r.order = 'hold';
  r.speedMs = 0;
  r.route.length = 0;
  r.marchFiles = 0;
  r.limbered = false;
  r.limberLeftS = 0;
  dress(r);
}

function dress(r: Regiment): void {
  assignSlots(r);
  for (const s of r.soldiers) {
    if (!s.alive) continue;
    s.x = slotX(r, s.slot);
    s.z = slotZ(r, s.slot);
    s.vx = 0;
    s.vz = 0;
    s.headingRad = r.facingRad;
  }
  updateCentre(r);
}

/** Clears the towns away and draws up both armies. */
export function setupBattle(world: World, setup: BattleSetup): BattleState {
  for (const town of world.towns) {
    town.absent = true;
    town.keepHp = 0;
    town.armyCap = MOST_MEN_A_SIDE;
  }
  world.people = [];
  // Nothing to hold but the field.
  world.points = [];
  const spots: number[] = [];
  const startMen: [number, number] = [0, 0];
  for (const side of [0, 1] as const) {
    const [fx, fz] = ahead(side);
    const facing = facingToEnemy(side);
    const [x, z] = [-fx * BATTLE.lineM, -fz * BATTLE.lineM];
    const ids = (side === PLAYER ? setup.player : setup.enemy).map((kind) => {
      const r = spawnRegiment(world, side, kind, x, z, facing);
      if (setup.size === 'huge' && !r.def.engine) {
        const men = r.def.men * BATTLE.huge.men;
        r.files = Math.ceil(men / (Math.ceil(r.def.men / r.def.files) + BATTLE.huge.extraRanks));
        fillRegiment(r, men);
      }
      return r.id;
    });
    battleLineSpots(world, ids, x, z, facing, spots);
    for (let i = 0; i < spots.length; i += 4) {
      const r = world.regiments.find((other) => other.id === spots[i]) as Regiment;
      const at = deploySpot(side, spots[i + 1] as number, spots[i + 2] as number) ?? [x, z];
      standAt(r, at[0], at[1], facing);
      startMen[side] += r.aliveMen;
    }
  }
  return { phase: 'deploy', auto: [false, true], contact: [false, false], ridden: [], routS: [0, 0], startMen, thinkS: 0, secondS: 0 };
}

/** Before the battle: the player's move orders are carried out at once, inside his part of the field; his other orders wait for the signal. */
export function stepDeployment(world: World): void {
  for (const r of world.regiments) {
    if (r.side !== PLAYER) continue;
    if (r.order === 'move') {
      const at = deploySpot(PLAYER, r.destX, r.destZ);
      standAt(r, at?.[0] ?? r.anchorX, at?.[1] ?? r.anchorZ, r.destFacingRad);
    } else dress(r);
  }
}

/** The signal: the armies are let go. */
export function cmdBeginBattle(world: World): CommandResult {
  const b = world.battle;
  if (!b || b.phase !== 'deploy') return 'notThisUnit';
  b.phase = 'fight';
  world.events.push('charge', 0, 0, PLAYER);
  return 'ok';
}

/** Where the middle of some regiments lies. */
const middleOf = (list: readonly Regiment[]): [number, number] => [list.reduce((n, r) => n + r.centreX, 0) / list.length, list.reduce((n, r) => n + r.centreZ, 0) / list.length];

/**
 * The computer's horse does not walk into the pikes: at a run it rides out past the end of the enemy's line, and
 * from there charges what stands behind or beside it (the shooters and guns first). Enemy horse in the way is met.
 */
function rideRound(world: World, b: BattleState, r: Regiment, foes: readonly Regiment[], from: readonly [number, number]): void {
  if (!b.ridden.includes(r.id)) {
    const [ex, ez] = middleOf(foes);
    const d = hypot2(ex - from[0], ez - from[1]) || 1;
    const [fx, fz] = [(ex - from[0]) / d, (ez - from[1]) / d];
    const across = (x: number, z: number): number => (x - ex) * fz - (z - ez) * fx;
    const own = across(r.centreX, r.centreZ);
    // To the wing it stands on; one from the middle of the line by its number.
    const wing = Math.abs(own) > 12 ? Math.sign(own) : r.id % 2 === 0 ? 1 : -1;
    let end = 0;
    for (const f of foes) end = Math.max(end, wing * across(f.centreX, f.centreZ) + f.radiusM);
    const out = wing * (end + BATTLE.wingM);
    const [px, pz] = [ex + fz * out, ez - fx * out];
    const met = foes.some((f) => f.def.cavalry && hypot2(f.centreX - r.centreX, f.centreZ - r.centreZ) < BATTLE.wingM);
    if (!met && !isEngaged(r) && hypot2(px - r.centreX, pz - r.centreZ) > BATTLE.wingM * 0.7 && !isImpassable(px, pz)) {
      if (r.order !== 'move' || hypot2(r.destX - px, r.destZ - pz) > 15) cmdMove(world, r.id, px, pz, null, true);
      return;
    }
    b.ridden.push(r.id);
  }
  const current = r.order === 'attackRegiment' ? foes.find((f) => f.id === r.targetRegimentId) : null;
  if (current && current.state === 'formed') return;
  const target = bestTarget(world, r, MAP.sizeM);
  if (target) cmdAttackRegiment(world, r.id, target.id);
}

const lineSpots: number[] = [];

/** The computer's battle: its guns play first, its line marches up at the pace of the slowest, and near the enemy every regiment picks its man. */
function lead(world: World, b: BattleState, side: 0 | 1): void {
  adjustStances(world, side);
  const army = world.regiments.filter((r) => r.side === side && r.aliveMen > 0 && r.state === 'formed');
  const foes = world.regiments.filter((r) => r.side !== side && r.aliveMen > 0 && !r.shattered);
  if (army.length === 0 || foes.length === 0) return;
  if (!b.contact[side]) {
    b.contact[side] = army.some((r) => foes.some((f) => hypot2(f.centreX - r.centreX, f.centreZ - r.centreZ) < BATTLE.contactM) || r.sinceShotS < AI.thinkIntervalS * 2);
    // Shot at from afar with guns of its own it answers with them; without, it closes.
    if (b.contact[side] && !army.some((r) => foes.some((f) => hypot2(f.centreX - r.centreX, f.centreZ - r.centreZ) < BATTLE.contactM * 1.4))) b.contact[side] = false;
  }
  if (b.contact[side]) {
    // Anywhere on the field: from here on nobody waits for the line.
    const from = middleOf(army);
    for (const r of army) if (r.def.cavalry) rideRound(world, b, r, foes, from);
    const foot = army.filter((r) => !r.def.cavalry);
    if (foot.length > 0) fight(world, foot, MAP.sizeM, false);
    return;
  }
  if (world.timeS < BATTLE.gunsPlayS && army.some((r) => r.def.engine)) return;
  const [x, z] = middleOf(army);
  const [ex, ez] = middleOf(foes);
  const d = hypot2(ex - x, ez - z) || 1;
  const go = Math.max(0, d - BATTLE.marchToM);
  const facing = Math.atan2(ex - x, ez - z);
  battleLineSpots(world, army.map((r) => r.id), x + ((ex - x) / d) * go, z + ((ez - z) / d) * go, facing, lineSpots);
  let pace = Number.POSITIVE_INFINITY;
  for (const r of army) if (!r.def.engine) pace = Math.min(pace, r.def.walkSpeedMs);
  for (let i = 0; i < lineSpots.length; i += 4) {
    const r = army.find((other) => other.id === lineSpots[i]) as Regiment;
    const [tx, tz] = [lineSpots[i + 1] as number, lineSpots[i + 2] as number];
    // Not sent again while it is already on its way there: a new order each second would keep it wheeling.
    if (r.order === 'move' && hypot2(r.destX - tx, r.destZ - tz) < 20) continue;
    cmdMove(world, r.id, tx, tz, facing, false);
    if (!r.def.engine) r.paceCapMs = pace;
  }
}

/** The battle itself, before the regiments move: the computer's orders, and who holds the field. */
export function stepBattle(world: World, b: BattleState, dtSeconds: number): void {
  b.thinkS -= dtSeconds;
  if (b.thinkS <= 0) {
    b.thinkS = AI.thinkIntervalS;
    for (const side of [0, 1] as const) if (b.auto[side]) lead(world, b, side);
  }
  b.secondS -= dtSeconds;
  if (b.secondS > 0 || world.winner !== -1) return;
  b.secondS = 1;
  for (const side of [0, 1] as const) {
    const stands = world.regiments.some((r) => r.side === side && r.aliveMen > 0 && r.state === 'formed');
    b.routS[side] = stands ? 0 : b.routS[side] + 1;
  }
  const lost = b.routS.map((s) => s >= BATTLE.routWinS);
  if (!lost[0] && !lost[1]) return;
  // Both broken at once: the side with more men left has it.
  const left = battleMen(world);
  world.winner = lost[0] && lost[1] ? (left[0] >= left[1] ? PLAYER : COMPUTER) : lost[0] ? COMPUTER : PLAYER;
  world.events.push('gameOver', 0, 0, world.winner);
}

/** Men of each side still in formation. */
export function battleMen(world: World): [number, number] {
  const men: [number, number] = [0, 0];
  for (const r of world.regiments) if (r.aliveMen > 0 && r.state === 'formed') men[r.side as 0 | 1] += r.aliveMen;
  return men;
}

/** Where the player's army stands before the battle, for the camera. */
export function deployMiddle(side: Side): [number, number] {
  const [fx, fz] = ahead(side);
  return [-fx * BATTLE.lineM, -fz * BATTLE.lineM];
}
