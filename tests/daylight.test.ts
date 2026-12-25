import { describe, expect, it } from 'vitest';
import { AFTERNOON, hourAt, hourOf, lightAt } from '../src/render/daylight.ts';

describe('the hours of the day', () => {
  it('four in the afternoon is the light the materials were tuned in', () => {
    const l = lightAt(16);
    expect(l.sunElevationDeg).toBeCloseTo(AFTERNOON.sunElevationDeg);
    expect(l.ev100).toBeCloseTo(AFTERNOON.ev100);
    expect(l.sunIlluminanceLux).toBeCloseTo(AFTERNOON.sunIlluminanceLux, 0);
  });

  it('never jumps: as the picture shows it, each hundredth of an hour is close to the last', () => {
    // What a sheet of white paper on the ground sends to the eye (exposed), from the sun and from the sky.
    const seen = (h: number): { sun: number; sky: number; az: number } => {
      const l = lightAt(h);
      const k = 1 / (1.2 * 2 ** l.ev100);
      return { sun: l.sunIlluminanceLux * k * Math.sin((l.sunElevationDeg * Math.PI) / 180), sky: l.skyIlluminanceLux * k, az: l.sunAzimuthDeg };
    };
    let last = seen(0);
    for (let h = 0.01; h <= 24.005; h += 0.01) {
      const now = seen(h);
      expect(Math.abs(now.sun - last.sun), `sun at ${h.toFixed(2)}`).toBeLessThan(0.12);
      expect(Math.abs(now.sky - last.sky), `sky at ${h.toFixed(2)}`).toBeLessThan(0.05);
      // The sun gives way to the moon, across the sky, only when neither throws a shadow anyone can see.
      if (Math.abs(now.az - last.az) > 1) expect(Math.max(now.sun, last.sun), `hand-over at ${h.toFixed(2)}`).toBeLessThan(0.02);
      last = now;
    }
  });

  it('passes with the game, most of it by day, and stands still when a time is chosen', () => {
    expect(hourAt(0, 8.5)).toBeCloseTo(8.5);
    let dark = 0;
    for (let min = 0; min < 98; min++) {
      const h = hourAt(min * 60, 8.5);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(24);
      if (h < 5.2 || h > 20.7) dark++;
    }
    expect(dark).toBeGreaterThan(5);
    expect(dark).toBeLessThan(11);
    expect(hourOf('evening', 0, 8.5)).toBe(hourOf('evening', 5000, 8.5));
  });

  it('closed cloud takes the sun, not the sight', () => {
    const clear = lightAt(12);
    const grey = lightAt(12, { overcast: 1, mist: 0 });
    expect(grey.sunIlluminanceLux).toBeLessThan(clear.sunIlluminanceLux * 0.2);
    expect(grey.skyIlluminanceLux).toBeGreaterThan(clear.skyIlluminanceLux * 0.7);
    expect(lightAt(12, { overcast: 0, mist: 1 }).hazePerM).toBeGreaterThan(clear.hazePerM * 10);
  });
});
