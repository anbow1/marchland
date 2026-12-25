import { describe, expect, it } from 'vitest';
import { FramePace } from '../src/core/loop.ts';
import { FrameGovernor } from '../src/render/perf.ts';

/** Pictures drawn in ten seconds on a display of so many beats a second, and the gaps between them (ms). */
function play(pace: FramePace, displayHz: number, seconds = 10): { drawn: number; gaps: number[] } {
  const gaps: number[] = [];
  let last = -1;
  let drawn = 0;
  for (let beat = 0; beat < displayHz * seconds; beat++) {
    // Beats are never quite even.
    const now = 1000 + (beat * 1000) / displayHz + 0.3 * Math.sin(beat * 7.3);
    if (!pace.due(now)) continue;
    drawn++;
    if (last >= 0) gaps.push(now - last);
    last = now;
  }
  return { drawn, gaps };
}

describe('the limit on frames', () => {
  it('draws on every beat without one, and when the display is no faster than the limit', () => {
    for (const [limit, hz] of [[0, 60], [0, 144], [60, 60], [120, 60], [120, 120]] as const) {
      const pace = new FramePace();
      pace.maxFps = limit;
      expect(play(pace, hz).drawn, `${limit} on ${hz}`).toBe(hz * 10);
      expect(pace.onTimeS, `${limit} on ${hz}`).toBe(0);
    }
  });

  it('holds the pictures to it on average, evenly', () => {
    for (const [limit, hz] of [[30, 60], [30, 144], [60, 120], [60, 144], [60, 165], [60, 75], [120, 144], [120, 240]] as const) {
      const pace = new FramePace();
      pace.maxFps = limit;
      const { drawn, gaps } = play(pace, hz);
      expect(Math.abs(drawn - limit * 10), `${limit} on ${hz}: ${drawn}`).toBeLessThanOrEqual(2);
      // Never two in the place of one, never a gap longer than what counts as the limit's own.
      const settled = gaps.slice(hz);
      expect(Math.max(...settled), `${limit} on ${hz}`).toBeLessThan(pace.onTimeS * 1000 + 0.7);
      expect(Math.min(...settled)).toBeGreaterThan(1000 / limit - 1000 / hz - 0.7);
    }
  });

  it('goes on evenly after a hidden window, without a burst', () => {
    const pace = new FramePace();
    pace.maxFps = 30;
    play(pace, 60, 1);
    let drawn = 0;
    for (let beat = 0; beat < 60; beat++) if (pace.due(60_000 + (beat * 1000) / 60)) drawn++;
    expect(drawn).toBeLessThanOrEqual(31);
  });
});

describe('the governor under a limit', () => {
  const steps = [{ scale: 1 }, { scale: 0.8 }, { scale: 0.6 }];
  const after = (frameS: number, onTimeS: number): number => {
    const governor = new FrameGovernor(steps, () => undefined);
    governor.onTimeS = onTimeS;
    for (let t = 0; t < 20; t += frameS) governor.update(frameS);
    return governor.level;
  };

  it('does not take the limit for slowness, but still sees a slow device', () => {
    const pace = new FramePace();
    pace.maxFps = 30;
    play(pace, 60);
    expect(after(1 / 30, pace.onTimeS)).toBe(0);
    // Without the limit's word a thirtieth of a second is slow (and lowering the picture is tried).
    const tried: number[] = [];
    const governor = new FrameGovernor(steps, (_step, level) => tried.push(level));
    for (let t = 0; t < 5; t += 1 / 30) governor.update(1 / 30);
    expect(tried.length).toBeGreaterThan(0);
    // Half the limit's rate: slow with it too.
    const slow = new FrameGovernor(steps, (_step, level) => tried.push(level));
    slow.onTimeS = pace.onTimeS;
    tried.length = 0;
    for (let t = 0; t < 5; t += 1 / 15) slow.update(1 / 15);
    expect(tried.length).toBeGreaterThan(0);
  });
});
