import { FORMATION, type SiegeGear, type UnitDef, UNITS, VETERANS } from '../config.ts';
import type { Side, UnitKind } from './types.ts';

// A regiment and its soldiers. Orders go to the regiment; every soldier is an
// agent with a place in the formation. Facing is an angle in radians where 0
// looks along +Z and π/2 along +X, so forward = (sin f, cos f).

export interface Soldier {
  regiment: Regiment;
  alive: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  headingRad: number;
  hp: number;
  /** Place in the formation, counted among the living. */
  slot: number;
  /** Seconds until the next blow or shot. */
  attackCooldownS: number;
  /** Seconds since the last blow was struck (drives the swing animation); large when idle. */
  sinceAttackS: number;
  /** When he was last hurt (world time; for the view's flinch). */
  hurtAtS?: number;
  /** Enemy he is fighting, if any. */
  target: Soldier | null;
  /** Counts down to his next look for an enemy. */
  searchS: number;
  /** Seconds since he fell; meaningful once `alive` is false. */
  deadS: number;
  /** Distance walked, for the step animation. */
  strideM: number;
  /** An enemy wall cell he has walked into this step and will batter; -1 none. */
  wallCell: number;
  /** How high he stands over the ground (m): on a ladder, or on the wall he mans. Absent = on the ground. */
  liftM?: number;
}

/** A regiment's places along its own wall (sim/siege.ts): two men to a cell, in the order of their slots. */
export interface WallPosts {
  cells: number[];
  /** x, z of each man's place. */
  at: number[];
  /** Unit vector from the wall towards its own side, where the steps up are. */
  inX: number;
  inZ: number;
  /** The regiment has come to the wall's foot and its men go up to their places (or stand there). */
  up: boolean;
}

export type OrderKind = 'hold' | 'move' | 'attackRegiment' | 'attackBuilding' | 'bombard' | 'storm' | 'man';
export type RegimentState = 'formed' | 'routing';

/** How a regiment stands: a block of ranks, a wedge for a charge (horse), or open order against arrows. */
export type Formation = 'line' | 'wedge' | 'loose';
/** What it does in its formation: nothing special, a shield wall (those with shields), or a pike wall (pikemen). */
export type Stance = 'normal' | 'shields' | 'pikeWall';

