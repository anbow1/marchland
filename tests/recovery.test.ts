import { describe, expect, it } from 'vitest';
import { planAfterLoss } from '../src/ui/recovery.ts';

const MINUTE = 60_000;
const NOW = 1_000 * MINUTE;

describe('what to do when the device takes the graphics away', () => {
  it('comes back with the same graphics after one loss, and remembers it', () => {
    expect(planAfterLoss([], NOW, 'high')).toEqual({ losses: [NOW], quality: 'high', stop: false });
  });

  it('comes back lighter after three losses in ten minutes, and counts anew', () => {
    const recent = [NOW - 8 * MINUTE, NOW - 2 * MINUTE];
    expect(planAfterLoss(recent, NOW, 'ultra')).toEqual({ losses: [], quality: 'high', stop: false });
    expect(planAfterLoss(recent, NOW, 'high')).toEqual({ losses: [], quality: 'low', stop: false });
    expect(planAfterLoss(recent, NOW, 'low')).toEqual({ losses: [], quality: 'minimal', stop: false });
  });

  it('forgets old losses', () => {
    const plan = planAfterLoss([NOW - 60 * MINUTE, NOW - 11 * MINUTE], NOW, 'high');
    expect(plan).toEqual({ losses: [NOW], quality: 'high', stop: false });
  });

  it('stops reloading when even the lightest graphics keep failing', () => {
    expect(planAfterLoss([NOW - 2 * MINUTE, NOW - MINUTE], NOW, 'minimal').stop).toBe(true);
  });
});
