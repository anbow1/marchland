import { describe, expect, it } from 'vitest';
import { GENERAL, SIM } from '../src/config.ts';
import { topMorale } from '../src/sim/combat.ts';
import { cmdMakeGeneral } from '../src/sim/commands.ts';
import { PLAYER } from '../src/sim/types.ts';
import { createWorld, spawnRegiment, stepWorld } from '../src/sim/world.ts';

// The army's general: an aura of heart, a shock when he falls, a new one after a while.

describe('the general', () => {
  it('lifts the heart of regiments near him, not of those far off, and his fall shakes the whole side', () => {
    const world = createWorld({ seed: 1, difficulty: 'normal', computerPlays: false });
    const knights = spawnRegiment(world, PLAYER, 'heavyCavalry', 0, 0, 0);
    const near = spawnRegiment(world, PLAYER, 'swordsmen', 20, 0, 0);
    const far = spawnRegiment(world, PLAYER, 'pikemen', 200, 0, 0);
    stepWorld(world, SIM.stepSeconds);
    // (Three regiments: the side has been given one already; measured without him first.)
    world.generals[PLAYER] = -1;
    const before = { near: topMorale(world, near), far: topMorale(world, far) };
    expect(cmdMakeGeneral(world, knights.id)).toBe('ok');
    expect(world.generals[PLAYER]).toBe(knights.id);
    expect(topMorale(world, near)).toBe(before.near + GENERAL.morale);
    expect(topMorale(world, far)).toBe(before.far);
    // His regiment cut down: everyone of the side loses heart at once, and there is no general for a while.
    near.morale = far.morale = 80;
    for (const s of knights.soldiers) s.alive = false;
    knights.aliveMen = 0;
    stepWorld(world, SIM.stepSeconds);
    expect(world.generals[PLAYER]).toBe(-1);
    expect(near.morale).toBeLessThanOrEqual(80 - GENERAL.fallShock + 1);
    expect(far.morale).toBeLessThanOrEqual(80 - GENERAL.fallShock + 1);
  });

  it('is given to the strongest regiment once a side has enough of them', () => {
    const world = createWorld({ seed: 2, difficulty: 'normal', computerPlays: false });
    spawnRegiment(world, PLAYER, 'pikemen', 0, 0, 0);
    spawnRegiment(world, PLAYER, 'archers', 20, 0, 0);
    stepWorld(world, SIM.stepSeconds);
    expect(world.generals[PLAYER]).toBe(-1);
    const knights = spawnRegiment(world, PLAYER, 'heavyCavalry', 40, 0, 0);
    stepWorld(world, SIM.stepSeconds);
    expect(world.generals[PLAYER]).toBe(knights.id);
  });
});