export interface Regiment {
  id: number;
  side: Side;
  kind: UnitKind;
  def: UnitDef;
  soldiers: Soldier[];
  /** Places in the formation (the living, the fallen and those in a tower). */
  initialMen: number;
  /** Men it may be filled up to at its barracks: its kind's strength, or CAMPAIGN.regimentMaxMen in the campaign. */
  maxMen: number;
  aliveMen: number;
  /** The formation's reference point (middle of the front rank) and facing. */
  anchorX: number;
  anchorZ: number;
  facingRad: number;
  /** Speed the anchor moved at during the last step. */
  speedMs: number;
  /** Mean position of the living and the radius that holds them all. */
  centreX: number;
  centreZ: number;
  radiusM: number;
  order: OrderKind;
  destX: number;
  destZ: number;
  destFacingRad: number;
  /** Target of an attackRegiment order. */
  targetRegimentId: number;
  /** Target of an attackBuilding order: the side, and the plot (-1 = the keep). */
  targetSide: Side;
  targetPlot: number;
  /** Target of a bombard order: a point of an enemy wall the shooters batter until it falls. */
  bombardX: number;
  bombardZ: number;
  /** What it carries to an enemy wall, what it is making, the seconds of that left, and those spent at the wall (raising, ramming). */
  gear?: SiegeGear | null;
  gearMaking?: SiegeGear | null;
  gearLeftS?: number;
  wallWorkS?: number;
  /** Its places on its own wall while it mans it (order 'man'). */
  posts?: WallPosts | null;
  morale: number;
  state: RegimentState;
  /** A routing regiment that will never rally. */
  shattered: boolean;
  /** Seconds since any of its men gave or took a blow; small means "in melee". */
  sinceMeleeS: number;
  /** Seconds of charge bonus left. */
  chargeLeftS: number;
  /** Seconds since one of its own men last struck a blow, and since it last moved at charging speed. */
  sinceStrikeS: number;
  sinceChargeSpeedS: number;
  /** The enemy regiment it turns to face while fighting without an attack order; -1 none. */
  threatRegimentId: number;
  /** Enemy regiment its archers are shooting at; -1 none. */
  fireTargetId: number;
  fireSearchS: number;
  /** Seconds since the last man fell; the regiment is dropped a while after the last one. */
  sinceLastDeathS: number;
  /** A move order at the run instead of the march. */
  run: boolean;
  /** 0 fresh … 1 exhausted. */
  fatigue: number;
  /** Mean distance of the men from their places, from the last step. */
  lagM: number;
  /** Times it has broken and run. */
  routCount: number;
  /** The kind it is being re-armed as, and the seconds left; null when it is not. */
  rearmTo: UnitKind | null;
  rearmLeftS: number;
  /** A gun: hitched to its team (true: it may move, not fire), and the seconds left to hitch or unhitch it (0 = not doing so). */
  limbered?: boolean;
  limberLeftS?: number;
  /** A gun: the bearing of what it would fire at (NaN = nothing), for its crew to heave it round to. */
  aimRad?: number;
  /** The tower (its place in the town's list) it is marching to man; -1 none. */
  garrisonPlot: number;
  /** Men in its front rank as ordered (the ranks follow from the men left); the formation and the stance. */
  files: number;
  formation: Formation;
  stance: Stance;
  /** Shooters pick their own targets (true) or shoot only at what they are ordered to. */
  fireAtWill: boolean;
  /** Seconds since an arrow or bolt last struck one of its men. */
  sinceShotS: number;
  /** Foot with firearms fire by ranks: the rank whose turn it is, and the seconds until it may fire. */
  volleyRank?: number;
  volleyWaitS?: number;
  /** Experience: enemies brought down, per man of the regiment as raised (new men dilute it). */
  xp: number;
  /** Marching in a formation of several regiments: no faster than this, so they keep together (0 = own pace). */
  paceCapMs: number;
  /** A way round walls to its goal: way points (x, z pairs), the next one, the goal it leads to, the map's version it was found on, and the clock to the next look. */
  route: number[];
  routeAt: number;
  /** Where the regiment has marched lately (x, z pairs, a point every 2 m, newest last): men cut off from their
   * places by water follow it (over the ford it took) instead of wading into the river. Absent in old saves. */
  trail?: number[];
  /** Seconds its men have been far behind their places without a fight (ARMY.regroupLagM). Absent in old saves. */
  strayS?: number;
  /** Metres the column still marches after its way round is done, so its tail is through before it deploys. */
  columnLeftM?: number;
  /** Standing back from a ford or a gate while another regiment of its side goes through; how long so far, and until when it goes through regardless (it waited its fill). */
  waiting?: boolean;
  waitS?: number;
  queuePushUntilS?: number;
  routeGoalX: number;
  routeGoalZ: number;
  routeVersion: number;
  routeCheckS: number;
  /** Files while it marches in column round walls and through gates (0 = as ordered). */
  marchFiles: number;
  /** Orders given with Shift, carried out one after another once the one in hand is done. */
  queue: QueuedOrder[];
}

/** An order waiting its turn: a march to a point, an attack on a regiment, or on a building (plot -1 = the keep). */
export type QueuedOrder =
  | { kind: 'move'; x: number; z: number; facingRad: number; run: boolean }
  | { kind: 'attackRegiment'; targetId: number }
  | { kind: 'attackBuilding'; side: Side; plot: number };

/** On foot, without a ram to push: it goes over a wall by its side's ladders. */
export function climbs(r: Regiment): boolean {
  return !r.def.cavalry && !r.def.engine && r.gear !== 'ram';
}

/** Up on its own wall, or on the way up to its places there. */
export function isOnWall(r: Regiment): boolean {
  return r.order === 'man' && r.posts?.up === true;
}

