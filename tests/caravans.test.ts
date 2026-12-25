import { describe, expect, it } from 'vitest';
import { CARAVAN, HAPPENINGS } from '../src/config.ts';
import { type Caravan, wagonAt } from '../src/sim/caravans.ts';
import { cmdMove, lotPrice } from '../src/sim/commands.ts';
import { cropFactor, HAPPENING_KINDS, stepHappening, workFactor } from '../src/sim/happenings.ts';
import { isBurning } from '../src/sim/fires.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { isWater, SIDES, townX, townZ } from '../src/sim/terrain.ts';
import { COMPUTER, PLAYER } from '../src/sim/types.ts';
import { createWorld, menAlive, spawnRegiment, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

/** In the water, and not just a wheel's breadth over the bank. */
const deep = (x: number, z: number): boolean => [0, 1, 2, 3, 4, 5, 6, 7].every((a) => isWater(x + Math.cos((a * Math.PI) / 4), z + Math.sin((a * Math.PI) / 4)));

/** A game whose first caravan has just come, with nobody else about. */
function onTheRoad(seed = 4): { world: World; c: Caravan } {
  const world = createWorld({ seed, difficulty: 'normal', computerPlays: false, happenings: true });
  world.happening = null;
  if (world.trade) world.trade.nextS = 1;
  run(world, 3);
  const c = world.trade?.caravan;
  if (!c) throw new Error('no caravan');
  return { world, c };
}

describe('the merchants', () => {
  it('stay away from a game that did not ask for them', () => {
    const world = createWorld({ seed: 4, difficulty: 'normal', computerPlays: false });
    expect(world.trade).toBeNull();
    expect(world.happening).toBeNull();
  });

  it('cross the field through its middle and leave, dry and one behind another, if nobody comes', () => {
    const { world, c } = onTheRoad();
    let nearest = Number.POSITIVE_INFINITY;
    let wet = 0;
    let rests = 0;
    let left = c.stops.length;
    const at = { x: 0, z: 0, yawRad: 0 };
    const took = runUntil(world, 900, () => {
      if (world.trade?.caravan !== c) return true;
      if (c.stops.length < left) {
        // Rested at a place, not passed over for want of a way.
        if (c.restS > 10) rests++;
        left = c.stops.length;
      }
      if (world.stepCount % 30 === 0) {
        nearest = Math.min(nearest, Math.hypot(c.x, c.z));
        for (let k = 0; k < CARAVAN.wagons; k++) if (wagonAt(c, k, at) && deep(at.x, at.z)) wet++;
      }
      return false;
    });
    console.log(`the caravan crossed in ${took.toFixed(0)} s, passing ${nearest.toFixed(0)} m from the middle`);
    expect(took).toBeLessThan(700);
    // With three towns they go round the middle, from place to place.
    expect(nearest).toBeLessThan(SIDES.length === 3 ? 90 : 15);
    expect(rests).toBe(3);
    expect(wet).toBe(0);
    expect(world.towns.every((t) => t.stock.gold === world.towns[0].stock.gold)).toBe(true);
  }, 60_000);

  it('go to the keep of the side that stands by them, and their goods are its own there', () => {
    const { world, c } = onTheRoad();
    const r = spawnRegiment(world, PLAYER, 'pikemen', c.x, c.z, 0);
    expect(runUntil(world, 20, () => c.owner === PLAYER)).toBeLessThan(12);
    cmdMove(world, r.id, r.centreX, r.centreZ, null, false);
    const stock = world.towns[PLAYER].stock;
    const before = { ...stock };
    const good = (Object.keys(c.cargo) as (keyof typeof stock)[]).find((id) => id !== 'gold') as keyof typeof stock;
    const took = runUntil(world, 600, () => world.trade?.caravan !== c);
    console.log(`taken at the edge, home in ${took.toFixed(0)} s with ${JSON.stringify(c.cargo)}`);
    expect(took).toBeLessThan(400);
    expect(stock[good]).toBeGreaterThanOrEqual(before[good] + (c.cargo[good] ?? 0) - 1);
    expect(world.trade?.nextS).toBeGreaterThan(world.timeS + CARAVAN.everyS[0] - 5);
  }, 60_000);

  it('can be won back on the way; and stand while two sides are about them', () => {
    const { world, c } = onTheRoad();
    c.owner = PLAYER;
    c.stops = [townX(PLAYER), townZ(PLAYER)];
    c.way = [];
    run(world, 20);
    const mine = spawnRegiment(world, PLAYER, 'pikemen', c.x + 6, c.z, 0);
    spawnRegiment(world, COMPUTER, 'pikemen', c.x - 14, c.z, 0);
    run(world, 2);
    const x = c.x;
    run(world, 1);
    expect(c.owner).toBe(PLAYER);
    expect(Math.abs(c.x - x)).toBeLessThan(0.1);
    world.regiments.splice(world.regiments.indexOf(mine), 1);
    expect(runUntil(world, 20, () => c.owner === COMPUTER)).toBeLessThan(15);
    const again = loadWorld(saveWorld(world));
    expect(again.trade?.caravan?.owner).toBe(COMPUTER);
    run(again, 5);
  });

  it('draw the computer: it sends a regiment from home and brings them in', () => {
    const world = createWorld({ seed: 7, difficulty: 'normal', computerPlays: true, happenings: true });
    world.happening = null;
    world.towns[PLAYER].stock.bread = 500;
    for (const kind of ['swordsmen', 'pikemen', 'lightCavalry'] as const) spawnRegiment(world, COMPUTER, kind, townX(COMPUTER) * 0.8, townZ(COMPUTER) * 0.8, 0);
    // Its next wave wants more men than it has: this army is at home.
    for (const ai of world.ais) ai.wave = 20;
    if (world.trade) world.trade.nextS = 5;
    run(world, 8);
    const c = world.trade?.caravan;
    if (!c) throw new Error('no caravan');
    const took = runUntil(world, 420, () => c.owner !== -1);
    console.log(`the computer takes them after ${took.toFixed(0)} s`);
    expect(took).toBeLessThan(420);
  }, 60_000);
});

describe('what befalls the land', () => {
  it('comes to every town alike, one thing at a time and never the same twice running', () => {
    const world = createWorld({ seed: 9, difficulty: 'normal', computerPlays: false, happenings: true });
    world.trade = null;
    const h = world.happening;
    if (!h) throw new Error('nothing');
    const seen: string[] = [];
    // Its own clock run on by itself: the rest of the world need not walk all those hours.
    for (let s = 0; s < 4 * 3600; s++) {
      world.timeS += 1;
      const before = h.kind;
      stepHappening(world, h, 1);
      if (h.kind && !before) seen.push(h.kind);
      world.regiments.length = 0;
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(new Set(seen).size).toBe(HAPPENING_KINDS.length);
  });

  it('does what it says while it lasts, and no longer', () => {
    const world = createWorld({ seed: 9, difficulty: 'normal', computerPlays: false, happenings: true });
    const h = world.happening;
    if (!h) throw new Error('nothing');
    const sell = lotPrice(world, 'iron', false);
    const buy = lotPrice(world, 'iron', true);
    h.kind = 'fair';
    expect(lotPrice(world, 'iron', false)).toBeGreaterThan(sell);
    expect(lotPrice(world, 'iron', true)).toBeLessThan(buy);
    for (let level = 1; level <= 5; level++) expect(lotPrice(world, 'iron', true, level)).toBeGreaterThan(lotPrice(world, 'iron', false, level));
    h.kind = 'harvest';
    expect(cropFactor(world)).toBe(HAPPENINGS.harvestGrowth);
    h.kind = 'sickness';
    h.leftS = 3;
    expect(workFactor(world)).toBe(HAPPENINGS.sicknessWork);
    run(world, 5);
    expect(h.kind).toBeNull();
    expect(workFactor(world)).toBe(1);
  });

  it('volunteers come to both keeps; sparks never take the only building of its kind', () => {
    const world = createWorld({ seed: 9, difficulty: 'normal', computerPlays: false, happenings: true });
    const h = world.happening;
    if (!h) throw new Error('nothing');
    const men = [menAlive(world, PLAYER), menAlive(world, COMPUTER)];
    h.nextS = 0;
    for (let tries = 0; tries < 200 && h.kind !== 'volunteers'; tries++) {
      h.kind = null;
      h.last = null;
      stepHappening(world, h, 1);
    }
    expect(menAlive(world, PLAYER)).toBeGreaterThan(men[0] as number);
    expect(menAlive(world, COMPUTER) - (men[1] as number)).toBe(menAlive(world, PLAYER) - (men[0] as number));
    for (const town of world.towns) for (const b of town.plots) if (b && isBurning(b)) expect(town.plots.filter((o) => o?.kind === b.kind).length).toBeGreaterThan(1);
  });
});
