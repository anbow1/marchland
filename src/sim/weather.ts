import { WEATHER } from '../config.ts';
import { hypot2 } from '../core/hypot.ts';
import { Rng } from '../core/rng.ts';
import { isRoad } from './nav.ts';
import type { World } from './world.ts';

// The weather over the whole map and what it does (config WEATHER), the same to both sides: rain wets bowstrings and
// powder, softens the ground off the roads and takes the edge off a charge; fog hides a mark until it is near; a gale
// throws arrows wide, carries them farther downwind and turns the mills. It comes on and goes over in `comesOnS`, and
// so does all it does. It draws from random numbers of its own, so a game under a clear sky plays exactly as before.

export type WeatherKind = 'clear' | 'rain' | 'fog' | 'gale';
/** What a game is played in: a sky that changes as it will, or one held to its end. */
export type WeatherChoice = 'changing' | WeatherKind;
export const WEATHER_CHOICES = ['changing', 'clear', 'rain', 'fog', 'gale'] as const satisfies readonly WeatherChoice[];

export interface Weather {
  kind: WeatherKind;
  /** 0 when it has not come on yet, 1 at its full. */
  strength: number;
  /** True while it comes on or stays; false as it goes over. */
  on: boolean;
  /** Game seconds at which it turns next (Infinity: it never does). */
  turnsS: number;
  rng: Rng;
}

export function createWeather(choice: WeatherChoice, seed: number, battle = false): Weather | null {
  if (choice === 'clear') return null;
  const rng = new Rng((seed ^ 0x5bd1e995) >>> 0);
  if (choice !== 'changing') return { kind: choice, strength: 1, on: true, turnsS: Number.POSITIVE_INFINITY, rng };
  return { kind: 'clear', strength: 0, on: false, turnsS: battle ? rng.range(...WEATHER.firstInBattleS) : rng.range(...WEATHER.firstS), rng };
}

/** Once a second. Event 'weatherTurned' when something comes on, and when it begins to clear. */
export function stepWeather(world: World, w: Weather, dtSeconds: number): void {
  if (world.timeS >= w.turnsS) {
    if (w.on) {
      w.on = false;
      w.turnsS = world.timeS + w.rng.range(...WEATHER.clearS);
    } else {
      const roll = w.rng.next() * (WEATHER.odds.rain + WEATHER.odds.fog + WEATHER.odds.gale);
      w.kind = roll < WEATHER.odds.rain ? 'rain' : roll < WEATHER.odds.rain + WEATHER.odds.fog ? 'fog' : 'gale';
      w.strength = 0;
      w.on = true;
      w.turnsS = world.timeS + w.rng.range(...WEATHER.foulS);
    }
    world.events.push('weatherTurned', 0, 0, 0);
  }
  if (w.kind === 'clear') return;
  w.strength = Math.min(1, Math.max(0, w.strength + ((w.on ? 1 : -1) * dtSeconds) / WEATHER.comesOnS));
  if (w.strength === 0 && !w.on) w.kind = 'clear';
}

/** How strong a kind of weather is now, 0–1. */
export function strengthOf(world: World, kind: WeatherKind): number {
  const w = world.weather;
  return w && w.kind === kind ? w.strength : 0;
}

const lerp = (to: number, strength: number): number => 1 + (to - 1) * strength;

/** How far shot carries, as a factor: from (x, z) towards (toX, toZ). A gun's ball minds only the fog. */
export function rangeFactor(world: World, firearm: boolean, engine: boolean, x: number, z: number, toX: number, toZ: number): number {
  const w = world.weather;
  if (!w || w.strength === 0) return 1;
  if (w.kind === 'fog') return lerp(engine ? WEATHER.fog.gunRange : WEATHER.fog.range, w.strength);
  if (firearm || engine) return 1;
  if (w.kind === 'rain') return lerp(WEATHER.rain.bowRange, w.strength);
  if (w.kind !== 'gale') return 1;
  const d = hypot2(toX - x, toZ - z);
  const along = d < 0.1 ? 0 : ((toX - x) * WEATHER.windX + (toZ - z) * WEATHER.windZ) / d;
  return 1 + WEATHER.gale.carry * along * w.strength;
}

/** How wide of the mark shot goes, as a factor. */
export function spreadFactor(world: World, firearm: boolean): number {
  const w = world.weather;
  if (!w || w.strength === 0) return 1;
  if (w.kind === 'fog') return lerp(WEATHER.fog.spread, w.strength);
  if (firearm) return 1;
  return w.kind === 'rain' ? lerp(WEATHER.rain.bowSpread, w.strength) : w.kind === 'gale' ? lerp(WEATHER.gale.spread, w.strength) : 1;
}

/** How long firearms and guns take to load, as a factor: damp powder. */
export function reloadFactor(world: World, powder: boolean): number {
  return powder ? lerp(WEATHER.rain.powderReload, strengthOf(world, 'rain')) : 1;
}

/** Soldiers off the roads in the rain: mud. */
export function mudFactor(world: World, cavalry: boolean, engine: boolean, x: number, z: number): number {
  const rain = strengthOf(world, 'rain');
  if (rain === 0 || isRoad(world.nav, x, z)) return 1;
  return lerp(engine ? WEATHER.rain.engineMarch : cavalry ? WEATHER.rain.horseMarch : WEATHER.rain.footMarch, rain);
}

/** What a charge is worth on wet ground. */
export function chargeFactor(world: World): number {
  return lerp(WEATHER.rain.charge, strengthOf(world, 'rain'));
}

/** How fast a windmill grinds. */
export function millFactor(world: World): number {
  return lerp(WEATHER.gale.mill, strengthOf(world, 'gale'));
}