/** The place on the wall of the man of this slot, as an index into posts.at / 2; -1 when he has none (he waits below). */
export function postOf(r: Regiment, slot: number): number {
  return isOnWall(r) && slot * 2 < (r.posts as WallPosts).at.length ? slot : -1;
}

/** Heights further apart than this (m) are out of reach of a blow. */
const BLOW_RISE_M = 1.2;

/**
 * True when a blow can pass between two men where they stand: on one level, or one of them up on his own wall and the
 * other at its foot on the inside, where the steps are. From outside nobody below reaches a man on the wall.
 */
export function canStrike(a: Soldier, b: Soldier): boolean {
  const rise = (a.liftM ?? 0) - (b.liftM ?? 0);
  if (Math.abs(rise) < BLOW_RISE_M) return true;
  const high = rise > 0 ? a : b;
  const low = rise > 0 ? b : a;
  const posts = isOnWall(high.regiment) ? high.regiment.posts : null;
  return !!posts && (low.x - high.x) * posts.inX + (low.z - high.z) * posts.inZ > 0;
}

/** Men in the front rank now: as ordered, or fewer while it marches in column. */
export function filesOf(r: Regiment): number {
  const files = r.marchFiles > 0 ? Math.min(r.files, r.marchFiles) : r.files;
  return Math.min(files, Math.max(1, r.aliveMen));
}

/** 0 green, 1 seasoned, 2 veterans. */
export function veteranRank(r: Regiment): number {
  let rank = 0;
  for (const at of VETERANS.ranksAt) if (r.xp >= at) rank++;
  return rank;
}

/** The captain is the regiment's first man; engines have none to lose. */
export function captainOf(r: Regiment): Soldier | null {
  return r.def.engine ? null : (r.soldiers[0] ?? null);
}

/** True when the regiment still has its captain (always, for an engine). */
export function hasCaptain(r: Regiment): boolean {
  return r.def.engine || (r.soldiers[0]?.alive ?? false);
}

export function forwardX(facingRad: number): number {
  return Math.sin(facingRad);
}

export function forwardZ(facingRad: number): number {
  return Math.cos(facingRad);
}

/** The facing that looks from (x, z) towards (toX, toZ). */
export function facingToward(x: number, z: number, toX: number, toZ: number): number {
  return Math.atan2(toX - x, toZ - z);
}

/** Smallest signed difference a − b, in −π…π. */
export function angleDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** A wedge: the point a single rider, each rank behind two wider. Rank of a slot, and its place across. */
function wedgeRank(slot: number): number {
  return Math.floor(Math.sqrt(slot));
}

/** Sideways (in files) and backwards (in ranks) position of a slot. The last, short rank is centred too. */
function slotFile(r: Regiment, slot: number): number {
  // In column even a wedge marches three abreast.
  if (r.formation === 'wedge' && r.marchFiles === 0) {
    const rank = wedgeRank(slot);
    const first = rank * rank;
    const inRank = Math.min(2 * rank + 1, r.aliveMen - first);
    return slot - first - (inRank - 1) / 2;
  }
  const files = filesOf(r);
  const rank = Math.floor(slot / files);
  const inRank = Math.min(files, r.aliveMen - rank * files);
  return slot - rank * files - (inRank - 1) / 2;
}

export function slotRank(r: Regiment, slot: number): number {
  if (r.formation === 'wedge' && r.marchFiles === 0) return wedgeRank(slot);
  return Math.floor(slot / filesOf(r));
}

/** Open order stands the men further apart. */
function spread(r: Regiment): number {
  return r.formation === 'loose' ? FORMATION.looseSpacingFactor : 1;
}

/**
 * World X of a slot for a formation anchored at `anchorX` and facing `facingRad`. Rank 0 is the
 * front; files are centred on the anchor. File axis = (cos f, −sin f), back = −forward.
 */
