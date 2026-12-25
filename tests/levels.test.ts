import { describe, expect, it } from 'vitest';
import { CHAPEL, GREAT, MARKET, PEOPLE, STOREHOUSE, TOWER, WELL } from '../src/config.ts';
import { handlingAt } from '../src/sim/errands.ts';
import { lotPrice } from '../src/sim/commands.ts';
import { cathedralMorale, chapelMorale, createTown, greatFactor, towerPlaces } from '../src/sim/economy.ts';
import { PLAYER } from '../src/sim/types.ts';
import { createWorld } from '../src/sim/world.ts';

// Every building's levels give something: the market's spread, the chapel's and cathedral's heart, the
// well's reach, the tower's places, the town hall's and manufactory's factors.

function town() {
  return createTown(PLAYER, 1);
}

function put(t: ReturnType<typeof town>, kind: 'market' | 'chapel' | 'cathedral' | 'townHall' | 'tower' | 'well' | 'storehouse', level: number) {
  const b = { kind, level, constructionLeftS: 0, ruin: false, x: 0, z: 0, yawRad: 0 } as unknown as NonNullable<(typeof t.plots)[number]>;
  t.plots.push(b);
  return b;
}

describe('building levels', () => {
  it('a storehouse of a higher level loads and unloads its carriers faster', () => {
    const t = town();
    put(t, 'storehouse', 1);
    put(t, 'storehouse', 3);
    const one = t.plots.length - 2;
    const three = t.plots.length - 1;
    expect(handlingAt(t, one)).toBe(PEOPLE.handlingSeconds);
    expect(handlingAt(t, three)).toBeCloseTo(PEOPLE.handlingSeconds * (1 - 2 * STOREHOUSE.handlingPerLevel));
  });

  it('each level of the market narrows the spread between buying and selling', () => {
    const world = createWorld({ seed: 1, difficulty: 'normal', computerPlays: false });
    let spread = Infinity;
    for (let level = 1; level <= MARKET.buyShareByLevel.length; level++) {
      const s = lotPrice(world, 'iron', true, level) - lotPrice(world, 'iron', false, level);
      expect(s).toBeLessThan(spread);
      expect(lotPrice(world, 'iron', true, level)).toBeGreaterThan(lotPrice(world, 'iron', false, level));
      spread = s;
    }
  });

  it('a chapel and a cathedral give more heart a level; a tower holds more men', () => {
    const t = town();
    expect(chapelMorale(t)).toBe(0);
    put(t, 'chapel', 3);
    expect(chapelMorale(t)).toBe(CHAPEL.morale + 2 * CHAPEL.perLevel);
    t.great = { cathedral: true, townHall: true, manufactory: false, cathedralLevel: 2, townHallLevel: 3, manufactoryLevel: 0 };
    expect(cathedralMorale(t)).toBe(GREAT.cathedralMorale + GREAT.cathedralMoralePerLevel);
    expect(greatFactor(t, 'house')).toBeCloseTo(GREAT.townHallGoldFactor + 2 * GREAT.townHallGoldPerLevel);
    expect(towerPlaces(put(t, 'tower', 1))).toBe(TOWER.maxGarrison);
    expect(towerPlaces(put(t, 'tower', 3))).toBe(TOWER.maxGarrison + 2 * TOWER.garrisonPerLevel);
    expect(WELL.reachPerLevelM).toBeGreaterThan(0);
  });
});
