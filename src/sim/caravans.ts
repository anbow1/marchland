import { CARAVAN, MAP, POINTS } from '../config.ts';
import { hypot2 } from '../core/hypot.ts';
import { Rng } from '../core/rng.ts';
import { findRoute, speedFactorAt } from './nav.ts';
import { isImpassable, isWater, pointX, pointZ, SIDES, townX, townZ } from './terrain.ts';
import type { ResourceId, Side } from './types.ts';
import type { World } from './world.ts';

// The merchants' caravan (config CARAVAN): every few minutes three laden wagons come in at the edge of the field and
// go through its middle from place to place and out again, as far from one keep as from the other. The first side to
// stand a regiment by them, with no enemy near, takes them under its guard: they turn for its keep, and what they carry
// is its own when they are there. They go on without an escort, and the enemy can take them back on the way. Nobody
// fights the merchants themselves.

export interface Caravan {
  x: number;
  z: number;
  yawRad: number;
  /** Whose guard they are under; -1 their own. */
  owner: Side | -1;
  /** The side taking them now (-1 none), and its seconds beside them so far. */
  taker: Side | -1;
  progressS: number;
  /** What they carry. */
  cargo: Partial<Record<ResourceId, number>>;
  /** Where they still mean to go, in order (x, z pairs), and the way to the first of them. */
  stops: number[];
  way: number[];
  /** They rest, or look for a way, this much longer. */
  restS: number;
  /** Where they have come along, newest first, a point every CARAVAN.trailM: the wagons behind the first stand on it. */
  trail: number[];
  goneM: number;
  moving: boolean;
}

export interface Trade {
  /** Game seconds at which the next one sets out. */
  nextS: number;
  rng: Rng;
  caravan: Caravan | null;
}

export function createTrade(seed: number): Trade {
  const rng = new Rng((seed ^ 0x2545f491) >>> 0);
  return { nextS: rng.range(...CARAVAN.firstS), rng, caravan: null };
}

const wayOut = new Float32Array(256);
/** A side no wall or gate belongs to: they all stop the merchants on their own. */
const NOBODYS = 9;

/** From a place in the middle straight out from the centre, as far as wagons can go. */
function edgeBeyond(x: number, z: number): [number, number] {
  const d = Math.max(1, hypot2(x, z));
  let ex = x;
  let ez = z;
  for (let m = 4; m < MAP.halfM; m += 4) {
    const nx = x + (x / d) * m;
    const nz = z + (z / d) * m;
    if (Math.max(Math.abs(nx), Math.abs(nz)) > MAP.halfM - 8 || isImpassable(nx, nz) || isWater(nx, nz)) break;
    ex = nx;
    ez = nz;
  }
  return [ex, ez];
}

function setOut(world: World, trade: Trade): void {
  const rng = trade.rng;
  const places = [...POINTS.list.entries()].sort((a, b) => a[1].sideM - b[1].sideM).map(([i, p]): [number, number] => [pointX(i, p.sideM), pointZ(i, p.sideM)]);
  // With three towns the places lie round the middle: they begin at any of them.
  if (SIDES.length === 3) for (let k = Math.floor(rng.next() * 3); k > 0; k--) places.push(places.shift() as [number, number]);
  if (rng.next() < 0.5) places.reverse();
  const from = edgeBeyond(...(places[0] as [number, number]));
  const to = edgeBeyond(...(places[places.length - 1] as [number, number]));
  const goods = CARAVAN.goods[Math.floor(rng.next() * CARAVAN.goods.length)] as Partial<Record<ResourceId, number>>;
  // The longer the game, the richer the trade.
  const rich = 1 + Math.min(1, world.timeS / CARAVAN.richAfterS);
  const cargo: Partial<Record<ResourceId, number>> = { gold: Math.round((CARAVAN.gold * rich) / 10) * 10 };
  for (const id of Object.keys(goods) as ResourceId[]) cargo[id] = Math.round((goods[id] ?? 0) * rich);
  trade.caravan = { x: from[0], z: from[1], yawRad: Math.atan2(-from[0], -from[1]), owner: -1, taker: -1, progressS: 0, cargo, stops: [...places.flat(), ...to], way: [], restS: 0, trail: [], goneM: 0, moving: false };
  world.events.push('caravanCame', from[0], from[1], 0);
}

/** Sides with a formed regiment beside it, and sides with any men about. */
function beside(world: World, c: Caravan): { by: Side[]; near: Side[] } {
  const by: Side[] = [];
  const near: Side[] = [];
  for (const r of world.regiments) {
    if (r.aliveMen === 0) continue;
    const d = hypot2(r.centreX - c.x, r.centreZ - c.z);
    if (d < CARAVAN.clearM + r.radiusM && !near.includes(r.side) && r.state === 'formed') near.push(r.side);
    if (d < CARAVAN.takeM + r.radiusM && !by.includes(r.side) && r.state === 'formed') by.push(r.side);
  }
  return { by, near };
}

/** The way to its next stop, round water and walls; its owner's gates are open to it. False when there is none. */
function findWay(world: World, c: Caravan): boolean {
  const [tx, tz] = [c.stops[0] as number, c.stops[1] as number];
  // Found as a regiment's is (it reaches across the whole map, where a townsman's search gives up).
  const n = findRoute(world.nav, c.owner === -1 ? NOBODYS : c.owner, c.x, c.z, tx, tz, wayOut);
  c.way = Array.from(wayOut.subarray(0, n * 2));
  return n > 0;
}