export function placeX(r: Regiment, slot: number, anchorX: number, facingRad: number): number {
  return anchorX + Math.cos(facingRad) * slotFile(r, slot) * r.def.fileSpacingM * spread(r) - Math.sin(facingRad) * slotRank(r, slot) * r.def.rankSpacingM * spread(r);
}

export function placeZ(r: Regiment, slot: number, anchorZ: number, facingRad: number): number {
  return anchorZ - Math.sin(facingRad) * slotFile(r, slot) * r.def.fileSpacingM * spread(r) - Math.cos(facingRad) * slotRank(r, slot) * r.def.rankSpacingM * spread(r);
}

// A column on the march bends: each rank stands on the way the head has come (the regiment's trail), not on a
// straight line behind it, so the tail follows the head through a ford or a gate instead of swinging into the river.
const SNAKE = { r: null as Regiment | null, slot: -1, ax: 0, az: 0, n: 0, x: 0, z: 0 };

function snakePlace(r: Regiment, slot: number): boolean {
  const trail = r.trail;
  if (r.marchFiles <= 0 || !trail || trail.length < 2) return false;
  if (SNAKE.r === r && SNAKE.slot === slot && SNAKE.ax === r.anchorX && SNAKE.az === r.anchorZ && SNAKE.n === trail.length) return true;
  let left = slotRank(r, slot) * r.def.rankSpacingM * spread(r);
  const across = slotFile(r, slot) * r.def.fileSpacingM * spread(r);
  let px = r.anchorX;
  let pz = r.anchorZ;
  // Backwards along the way; beyond the trail's end, straight on behind it.
  let backX = -forwardX(r.facingRad);
  let backZ = -forwardZ(r.facingRad);
  for (let k = trail.length - 2; k >= 0 && left > 0; k -= 2) {
    const tx = trail[k] as number;
    const tz = trail[k + 1] as number;
    const seg = Math.hypot(tx - px, tz - pz);
    if (seg < 1e-6) continue;
    backX = (tx - px) / seg;
    backZ = (tz - pz) / seg;
    const step = Math.min(seg, left);
    px += backX * step;
    pz += backZ * step;
    left -= step;
  }
  if (left > 0) {
    px += backX * left;
    pz += backZ * left;
  }
  // Across the way: the file axis of a man facing forward (−back).
  SNAKE.x = px - backZ * across;
  SNAKE.z = pz + backX * across;
  SNAKE.r = r;
  SNAKE.slot = slot;
  SNAKE.ax = r.anchorX;
  SNAKE.az = r.anchorZ;
  SNAKE.n = trail.length;
  return true;
}

/** Where a slot is now. */
export function slotX(r: Regiment, slot: number): number {
  return snakePlace(r, slot) ? SNAKE.x : placeX(r, slot, r.anchorX, r.facingRad);
}

export function slotZ(r: Regiment, slot: number): number {
  return snakePlace(r, slot) ? SNAKE.z : placeZ(r, slot, r.anchorZ, r.facingRad);
}

/** Width of the front rank in metres. */
export function frontageM(r: Regiment): number {
  if (r.formation === 'wedge') return 2 * Math.floor(Math.sqrt(Math.max(0, r.aliveMen - 1))) * r.def.fileSpacingM;
  return (filesOf(r) - 1) * r.def.fileSpacingM * spread(r);
}

/** Gives the living their places again, front rank first, after a death or a rally. The captain takes the last place: behind his men. */
export function assignSlots(r: Regiment): void {
  let slot = 0;
  for (let i = 1; i < r.soldiers.length; i++) {
    const s = r.soldiers[i] as Soldier;
    if (s.alive) s.slot = slot++;
  }
  const first = r.soldiers[0];
  if (first?.alive) first.slot = slot;
}

