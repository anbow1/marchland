import { SIM } from '../config.ts';

// Fixed-step loop (rules §5): logic runs at exactly 60 Hz, rendering at the
// display rate. The view reads the latest state; at RTS distances a 16 ms-old
// position cannot be seen, so nothing is interpolated. The player may hold
// the pictures to so many a second (`pace.maxFps`); the logic keeps its 60 Hz.

export interface LoopCallbacks {
  step: (dtSeconds: number) => void;
  render: (frameSeconds: number) => void;
}

/**
 * Which of the display's beats a picture is drawn on, when the player holds the game to `maxFps` a second (0: every
 * beat). A limit the beats do not divide into (60 on a 144 Hz display) is met on average: a beat early or late, never
 * a beat too many.
 */
export class FramePace {
  maxFps = 0;
  /** The display's own beat (ms), as short as it has been seen lately. */
  private tickMs = 1000 / 60;
  private beatMs = -1;
  private dueMs = 0;

  /** Call on every beat; true when a picture is due. */
  due(nowMs: number): boolean {
    const sinceMs = nowMs - this.beatMs;
    if (this.beatMs >= 0 && sinceMs > 1) this.tickMs = Math.min(sinceMs, this.tickMs * 1.01);
    this.beatMs = nowMs;
    if (this.maxFps <= 0) return true;
    if (nowMs < this.dueMs - this.tickMs / 2) return false;
    const everyMs = 1000 / this.maxFps;
    // Fallen behind: on from here, not a burst to catch up.
    if (nowMs - this.dueMs > everyMs) this.dueMs = nowMs;
    this.dueMs += everyMs;
    return true;
  }

  /** The longest time between two pictures (s) that is still the limit's doing, not slowness; 0 when it holds nothing back. */
  get onTimeS(): number {
    const everyMs = this.maxFps > 0 ? 1000 / this.maxFps : 0;
    return everyMs > this.tickMs * 1.1 ? (everyMs + 0.8 * this.tickMs) / 1000 : 0;
  }
}

export class FixedLoop {
  private accumulatorSeconds = 0;
  private lastMs = -1;
  private running = false;
  private rafId = 0;
  /** While true the simulation stands still; frames are still drawn. */
  paused = false;
  /** Game seconds per real second (1 normal; the HUD offers 2 and 3). */
  speed = 1;

  readonly pace = new FramePace();

  constructor(private readonly callbacks: LoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastMs = -1;
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private readonly frame = (nowMs: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.frame);
    if (!this.pace.due(nowMs)) return;
    // First frame: no elapsed time yet, so no step, but still render.
    const frameSeconds = this.lastMs < 0 ? 0 : Math.min((nowMs - this.lastMs) / 1000, 0.25);
    this.lastMs = nowMs;
    if (!this.paused) {
      this.accumulatorSeconds += frameSeconds * this.speed;
      const maxSteps = SIM.maxStepsPerFrame * this.speed;
      let steps = 0;
      while (this.accumulatorSeconds >= SIM.stepSeconds && steps < maxSteps) {
        this.callbacks.step(SIM.stepSeconds);
        this.accumulatorSeconds -= SIM.stepSeconds;
        steps++;
      }
      // Too slow to keep up: drop the backlog rather than spiral.
      if (steps === maxSteps) this.accumulatorSeconds = 0;
    }
    this.callbacks.render(frameSeconds);
  };
}
