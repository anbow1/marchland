import { describe, expect, it } from 'vitest';
import { UNITS, WEATHER } from '../src/config.ts';
import { reachM } from '../src/sim/missiles.ts';
import { cmdMove } from '../src/sim/commands.ts';
import { layRoad, roadCells } from '../src/sim/nav.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { PLAYER } from '../src/sim/types.ts';
import { chargeFactor, millFactor, rangeFactor, reloadFactor, spreadFactor, type WeatherChoice } from '../src/sim/weather.ts';
import { createWorld, spawnRegiment, type World } from '../src/sim/world.ts';
import { run } from './helpers.ts';

const under = (weather?: WeatherChoice, seed = 5): World => createWorld({ seed, difficulty: 'normal', computerPlays: false, weather });

describe('the weather', () => {
  it('is clear unless asked for: nothing is changed and nothing drawn from the game’s random numbers', () => {
    expect(under().weather).toBeNull();
    const world = under('clear');
    expect(reloadFactor(world, true) * spreadFactor(world, false) * chargeFactor(world) * millFactor(world)).toBe(1);
  });

  it('rain shortens the bow and slows the musket, not the other way round; fog blinds both', () => {
    const reach = (weather: WeatherChoice, kind: 'archers' | 'musketeers' | 'cannon'): number => {
      const world = under(weather);
      const r = spawnRegiment(world, PLAYER, kind, 0, 0, 0);
      return reachM(world, r, 0, 0) / UNITS[kind].missileRangeM;
    };
    expect(reach('rain', 'archers')).toBeCloseTo(WEATHER.rain.bowRange);
    expect(reach('rain', 'musketeers')).toBeCloseTo(1);
    expect(reach('fog', 'musketeers')).toBeCloseTo(WEATHER.fog.range);
    expect(reach('fog', 'cannon')).toBeCloseTo(WEATHER.fog.gunRange);
    expect(reloadFactor(under('rain'), true)).toBeCloseTo(WEATHER.rain.powderReload);
    expect(reloadFactor(under('rain'), false)).toBe(1);
    expect(chargeFactor(under('rain'))).toBeCloseTo(WEATHER.rain.charge);
  });

  it('a gale carries arrows downwind and throws them wide', () => {
    const world = under('gale');
    const towards = (sign: number, firearm: boolean): number => rangeFactor(world, firearm, false, 0, 0, sign * WEATHER.windX * 60, sign * WEATHER.windZ * 60);
    expect(towards(1, false)).toBeCloseTo(1 + WEATHER.gale.carry);
    expect(towards(-1, false)).toBeCloseTo(1 - WEATHER.gale.carry);
    expect(towards(1, true)).toBe(1);
    expect(rangeFactor(world, false, false, 0, 0, -WEATHER.windZ * 60, WEATHER.windX * 60)).toBeCloseTo(1);
    expect(spreadFactor(world, false)).toBeCloseTo(WEATHER.gale.spread);
    expect(millFactor(world)).toBeCloseTo(WEATHER.gale.mill);
  });

  it('men march slower through the mud, and on a road as ever', () => {
    const gone = (weather: WeatherChoice, road: boolean): number => {
      const world = under(weather);
      if (road) {
        const cells: number[] = [];
        // Wide enough for the whole regiment abreast.
        for (let z = 20; z <= 60; z += 1) {
          roadCells(world.nav, -70, z, 70, z, cells);
          layRoad(world.nav, cells);
        }
      }
      const r = spawnRegiment(world, PLAYER, 'swordsmen', -50, 40, Math.PI / 2);
      cmdMove(world, r.id, 50, 40, null, false);
      run(world, 25);
      return r.centreX + 50;
    };
    const dry = gone('clear', false);
    expect(gone('rain', false) / dry).toBeLessThan(0.93);
    expect(gone('rain', true) / dry).toBeGreaterThan(0.97);
  });

  it('changes as it will: fair and foul by turns, the same from the same seed, and through a save', () => {
    const watch = (world: World, minutes: number): string[] => {
      const seen: string[] = [];
      for (let s = 0; s < minutes * 60; s += 5) {
        run(world, 5);
        const now = world.weather?.kind ?? 'none';
        if (seen[seen.length - 1] !== now) seen.push(now);
      }
      return seen;
    };
    const one = watch(under('changing', 11), 40);
    expect(one[0]).toBe('clear');
    expect(one.length).toBeGreaterThan(5);
    expect(new Set(one).size).toBeGreaterThan(2);
    const world = under('changing', 11);
    const first = watch(world, 12);
    const again = loadWorld(saveWorld(world));
    const rest = watch(again, 28);
    if (rest[0] === first[first.length - 1]) rest.shift();
    expect([...first, ...rest]).toEqual(one);
  }, 60_000);
});