function arrive(world: World, trade: Trade, c: Caravan): void {
  if (c.owner !== -1) {
    const stock = world.towns[c.owner].stock;
    for (const id of Object.keys(c.cargo) as ResourceId[]) stock[id] += c.cargo[id] ?? 0;
    world.events.push('caravanIn', c.x, c.z, c.owner);
  } else world.events.push('caravanGone', c.x, c.z, 0);
  trade.caravan = null;
  trade.nextS = world.timeS + trade.rng.range(...CARAVAN.everyS);
}

/** Once a second: who takes it. Events 'caravanTaken' and, with it at home, 'caravanIn'. */
export function stepTrade(world: World, trade: Trade, dtSeconds: number): void {
  const c = trade.caravan;
  if (!c) {
    if (world.timeS >= trade.nextS) setOut(world, trade);
    return;
  }
  if (c.owner !== -1 && world.towns[c.owner].absent) c.owner = -1;
  const { by, near } = beside(world, c);
  const side = by.length === 1 && near.every((s) => s === by[0]) ? (by[0] as Side) : -1;
  if (side === -1 || side === c.owner) {
    c.taker = -1;
    c.progressS = 0;
  } else {
    if (c.taker !== side) c.progressS = 0;
    c.taker = side;
    c.progressS += dtSeconds;
    if (c.progressS >= CARAVAN.takeS) {
      c.owner = side;
      c.taker = -1;
      c.progressS = 0;
      c.stops = [townX(side), townZ(side)];
      c.way = [];
      c.restS = 0;
      world.events.push('caravanTaken', c.x, c.z, side);
    }
  }
  // Two sides about them, or one laying hands on them: the merchants stand and wait how it ends.
  c.moving = c.taker === -1 && near.length < 2 && c.restS <= 0;
  if (c.restS > 0) c.restS -= dtSeconds;
  else if (c.way.length === 0 && c.stops.length > 0 && !findWay(world, c)) {
    // No way there (a wall right across it): the next stop, and home from wherever the walls let them.
    if (c.owner !== -1 && hypot2(c.x - townX(c.owner), c.z - townZ(c.owner)) < CARAVAN.homeM * 5) return arrive(world, trade, c);
    if (c.owner === -1) c.stops.splice(0, 2);
    if (c.stops.length === 0) return arrive(world, trade, c);
    c.restS = 5;
  }
}

/** Every step: the wagons roll. */
export function stepCaravan(world: World, trade: Trade, dtSeconds: number): void {
  const c = trade.caravan;
  if (!c || !c.moving || c.way.length === 0) return;
  let left = CARAVAN.paceMs * speedFactorAt(world.nav, c.x, c.z) * dtSeconds;
  if (c.owner !== -1 && hypot2(c.x - townX(c.owner), c.z - townZ(c.owner)) < CARAVAN.homeM) return arrive(world, trade, c);
  while (left > 0 && c.way.length > 0) {
    const dx = (c.way[0] as number) - c.x;
    const dz = (c.way[1] as number) - c.z;
    const d = hypot2(dx, dz);
    if (d <= left) {
      c.way.splice(0, 2);
      c.x += dx;
      c.z += dz;
    } else {
      c.x += (dx / d) * left;
      c.z += (dz / d) * left;
      // Wagons turn slowly.
      const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - c.yawRad), Math.cos(Math.atan2(dx, dz) - c.yawRad));
      c.yawRad += Math.max(-1, Math.min(1, turn)) * Math.min(1, dtSeconds * 2.5);
    }
    const gone = Math.min(d, left);
    left -= gone;
    c.goneM += gone;
  }
  const lx = c.trail[0] ?? Number.POSITIVE_INFINITY;
  const lz = c.trail[1] ?? 0;
  if (hypot2(c.x - lx, c.z - lz) >= CARAVAN.trailM) {
    c.trail.unshift(c.x, c.z);
    c.trail.length = Math.min(c.trail.length, 2 * Math.ceil((CARAVAN.wagons * CARAVAN.gapM) / CARAVAN.trailM + 2));
  }
  if (c.way.length > 0) return;
  c.stops.splice(0, 2);
  if (c.stops.length === 0) return arrive(world, trade, c);
  c.restS = CARAVAN.restS;
}

/** Where the k-th wagon stands (0 the first): written into `out`; false while it has not come in yet. */
export function wagonAt(c: Caravan, k: number, out: { x: number; z: number; yawRad: number }): boolean {
  out.x = c.x;
  out.z = c.z;
  out.yawRad = c.yawRad;
  let behind = k * CARAVAN.gapM;
  if (behind === 0) return true;
  let px = c.x;
  let pz = c.z;
  for (let i = 0; i + 1 < c.trail.length; i += 2) {
    const x = c.trail[i] as number;
    const z = c.trail[i + 1] as number;
    const d = hypot2(px - x, pz - z);
    if (d >= behind) {
      const t = behind / d;
      out.x = px + (x - px) * t;
      out.z = pz + (z - pz) * t;
      out.yawRad = Math.atan2(px - x, pz - z);
      return true;
    }
    behind -= d;
    px = x;
    pz = z;
  }
  return false;
}
