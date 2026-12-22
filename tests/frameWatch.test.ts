import { describe, expect, it } from 'vitest';
import { FrameWatch } from '../src/render/perf.ts';

describe('the watch over slow frames', () => {
  it('speaks up only for a whole run of slow frames, and leaves gaps out', () => {
    const watch = new FrameWatch(45, 10);
    for (let i = 0; i < 9; i++) expect(watch.add(60)).toBe(false);
    expect(watch.add(60)).toBe(true);
    for (let i = 0; i < 10; i++) expect(watch.add(16)).toBe(false);
    // A hidden tab for five seconds is not a slow frame.
    expect(watch.add(5000)).toBe(false);
    for (let i = 0; i < 10; i++) expect(watch.add(30)).toBe(false);
  });
});
