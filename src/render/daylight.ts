// The hours of the day as light: where the sun stands, how strong and what colour it and the sky are, and how the
// picture is exposed for them. Plain numbers, no renderer: lighting.ts turns them into uniforms, so the light can move
// on while people play. The afternoon at four is the light every material was tuned in; the other hours are set
// against it, so that land and houses stay readable at each.

export interface LightPreset {
  /** Sun direction (at night the moon's): azimuth clockwise from north (−Z), elevation above the horizon. */
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  /** Illuminance of the sun on a surface facing it, and of the sky on level ground. */
  sunIlluminanceLux: number;
  skyIlluminanceLux: number;
  /** Linear-sRGB tints of the sun's light, the zenith and the horizon. */
  sunTint: readonly [number, number, number];
  zenithTint: readonly [number, number, number];
  horizonTint: readonly [number, number, number];
  ev100: number;
  /** Haze: share of light scattered in per metre of air (a clear day sees 15–20 km: about 0.0002). */
  hazePerM: number;
  /** How bright windows and fires stand out: 1 by day. */
  lamps: number;
}

// A clear late afternoon in early autumn: the sun 30° up and warm, long shadows that model every
// roof and rank. Lighting sheet: clear noon 100 000 lx, golden hour 12 000 lx; at 30° the direct beam
// is about two thirds of noon. A bright hazy sky with broken cloud adds nearly half of that on level
// ground, which is what keeps the shaded side of a house readable. Sun about
// 4500 K, zenith 10 000 K. EV100 a stop and a third under the sunny-16 value (15): scanned grass and thatch are dark
// things (they reflect a tenth to a fifth), and at 14.3 the middle of the picture sat at 60 of 255, an evening, not an
// afternoon; here it is about 95. The haze is that of a clear day (visibility about 12 km).
export const AFTERNOON: LightPreset = {
  sunAzimuthDeg: 236,
  sunElevationDeg: 30,
  sunIlluminanceLux: 68_000,
  skyIlluminanceLux: 28_000,
  sunTint: [1, 0.9, 0.74],
  zenithTint: [0.3, 0.48, 1],
  horizonTint: [0.74, 0.84, 1],
  ev100: 13.65,
  hazePerM: 0.00024,
  lamps: 1,
};

type Tint = readonly [number, number, number];
const at = (sunAzimuthDeg: number, sunElevationDeg: number, sunIlluminanceLux: number, skyIlluminanceLux: number, sunTint: Tint, zenithTint: Tint, horizonTint: Tint, ev100: number, hazePerM: number, lamps: number): LightPreset => ({ sunAzimuthDeg, sunElevationDeg, sunIlluminanceLux, skyIlluminanceLux, sunTint, zenithTint, horizonTint, ev100, hazePerM, lamps });

// The sun never stands lower than 13° here: below that its shadows run out of the shadow map and every ripple of the
// ground throws one. The nights are moonlit and lit for play, not for truth (a full moon gives 0.3 lx).
/** Between these hours the sun is the light; outside them the moon. Both are all but dark where they change over. */
const DAWN_H = 5.2;
const DUSK_H = 20.7;
const BLUE_ZENITH: Tint = [0.24, 0.38, 0.95];
const BLUE_HORIZON: Tint = [0.62, 0.66, 0.95];
const DAY_HOURS: readonly (readonly [number, LightPreset])[] = [
  [DAWN_H, at(82, 13, 20, 1_600, [1, 0.6, 0.4], BLUE_ZENITH, BLUE_HORIZON, 9.35, 0.0005, 1.9)],
  [6, at(91, 13, 5_000, 6_500, [1, 0.62, 0.38], [0.32, 0.46, 0.98], [1, 0.82, 0.7], 11.3, 0.0008, 1.5)],
  [7.5, at(107, 19, 38_000, 18_000, [1, 0.78, 0.54], [0.33, 0.49, 1], [0.93, 0.87, 0.84], 12.75, 0.0006, 1.1)],
  [10, at(138, 37, 80_000, 26_000, [1, 0.92, 0.79], [0.29, 0.48, 1], [0.76, 0.85, 1], 13.88, 0.0003, 1)],
  [13, at(188, 50, 95_000, 29_000, [1, 0.96, 0.88], [0.27, 0.46, 1], [0.72, 0.84, 1], 14.25, 0.0002, 1)],
  [16, AFTERNOON],
  [18.5, at(264, 14, 26_000, 13_500, [1, 0.72, 0.46], [0.33, 0.46, 1], [0.9, 0.8, 0.78], 12.1, 0.00036, 1.35)],
  [19.6, at(274, 13, 3_000, 4_800, [1, 0.58, 0.34], [0.28, 0.4, 0.96], [0.86, 0.7, 0.74], 10.75, 0.00038, 1.7)],
  [DUSK_H, at(284, 13, 20, 1_600, [1, 0.5, 0.3], BLUE_ZENITH, BLUE_HORIZON, 9.35, 0.0004, 1.9)],
];
const MOON: Tint = [0.7, 0.82, 1];
const NIGHT_ZENITH: Tint = [0.26, 0.38, 0.82];
const NIGHT_HORIZON: Tint = [0.5, 0.6, 0.88];
/** The same for the night, its hours running on past 24. */
const NIGHT_HOURS: readonly (readonly [number, LightPreset])[] = [
  [DUSK_H, at(140, 40, 5, 1_600, MOON, BLUE_ZENITH, BLUE_HORIZON, 9.35, 0.0004, 1.9)],
  [22, at(150, 42, 900, 900, MOON, NIGHT_ZENITH, NIGHT_HORIZON, 8.9, 0.0004, 1.9)],
  [28, at(195, 42, 900, 900, MOON, NIGHT_ZENITH, NIGHT_HORIZON, 8.9, 0.0005, 1.9)],
  [24 + DAWN_H, at(205, 40, 5, 1_600, MOON, BLUE_ZENITH, BLUE_HORIZON, 9.35, 0.0005, 1.9)],
];

