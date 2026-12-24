import { describe, expect, it } from 'vitest';
import { BATTLE, BATTLE_STYLES, CAMPAIGN, UNITS } from '../src/config.ts';
import { armyFromText, armyOf, armyPrice, armyToText, cmdBeginBattle, deploySpot, fitsArmy, kindsOfAge } from '../src/sim/battle.ts';
import { cmdAttackRegiment, cmdMove } from '../src/sim/commands.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { COMPUTER, PLAYER } from '../src/sim/types.ts';
import { createWorld, menAlive, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

const battle = (seed = 3, age = 1): World => createWorld({ seed, difficulty: 'normal', computerPlays: true, mode: 'battle', startAge: age });

describe('the quick battle', () => {
  it('every ready army is bought from its age, for its gold, and close to all of it', () => {
    for (const age of [1, 2, 3]) {
      for (const style of BATTLE_STYLES) {
        for (const budget of Object.values(BATTLE.budget)) {
          const army = armyOf(style, age, budget);
          expect(armyPrice(army)).toBeLessThanOrEqual(budget);
          expect(army.length).toBeLessThanOrEqual(BATTLE.maxRegiments);
          expect(army.reduce((n, k) => n + UNITS[k].men, 0)).toBeLessThanOrEqual(CAMPAIGN.maxSoldiersPerSide);
          expect(army.every((k) => kindsOfAge(age).includes(k))).toBe(true);
          expect(kindsOfAge(age).some((k) => fitsArmy(army, k, budget - 60))).toBe(false);
        }
      }
    }
  });

  it('an army goes into the page address and back, and what the gold or the age forbids is left out', () => {
    const army = armyOf('balanced', 1, BATTLE.budget.medium);
    expect(armyFromText(armyToText(army), 1, BATTLE.budget.medium).sort()).toEqual([...army].sort());
    expect(armyFromText('fieldGuns.2-pikemen.1-nonsense.4', 1, 500)).toEqual(['pikemen']);
    expect(armyPrice(armyFromText('heavyCavalry.99', 1, 500))).toBeLessThanOrEqual(500);
  });

  it('before the signal the clock stands and a move is carried out at once, inside the own part of the field', () => {
    const world = battle();
    expect(world.people).toHaveLength(0);
    const mine = world.regiments.find((r) => r.side === PLAYER);
    const foe = world.regiments.find((r) => r.side === COMPUTER);
    if (!mine || !foe) throw new Error('an army is missing');
    const foeAt = [foe.centreX, foe.centreZ];
    // Sent right through the enemy: it stops at the edge of its own part.
    expect(cmdMove(world, mine.id, -mine.centreX, -mine.centreZ, null, false)).toBe('ok');
    run(world, 0.1);
    expect(world.timeS).toBe(0);
    const spot = deploySpot(PLAYER, -mine.centreX, -mine.centreZ);
    expect(spot).not.toBeNull();
    expect(Math.hypot(mine.anchorX, mine.anchorZ)).toBeGreaterThan(BATTLE.frontM - 1);
    for (const s of mine.soldiers) expect(Math.hypot(s.x - mine.anchorX, s.z - mine.anchorZ)).toBeLessThan(15);
    run(world, 5);
    expect([foe.centreX, foe.centreZ]).toEqual(foeAt);
    expect(world.regiments.every((r) => r.aliveMen === r.initialMen)).toBe(true);
    // An attack ordered before the signal is carried out after it.
    expect(cmdAttackRegiment(world, mine.id, foe.id)).toBe('ok');
    expect(cmdBeginBattle(world)).toBe('ok');
    expect(cmdBeginBattle(world)).not.toBe('ok');
    const before = [mine.anchorX, mine.anchorZ];
    run(world, 3);
    expect(world.timeS).toBeGreaterThan(2.9);
    expect(Math.hypot(mine.anchorX - (before[0] as number), mine.anchorZ - (before[1] as number))).toBeGreaterThan(1);
  });

  it('led by the computer on both sides a battle is fought to the end, in every age', () => {
    for (const age of [1, 2, 3]) {
      const world = battle(5, age);
      if (world.battle) world.battle.auto = [true, true];
      cmdBeginBattle(world);
      const took = runUntil(world, 900, () => world.winner !== -1);
      expect(world.winner, `age ${age}: men ${menAlive(world, PLAYER)}, ${menAlive(world, COMPUTER)}`).not.toBe(-1);
      expect(took).toBeGreaterThan(60);
    }
  }, 60_000);

  it('a player who only stands is attacked and beaten or wins, but is not left waiting', () => {
    const world = battle(7);
    cmdBeginBattle(world);
    const took = runUntil(world, 240, () => world.regiments.some((r) => r.side === PLAYER && r.sinceMeleeS < 5));
    expect(took).toBeLessThan(240);
  }, 60_000);

  it('a battle saved in the middle goes on the same', () => {
    const world = battle(11);
    if (world.battle) world.battle.auto = [true, true];
    cmdBeginBattle(world);
    run(world, 60);
    const copy = loadWorld(saveWorld(world));
    run(world, 30);
    run(copy, 30);
    const print = (w: World): string => w.regiments.map((r) => `${r.id}:${r.aliveMen}:${r.centreX.toFixed(3)}`).join(' ');
    expect(print(copy)).toBe(print(world));
  }, 60_000);
});