export function createRegiment(id: number, side: Side, kind: UnitKind, x: number, z: number, facingRad: number): Regiment {
  const def = UNITS[kind];
  const r: Regiment = {
    id,
    side,
    kind,
    def,
    soldiers: [],
    initialMen: def.men,
    maxMen: def.men,
    aliveMen: def.men,
    anchorX: x,
    anchorZ: z,
    facingRad,
    speedMs: 0,
    centreX: x,
    centreZ: z,
    radiusM: 1,
    order: 'hold',
    destX: x,
    destZ: z,
    destFacingRad: facingRad,
    targetRegimentId: -1,
    targetSide: side,
    targetPlot: -1,
    bombardX: 0,
    bombardZ: 0,
    morale: def.morale,
    state: 'formed',
    shattered: false,
    sinceMeleeS: 999,
    chargeLeftS: 0,
    sinceStrikeS: 999,
    sinceChargeSpeedS: 999,
    threatRegimentId: -1,
    fireTargetId: -1,
    fireSearchS: 0,
    sinceLastDeathS: 0,
    run: false,
    fatigue: 0,
    lagM: 0,
    routCount: 0,
    rearmTo: null,
    rearmLeftS: 0,
    garrisonPlot: -1,
    files: def.files,
    formation: 'line',
    stance: 'normal',
    fireAtWill: true,
    sinceShotS: 999,
    xp: 0,
    paceCapMs: 0,
    route: [],
    routeAt: 0,
    routeGoalX: x,
    routeGoalZ: z,
    routeVersion: -1,
    routeCheckS: 0,
    marchFiles: 0,
    queue: [],
  };
  for (let i = 0; i < def.men; i++) r.soldiers.push(newSoldier(r, i));
  assignSlots(r);
  for (const s of r.soldiers) {
    s.x = slotX(r, s.slot);
    s.z = slotZ(r, s.slot);
  }
  updateCentre(r);
  return r;
}

/** A fresh man of the regiment's kind, at full health, his place `i` in it. */
export function newSoldier(r: Regiment, i: number): Soldier {
  return {
    regiment: r,
    alive: true,
    x: r.centreX,
    z: r.centreZ,
    vx: 0,
    vz: 0,
    headingRad: r.facingRad,
    hp: r.def.hp,
    slot: i,
    attackCooldownS: (i % 7) * 0.2,
    sinceAttackS: 999,
    target: null,
    searchS: (i % 5) * 0.04,
    deadS: 0,
    strideM: i * 0.37,
    wallCell: -1,
  };
}

/** Recomputes the centroid and bounding radius of the living. */
export function updateCentre(r: Regiment): void {
  if (r.aliveMen === 0) return;
  let sx = 0;
  let sz = 0;
  for (const s of r.soldiers) {
    if (!s.alive) continue;
    sx += s.x;
    sz += s.z;
  }
  r.centreX = sx / r.aliveMen;
  r.centreZ = sz / r.aliveMen;
  let far2 = 0;
  for (const s of r.soldiers) {
    if (!s.alive) continue;
    const d2 = (s.x - r.centreX) ** 2 + (s.z - r.centreZ) ** 2;
    if (d2 > far2) far2 = d2;
  }
  r.radiusM = Math.sqrt(far2) + r.def.bodyRadiusM;
}

/** In melee now or a moment ago. */
export function isEngaged(r: Regiment): boolean {
  return r.sinceMeleeS < 2;
}

export function isArcher(r: Regiment): boolean {
  return r.def.missileRangeM > 0;
}

/** Fills a regiment to `men` (its formation's places grow as needed): the campaign's full regiments, a huge battle's. */
export function fillRegiment(r: Regiment, men: number): void {
  r.maxMen = Math.max(r.maxMen, men);
  while (r.soldiers.length < men) r.soldiers.push(newSoldier(r, r.soldiers.length));
  for (const s of r.soldiers) {
    if (r.aliveMen >= men) break;
    if (s.alive) continue;
    s.alive = true;
    s.hp = r.def.hp;
    s.deadS = 0;
    r.aliveMen += 1;
  }
  r.aliveMen = r.soldiers.filter((s) => s.alive).length;
  r.initialMen = Math.max(r.initialMen, r.soldiers.length);
  assignSlots(r);
}