/** The sky's weather as the light has it: 0–1 how closed the cloud is, and 0–1 how thick a mist lies. */
export interface SkyWeather {
  overcast: number;
  mist: number;
}
export const CLEAR: SkyWeather = { overcast: 0, mist: 0 };

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Light grows by shares, not by lux: from 20 to 20 000 it passes 630 half-way. */
const mixLog = (a: number, b: number, t: number): number => a * (b / a) ** t;
const mixTint = (a: Tint, b: Tint, t: number): Tint => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

const GREY_SKY: Tint = [0.76, 0.82, 0.92];

/** The light at an hour of the day (0–24) in a weather. */
export function lightAt(hour: number, weather: SkyWeather = CLEAR): LightPreset {
  const h = ((hour % 24) + 24) % 24;
  const day = h >= DAWN_H && h <= DUSK_H;
  const list = day ? DAY_HOURS : NIGHT_HOURS;
  const t0 = day || h > DUSK_H ? h : h + 24;
  let k = 0;
  while (k + 2 < list.length && t0 > (list[k + 1] as (typeof list)[number])[0]) k++;
  const [ha, a] = list[k] as (typeof list)[number];
  const [hb, b] = list[k + 1] as (typeof list)[number];
  const t = Math.min(1, Math.max(0, (t0 - ha) / (hb - ha)));
  const o = weather.overcast;
  // Closed cloud keeps the sun off and greys the sky; the eye opens a little for it.
  return {
    sunAzimuthDeg: mix(a.sunAzimuthDeg, b.sunAzimuthDeg, t),
    sunElevationDeg: mix(a.sunElevationDeg, b.sunElevationDeg, t),
    sunIlluminanceLux: mixLog(a.sunIlluminanceLux, b.sunIlluminanceLux, t) * (1 - 0.86 * o),
    skyIlluminanceLux: mixLog(a.skyIlluminanceLux, b.skyIlluminanceLux, t) * (1 - 0.2 * o),
    sunTint: mixTint(a.sunTint, b.sunTint, t),
    zenithTint: mixTint(mixTint(a.zenithTint, b.zenithTint, t), GREY_SKY, 0.8 * o),
    horizonTint: mixTint(mixTint(a.horizonTint, b.horizonTint, t), GREY_SKY, 0.7 * o),
    ev100: mix(a.ev100, b.ev100, t) - 0.9 * o,
    hazePerM: mix(a.hazePerM, b.hazePerM, t) + 0.0003 * o + 0.0045 * weather.mist,
    lamps: mix(a.lamps, b.lamps, t) + 0.25 * o,
  };
}

// ---- the clock -------------------------------------------------------------

/** What the player may choose in the settings: the hours pass, or it stays one of them. */
export const LIGHT_CHOICES = ['passing', 'morning', 'noon', 'afternoon', 'evening', 'night'] as const;
export type LightChoice = (typeof LIGHT_CHOICES)[number];
const FIXED_HOUR: Record<Exclude<LightChoice, 'passing'>, number> = { morning: 7.6, noon: 12.5, afternoon: 16, evening: 18.6, night: 24 };

/** A day from dawn to dusk takes this long at normal speed, and the night after it: short, for it is harder to see in (minutes of the game). */
const DAYLIGHT_MIN = 45;
const NIGHT_MIN = 4;

/** The hour of the day `timeS` into a game that began at `startHour`. */
export function hourAt(timeS: number, startHour: number): number {
  const perMinDay = (DUSK_H - DAWN_H) / DAYLIGHT_MIN;
  const nightH = 24 - (DUSK_H - DAWN_H);
  const round = DAYLIGHT_MIN + NIGHT_MIN;
  // Minutes since dawn: the game's start is taken to be by day.
  const m = ((startHour - DAWN_H) / perMinDay + timeS / 60) % round;
  const h = m <= DAYLIGHT_MIN ? DAWN_H + m * perMinDay : DUSK_H + ((m - DAYLIGHT_MIN) / NIGHT_MIN) * nightH;
  return h % 24;
}

/** A town is founded in the morning. */
export const FOUNDING_HOUR = 8.5;
/** The missions' hours, in their order: each has its own. */
export const MISSION_HOURS: readonly number[] = [15, 9, 11, 7.5, 13, 16.5];
/** A quick battle's, one of these by its seed. */
export const BATTLE_HOURS: readonly number[] = [7.5, 10, 13, 16, 18];

/** The hour it is: the one chosen, or as the day passes. */
export function hourOf(choice: LightChoice, timeS: number, startHour: number): number {
  return choice === 'passing' ? hourAt(timeS, startHour) : FIXED_HOUR[choice];
}
