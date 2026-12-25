// The player's settings, kept in the browser between games: how loud the game is, whether the map
// moves when the mouse touches the screen's edge, and the time of day. Storage may be missing (private windows): the
// defaults stand then.

import { WEATHER_CHOICES, type WeatherChoice } from '../sim/weather.ts';
import type { Goal } from '../sim/world.ts';
import { type Quality, qualityOf } from '../render/quality.ts';
import { LIGHT_CHOICES, type LightChoice } from '../render/daylight.ts';

export interface Settings {
  volume: number;
  /** The land's own sounds and the music, 0 to 1, under the volume. */
  ambience: number;
  music: number;
  edgeScroll: boolean;
  /** The graphics preset last chosen in the menu on this device (null: none chosen yet). */
  quality: Quality | null;
  /** Pictures a second at most; 0 as many as the display shows. */
  maxFps: number;
  /** The time of day the picture shows: passing with the game, or held at one. */
  light: LightChoice;
  /** What the last skirmish was played for. */
  goal: Goal;
  /** And the weather it was played in. */
  weather: WeatherChoice;
  /** Whether caravans came and things befell the land. */
  happenings: boolean;
}

/** The limits on pictures a second the menu offers (0: none). */
export const FPS_LIMITS: readonly number[] = [0, 30, 60, 120];

const KEY = 'marchland.settings';
const DEFAULTS: Settings = { volume: 0.6, ambience: 0.6, music: 0.6, edgeScroll: true, quality: null, maxFps: 0, light: 'passing', goal: 'keep', weather: 'changing', happenings: true };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    const kept = raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) } : { ...DEFAULTS };
    kept.quality = qualityOf(kept.quality);
    if (!FPS_LIMITS.includes(kept.maxFps)) kept.maxFps = DEFAULTS.maxFps;
    if (!LIGHT_CHOICES.includes(kept.light)) kept.light = DEFAULTS.light;
    if (typeof kept.happenings !== 'boolean') kept.happenings = DEFAULTS.happenings;
    if (!WEATHER_CHOICES.includes(kept.weather)) kept.weather = DEFAULTS.weather;
    if (kept.goal !== 'land') kept.goal = 'keep';
    return kept;
  } catch {
    return { ...DEFAULTS };
  }
}

export function storeSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Nowhere to keep them: they last this game.
  }
}

const SAVE_KEY = 'marchland.save';

/** The saved game's text, or null. */
export function readSave(): string | null {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

/** Keeps a saved game; false when the browser would not take it. */
export function writeSave(text: string): boolean {
  try {
    localStorage.setItem(SAVE_KEY, text);
    return true;
  } catch {
    return false;
  }
}
