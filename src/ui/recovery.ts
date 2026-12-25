import { QUALITIES, type Quality } from '../render/quality.ts';

// The graphics lost in play. A tablet short of memory (an iPad above all, on coming back from another app)
// takes the picture's GPU context away; nothing in the renderer survives that, and the view stays black.
// So the game is kept, the page is loaded again and the game goes on where it stood. A device that loses
// the picture again and again is given lighter graphics, and on the lightest the reloading stops with a
// message, not a loop. After Żelazna Kurtyna's recovery on the same iPad.

const KEPT_KEY = 'marchland.recovery';
const LOSSES_KEY = 'marchland.losses';
/** This many losses within this time (ms) mean the graphics are too much for the device. */
const LOSSES_LIMIT = 3;
const LOSSES_WITHIN_MS = 10 * 60_000;

/** The camera's view when the picture was lost. */
export interface KeptView {
  targetX: number;
  targetZ: number;
  distanceM: number;
  yawRad: number;
  tiltRad: number;
}

/** What to do after a loss: the graphics to come back with, or `stop` when even the lightest keep failing. */
export interface LossPlan {
  /** The losses to remember (ms), this one with them; forgotten once lighter graphics are tried. */
  losses: number[];
  quality: Quality;
  stop: boolean;
}

export function planAfterLoss(earlier: readonly number[], nowMs: number, quality: Quality): LossPlan {
  const losses = [...earlier.filter((t) => nowMs - t < LOSSES_WITHIN_MS && t <= nowMs), nowMs];
  if (losses.length < LOSSES_LIMIT) return { losses, quality, stop: false };
  if (quality === 'minimal') return { losses: [], quality, stop: true };
  return { losses: [], quality: QUALITIES[QUALITIES.indexOf(quality) + 1] ?? 'minimal', stop: false };
}

/** The losses this device has had lately (ms). */
export function readLosses(): number[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LOSSES_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((t): t is number => typeof t === 'number') : [];
  } catch {
    return [];
  }
}

export function storeLosses(losses: readonly number[]): void {
  try {
    localStorage.setItem(LOSSES_KEY, JSON.stringify(losses));
  } catch {
    // Not counted then.
  }
}

/** Keeps the game (apart from the player's own save) and his view for the reload; false when the browser would not take it. */
export function keepGame(text: string, view: KeptView): boolean {
  try {
    localStorage.setItem(KEPT_KEY, JSON.stringify({ text, view }));
    return true;
  } catch {
    return false;
  }
}

/** The game kept before the reload, once: it is forgotten as it is read. */
export function takeKeptGame(): { text: string; view: KeptView } | null {
  try {
    const raw = localStorage.getItem(KEPT_KEY);
    localStorage.removeItem(KEPT_KEY);
    if (!raw) return null;
    const kept = JSON.parse(raw) as { text?: unknown; view?: KeptView };
    return typeof kept.text === 'string' && kept.view ? { text: kept.text, view: kept.view } : null;
  } catch {
    return null;
  }
}
