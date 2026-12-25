import { HAPPENINGS, UNITS } from '../config.ts';
import { Rng } from '../core/rng.ts';
import { setAlight } from './fires.ts';
import { facingToEnemy, rallyX, rallyZ, townX, townZ } from './terrain.ts';
import { isBuilt, type Town } from './economy.ts';
import type { UnitKind } from './types.ts';
import { menAlive, spawnRegiment, type World } from './world.ts';

// What befalls the land now and then (config HAPPENINGS), every town at once and alike: a good harvest, a fair,
// wandering masters, a sickness, volunteers at the keep, a dry spell with sparks on the thatch. It is told when it
// comes, and the chip at the top shows what it does and how long it lasts.

export const HAPPENING_KINDS = ['harvest', 'fair', 'masters', 'sickness', 'volunteers', 'sparks'] as const;
export type HappeningKind = (typeof HAPPENING_KINDS)[number];

export interface Happening {
  /** What is on now, and for how much longer (s); null between them. */
  kind: HappeningKind | null;
  leftS: number;
  /** What came last: never the same twice running. */
  last: HappeningKind | null;
  nextS: number;
  rng: Rng;
}

export function createHappening(seed: number): Happening {
  const rng = new Rng((seed ^ 0x6c078965) >>> 0);
  return { kind: null, leftS: 0, last: null, nextS: rng.range(...HAPPENINGS.firstS), rng };
}

const isOn = (world: World, kind: HappeningKind): boolean => world.happening?.kind === kind;

/** How fast corn and vines grow, workshops work, and whether newcomers come, as factors. */
export const cropFactor = (world: World): number => (isOn(world, 'harvest') ? HAPPENINGS.harvestGrowth : 1);
export const workFactor = (world: World): number => (isOn(world, 'masters') ? HAPPENINGS.mastersWork : isOn(world, 'sickness') ? HAPPENINGS.sicknessWork : 1);
export const newcomersCome = (world: World): boolean => !isOn(world, 'sickness');

/** The market's shares while a fair is on: of a good's value, for buying or selling. Never so good that buying to sell pays. */
export function fairShare(world: World, share: number, buying: boolean): number {
  if (!isOn(world, 'fair')) return share;
  return buying ? Math.max(HAPPENINGS.fairBuyLeast, share * HAPPENINGS.fairBuy) : Math.min(HAPPENINGS.fairSellMost, share * HAPPENINGS.fairSell);
}

/** A regiment for nothing between the keep and the rally point, if the army has room for it. */
function raiseVolunteers(world: World, town: Town): void {
  const kind: UnitKind = HAPPENINGS.volunteers;
  if (menAlive(world, town.side) + UNITS[kind].men > town.armyCap) return;
  const r = spawnRegiment(world, town.side, kind, (townX(town.side) + rallyX(town.side)) / 2, (townZ(town.side) + rallyZ(town.side)) / 2, facingToEnemy(town.side));
  town.underArms += r.aliveMen;
}

function begin(world: World, h: Happening, kind: HappeningKind): void {
  h.kind = kind;
  h.last = kind;
  h.leftS = HAPPENINGS.lastsS[kind];
  world.events.push('happened', 0, 0, 0);
  for (const town of world.towns) {
    if (town.absent) continue;
    if (kind === 'volunteers') raiseVolunteers(world, town);
    if (kind === 'sparks') {
      // One roof in each town, never the only building of its kind that a poor town lives by: a house or a workshop of several.
      const roofs = town.plots.filter((b) => b !== null && isBuilt(b) && !b.ruin && town.plots.filter((o) => o?.kind === b.kind).length > 1);
      const b = roofs[Math.floor(h.rng.next() * roofs.length)];
      if (b) setAlight(world, town.side, b);
    }
  }
}

/** Once a second. Events 'happened' and 'happeningOver'. */
export function stepHappening(world: World, h: Happening, dtSeconds: number): void {
  if (h.kind !== null) {
    h.leftS -= dtSeconds;
    if (h.leftS > 0) return;
    h.kind = null;
    h.nextS = world.timeS + h.rng.range(...HAPPENINGS.everyS);
    world.events.push('happeningOver', 0, 0, 0);
    return;
  }
  if (world.timeS < h.nextS) return;
  const kinds = HAPPENING_KINDS.filter((k) => k !== h.last && (k !== 'sparks' || (world.weather?.kind !== 'rain' && world.timeS > HAPPENINGS.sparksAfterS)));
  begin(world, h, kinds[Math.floor(h.rng.next() * kinds.length)] as HappeningKind);
}
