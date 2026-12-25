import { describe, expect, it } from 'vitest';
import { FIRE, TOWN } from '../src/config.ts';
import { strikeBuilding } from '../src/sim/combat.ts';
import { type Building, buildingMaxHp, startBuilding } from '../src/sim/economy.ts';
import { fireFight, isBurning, setAlight } from '../src/sim/fires.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { type BuildingKind, COMPUTER, PLAYER } from '../src/sim/types.ts';
import type { WeatherChoice } from '../src/sim/weather.ts';
import { createWorld, spawnRegiment, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

const X = -60;
const Z = 60;
/** A world with nothing standing near (X, Z). */
const field = (weather?: WeatherChoice, seed = 3): World => createWorld({ seed, difficulty: 'normal', computerPlays: false, weather });

/** A finished building of the player's `i`, `j` squares from (X, Z). */
function put(world: World, kind: BuildingKind, i = 0, j = 0): Building {
  const town = world.towns[PLAYER];
  town.stock.gold = town.stock.wood = town.stock.stone = town.stock.planks = 5000;
  const at = { x: X + i * TOWN.gridM, z: Z + j * TOWN.gridM };
  const b = town.plots[startBuilding(town, kind, { ...at, yawRad: 0, spotX: at.x, spotZ: at.z, strips: [] })] as Building;
  b.constructionLeftS = 0;
  b.matDelivered = b.matTotal;
  return b;
}
const stands = (world: World, b: Building): boolean => world.towns[PLAYER].plots.includes(b);

describe('fires', () => {
  it('a house beaten below half its strength catches, and burns down with nobody to save it', () => {
    const world = field();
    const b = put(world, 'house');
    const plot = world.towns[PLAYER].plots.indexOf(b);
    const full = buildingMaxHp('house', 1);
    strikeBuilding(world, PLAYER, plot, full * 0.4);
    run(world, 3);
    expect(isBurning(b)).toBe(false);
    strikeBuilding(world, PLAYER, plot, full * 0.2);
    run(world, 3);
    expect(isBurning(b)).toBe(true);
    expect(fireFight(world, PLAYER, b)).toBe('none');
    const took = runUntil(world, 200, () => !stands(world, b));
    console.log(`a house at 40% burns down in ${took.toFixed(0)} s`);
    expect(took).toBeGreaterThan(40);
    expect(took).toBeLessThan(120);
  });

  it('a well in reach puts it out and the house is mended in time; not while the enemy stands beside it', () => {
    const world = field();
    const b = put(world, 'house');
    put(world, 'well', 2, 0);
    setAlight(world, PLAYER, b);
    b.fire = 1;
    const took = runUntil(world, 200, () => !isBurning(b));
    console.log(`a blaze with a well by it is out in ${took.toFixed(0)} s, the house at ${Math.round((100 * b.hp) / buildingMaxHp('house', 1))}%`);
    expect(stands(world, b)).toBe(true);
    expect(took).toBeLessThan(90);
    const left = b.hp;
    run(world, FIRE.mendAfterS + 60);
    expect(b.hp).toBeGreaterThan(left * 1.1);

    const held = field();
    const doomed = put(held, 'house');
    put(held, 'well', 2, 0);
    spawnRegiment(held, COMPUTER, 'pikemen', X, Z + 14, Math.PI);
    setAlight(held, PLAYER, doomed);
    run(held, 2);
    expect(fireFight(held, PLAYER, doomed)).toBe('enemy');
    expect(runUntil(held, 260, () => !stands(held, doomed))).toBeLessThan(260);
  });

  it('stone does not burn, and rain puts fires out', () => {
    const world = field();
    expect(setAlight(world, PLAYER, put(world, 'tower'))).toBe(false);
    const wet = field('rain');
    const b = put(wet, 'house');
    setAlight(wet, PLAYER, b);
    b.fire = 1;
    expect(fireFight(wet, PLAYER, b)).toBe('rain');
    expect(runUntil(wet, 60, () => !isBurning(b))).toBeLessThan(50);
  });

  it('leaps to the neighbours: sometimes in still air, mostly in a gale, seldom past a well', () => {
    // A row of three down the wind, the first alight; how many of the other two are lost or burning in the end.
    const lost = (weather: WeatherChoice, well: boolean): number => {
      let n = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const world = field(weather, seed);
        const row = [put(world, 'house'), put(world, 'house', 0, 1), put(world, 'house', 0, 2)];
        if (well) put(world, 'well', 1, 1);
        setAlight(world, PLAYER, row[0] as Building);
        run(world, 150);
        for (const b of row.slice(1)) if (!stands(world, b) || isBurning(b) || b.hp < buildingMaxHp('house', 1)) n++;
      }
      return n;
    };
    const still = lost('clear', false);
    const gale = lost('gale', false);
    const guarded = lost('clear', true);
    console.log(`of 24 neighbours touched by the fire: ${still} in still air, ${gale} in a gale, ${guarded} with a well`);
    expect(gale).toBeGreaterThan(still);
    expect(guarded).toBeLessThan(still);
    expect(still).toBeLessThan(20);
  }, 60_000);

  it('goes through a save', () => {
    const world = field();
    const b = put(world, 'house');
    setAlight(world, PLAYER, b);
    run(world, 5);
    const again = loadWorld(saveWorld(world));
    expect(again.towns[PLAYER].plots.find((p) => p && p.fire)?.fire).toBeCloseTo(b.fire as number);
  });
});
