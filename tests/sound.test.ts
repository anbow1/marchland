// The music written out (src/ui/music.ts): the tunes add up, and the minstrels play, rest, and break off for a battle.
// The browser's audio is stood in for by a stub that only keeps the clock and what was started when.

import { describe, expect, it } from 'vitest';
import { type Mood, Music, notesOf, PIECES } from '../src/ui/music.ts';

/** An audio context that sounds nothing: every node takes every call, and `started` keeps the times notes begin. */
function silence(): { ctx: BaseAudioContext & { currentTime: number }; started: number[] } {
  const started: number[] = [];
  const param = (): unknown => new Proxy({ value: 0 }, { get: (t, k) => (k === 'value' ? t.value : () => undefined) });
  const node = (): Record<string, unknown> => {
    const n: Record<string, unknown> = {};
    for (const p of ['gain', 'frequency', 'detune', 'Q', 'pan', 'playbackRate']) n[p] = param();
    n['connect'] = (to: unknown) => to;
    n['start'] = (at: number) => started.push(at);
    n['stop'] = () => undefined;
    return n;
  };
  const ctx = {
    currentTime: 0,
    sampleRate: 8000,
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createConvolver: node,
    createBufferSource: node,
  };
  return { ctx: ctx as unknown as BaseAudioContext & { currentTime: number }, started };
}

describe('the music', () => {
  it('every bar of every tune is exactly as long as its measure', () => {
    for (const p of PIECES) {
      for (const tune of [p.a, p.b]) {
        for (const [bar] of tune.bars) expect(notesOf(bar).reduce((n, [, beats]) => n + beats, 0), `${p.name}: ${bar}`).toBe(p.beats);
      }
      for (const b of [...p.pluck, ...p.drum.map(([beat]) => beat)]) expect(b).toBeLessThan(p.beats);
    }
  });

  it('there is something to play by day, by night and in a battle', () => {
    for (const mood of ['day', 'night', 'battle'] satisfies Mood[]) expect(PIECES.some((p) => p.moods.includes(mood))).toBe(true);
  });

  it('they play a piece, rest so that the land is heard, and play another', () => {
    const { ctx, started } = silence();
    const music = new Music(ctx, ctx.createGain(), () => 0.5, 5);
    const heard: (string | null)[] = [];
    let ahead = 0;
    for (; ctx.currentTime < 420; ctx.currentTime += 0.25) {
      const before = started.length;
      music.update('day');
      for (const at of started.slice(before)) ahead = Math.max(ahead, at - ctx.currentTime);
      if (heard.at(-1) !== music.playing) heard.push(music.playing);
    }
    // Silence first, then a piece, a rest, and the other piece.
    expect(heard[0]).toBeNull();
    expect(heard[2]).toBeNull();
    expect(new Set([heard[1], heard[3]])).toEqual(new Set(['At the ford', 'Market dance']));
    // Never written far ahead: a battle must be able to break in.
    expect(ahead).toBeLessThan(6);
    const gaps = started.sort((a, b) => a - b).map((at, i, all) => at - (all[i - 1] ?? 0));
    expect(Math.max(...gaps.slice(1))).toBeGreaterThan(20);
  });

  it('a battle breaks in within two seconds, and the peace after it begins with silence', () => {
    const { ctx } = silence();
    const music = new Music(ctx, ctx.createGain(), () => 0.5, 0);
    const until = (mood: Mood, s: number): void => {
      for (const end = ctx.currentTime + s; ctx.currentTime < end; ctx.currentTime += 0.25) music.update(mood);
    };
    until('day', 10);
    expect(music.playing).not.toBeNull();
    until('battle', 2);
    expect(music.playing).toBe('The banners go forward');
    until('day', 5);
    expect(music.playing).toBeNull();
    until('day', 10);
    expect(['At the ford', 'Market dance']).toContain(music.playing);
  });

  it('a page that slept does not play all it missed at once', () => {
    const { ctx, started } = silence();
    const music = new Music(ctx, ctx.createGain(), () => 0.5, 0);
    music.update('day');
    ctx.currentTime = 40;
    started.length = 0;
    music.update('day');
    expect(Math.min(...started)).toBeGreaterThan(39.9);
  });
});
