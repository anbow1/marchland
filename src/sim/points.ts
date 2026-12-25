import { POINTS, REIGN } from '../config.ts';
import { hypot2 } from '../core/hypot.ts';
import { pointX, pointZ } from './terrain.ts';
import { RESOURCE_IDS, type Side } from './types.ts';
import type { World } from './world.ts';

// The places in the middle (config POINTS): who holds each, who is taking it and how far along, and the
// goods each brings its holder. A regiment standing by a place, formed and with no enemy near, takes it
// in POINTS.holdS; two sides there at once and nobody gains ground. The holder keeps it until the other
// side takes it, whether or not anyone stays.

export type PointKind = (typeof POINTS.list)[number]['kind'];

export interface Point {
  kind: PointKind;
  x: number;
  z: number;
  /** Who holds it; -1 nobody. */
  owner: Side | -1;
  /** The side taking it now (-1 none) and its seconds of standing there so far. */
  taker: Side | -1;
  progressS: number;
  /** Goods owed to the holder, by good: paid in whole units. */
  owed: Record<string, number>;
}

export function createPoints(): Point[] {
  return POINTS.list.map((p, i) => ({ kind: p.kind, x: pointX(i, p.sideM), z: pointZ(i, p.sideM), owner: -1, taker: -1, progressS: 0, owed: {} }));
}

/** Played for the land (config REIGN): how long each side has reigned in all, and who reigns now (-1 nobody). */
export interface Reign {
  s: [number, number, number];
  lord: Side | -1;
}

export function createReign(): Reign {
  return { s: [0, 0, 0], lord: -1 };
}

/** The side that holds enough of the places to reign, or -1. */
export function lordOf(points: readonly Point[]): Side | -1 {
  for (const side of [0, 1, 2] as const) if (points.filter((p) => p.owner === side).length >= REIGN.places) return side;
  return -1;
}

/**
 * One step of the reign: the lord's clock runs. Returns the side that has reigned long enough to win, or -1. Events for
 * the messages: 'reignBegun' (a side begins, or begins again), 'reignEnded', 'reignNear' (REIGN.warnLeftS).
 */
export function stepReign(world: World, reign: Reign, dtSeconds: number): Side | -1 {
  const lord = lordOf(world.points);
  if (lord !== reign.lord) {
    if (lord !== -1) world.events.push('reignBegun', 0, 0, lord);
    else if (reign.lord !== -1) world.events.push('reignEnded', 0, 0, reign.lord);
    reign.lord = lord;
  }
  if (lord === -1) return -1;
  const before = REIGN.seconds - reign.s[lord];
  reign.s[lord] += dtSeconds * (world.points.every((p) => p.owner === lord) ? REIGN.allRate : 1);
  const left = REIGN.seconds - reign.s[lord];
  if (left <= 0) return lord;
  if (REIGN.warnLeftS.some((at) => before > at && left <= at)) world.events.push('reignNear', 0, 0, lord);
  return -1;
}

/** Which sides have a formed regiment by the point, and which have any regiment within reach of it. */
function presence(world: World, p: Point): { by: [boolean, boolean, boolean]; near: [boolean, boolean, boolean] } {
  const by: [boolean, boolean, boolean] = [false, false, false];
  const near: [boolean, boolean, boolean] = [false, false, false];
  for (const r of world.regiments) {
    if (r.aliveMen === 0) continue;
    const d = hypot2(r.centreX - p.x, r.centreZ - p.z);
    if (d < POINTS.clearM + r.radiusM) near[r.side] = true;
    if (d < POINTS.radiusM + r.radiusM * 0.5 && r.state === 'formed') by[r.side] = true;
  }
  return { by, near };
}

/** One step of the places: taking, and the goods they bring. Events 'pointTaken' for the view and messages. */
export function stepPoints(world: World, dtSeconds: number): void {
  for (const p of world.points) {
    const { by, near } = presence(world, p);
    // Exactly one side by it and no enemy near: that side gains ground; anything else stops the taking.
    const side: Side | -1 = by[0] && !near[1] && !near[2] ? 0 : by[1] && !near[0] && !near[2] ? 1 : by[2] && !near[0] && !near[1] ? 2 : -1;
    if (side === -1 || side === p.owner) {
      p.taker = -1;
      p.progressS = 0;
    } else {
      if (p.taker !== side) {
        p.taker = side;
        p.progressS = 0;
      }
      p.progressS += dtSeconds;
      if (p.progressS >= POINTS.holdS) {
        p.owner = side;
        p.taker = -1;
        p.progressS = 0;
        p.owed = {};
        world.events.push('pointTaken', p.x, p.z, side);
      }
    }
    if (p.owner === -1) continue;
    const def = POINTS.list.find((d) => d.kind === p.kind) as (typeof POINTS.list)[number];
    const stock = world.towns[p.owner].stock;
    for (const id of RESOURCE_IDS) {
      const perMinute = (def.perMinute as Partial<Record<string, number>>)[id] ?? 0;
      if (perMinute <= 0) continue;
      const owed = (p.owed[id] ?? 0) + (perMinute / 60) * dtSeconds;
      const whole = Math.floor(owed);
      stock[id] += whole;
      p.owed[id] = owed - whole;
    }
  }
}
