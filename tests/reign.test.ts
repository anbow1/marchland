import { describe, expect, it } from 'vitest';
import { REIGN } from '../src/config.ts';
import { rallyX, rallyZ } from '../src/sim/terrain.ts';
import { COMPUTER, PLAYER, type Side } from '../src/sim/types.ts';
import { createWorld, spawnRegiment, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

function land(computerPlays = false): World {
  return createWorld({ seed: 7, difficulty: 'normal', computerPlays, goal: 'land' });
}
/** A regiment of one's own standing on the i-th place. */
function hold(world: World, side: Side, i: number): void {
  const p = world.points[i];
  if (p) spawnRegiment(world, side, 'swordsmen', p.x, p.z, 0);
}

describe('played for the land', () => {
  it('two places held run the clock, the third doubles it, and the full reign wins', () => {
    const world = land();
    const reign = world.reign;
    if (!reign) throw new Error('no reign in a game for the land');
    hold(world, PLAYER, 0);
    run(world, 40);
    expect(reign.lord).toBe(-1);
    expect(reign.s[PLAYER]).toBe(0);
    hold(world, PLAYER, 1);
    run(world, 40);
    expect(reign.lord).toBe(PLAYER);
    const before = reign.s[PLAYER];
    run(world, 20);
    expect(reign.s[PLAYER] - before).toBeCloseTo(20, 0);
    hold(world, PLAYER, 2);
    run(world, 25);
    const three = reign.s[PLAYER];
    run(world, 20);
    expect(reign.s[PLAYER] - three).toBeCloseTo(20 * REIGN.allRate, 0);
    reign.s[PLAYER] = REIGN.seconds - 10;
    run(world, 8);
    expect(world.winner).toBe(PLAYER);
    expect(world.wonBy).toBe('reign');
  });

  it('a lost place stops the clock but takes nothing back', () => {
    const world = land();
    hold(world, PLAYER, 0);
    hold(world, PLAYER, 1);
    run(world, 60);
    const held = world.reign?.s[PLAYER] ?? 0;
    expect(held).toBeGreaterThan(20);
    (world.points[1] as World['points'][number]).owner = COMPUTER;
    for (const r of world.regiments) if (Math.hypot(r.centreX - (world.points[1]?.x ?? 0), r.centreZ - (world.points[1]?.z ?? 0)) < 20) for (const s of r.soldiers) s.hp = 0;
    world.regiments = world.regiments.filter((r) => Math.hypot(r.centreX - (world.points[1]?.x ?? 0), r.centreZ - (world.points[1]?.z ?? 0)) >= 20);
    run(world, 10);
    expect(world.reign?.lord).toBe(-1);
    expect(world.reign?.s[PLAYER]).toBeLessThanOrEqual(held + 2);
  });

  it('played for the keep there is no reign', () => {
    const world = createWorld({ seed: 7, difficulty: 'normal', computerPlays: false });
    hold(world, PLAYER, 0);
    hold(world, PLAYER, 1);
    run(world, 40);
    expect(world.reign).toBeNull();
  });

  it('the computer comes to throw a reigning foe off, instead of waiting for its next wave', () => {
    const world = land(true);
    hold(world, PLAYER, 0);
    hold(world, PLAYER, 1);
    run(world, 30);
    expect(world.reign?.lord).toBe(PLAYER);
    for (let i = 0; i < 4; i++) spawnRegiment(world, COMPUTER, i < 2 ? 'swordsmen' : 'pikemen', rallyX(COMPUTER) + i * 14 - 20, rallyZ(COMPUTER), 0);
    if (world.reign) world.reign.s[PLAYER] = REIGN.seconds * 0.4;
    const took = runUntil(world, 400, () => world.reign?.lord !== PLAYER);
    expect(took).toBeLessThan(400);
  }, 60_000);
});
