import { describe, expect, it } from 'vitest';
import { BATTLE, BATTLE_STYLES, type BattleSize, CAMPAIGN, MOST_MEN_A_SIDE, SIM, UNITS } from '../src/config.ts';
import { armyFromText, armyMen, armyOf, armyPrice, armyToText, battleTerms, cmdBeginBattle, deploySpot, fitsArmy, kindsOfAge } from '../src/sim/battle.ts';
import { cmdAttackRegiment, cmdMove } from '../src/sim/commands.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { COMPUTER, PLAYER } from '../src/sim/types.ts';
import { createWorld, menAlive, stepWorld, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

const battle = (seed = 3, age = 1): World => createWorld({ seed, difficulty: 'normal', computerPlays: true, mode: 'battle', startAge: age });

describe('the quick battle', () => {
  it('every ready army is bought from its age, for its gold, and close to all of it', () => {
    for (const age of [1, 2, 3]) {
      for (const style of BATTLE_STYLES) {
        for (const size of ['small', 'medium', 'large'] as const) {
          const terms = battleTerms(size, age);
          const army = armyOf(style, age, terms);
          expect(armyPrice(army)).toBeLessThanOrEqual(BATTLE.budget[size]);
          expect(army.length).toBeLessThanOrEqual(BATTLE.maxRegiments);
          expect(army.reduce((n, k) => n + UNITS[k].men, 0)).toBeLessThanOrEqual(CAMPAIGN.maxSoldiersPerSide);
          expect(army.every((k) => kindsOfAge(age).includes(k))).toBe(true);
          expect(kindsOfAge(age).some((k) => fitsArmy(army, k, { ...terms, gold: terms.gold - 60 }))).toBe(false);
        }
      }
    }
  });

  it('an army goes into the page address and back, and what the gold or the age forbids is left out', () => {
    for (const size of ['medium', 'huge'] as const) {
      const army = armyOf('balanced', 1, battleTerms(size, 1));
      expect(armyFromText(armyToText(army), 1, battleTerms(size, 1)).sort()).toEqual([...army].sort());
    }
    const small = battleTerms('small', 1);
    expect(armyFromText('fieldGuns.2-pikemen.1-nonsense.4', 1, small)).toEqual(['pikemen']);
    expect(armyPrice(armyFromText('heavyCavalry.99', 1, small))).toBeLessThanOrEqual(500);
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

/** A huge battle led by the computer on both sides, drawn up and let go. */
function hugeBattle(seed: number, age: number, enemyShare = 1): World {
  const size: BattleSize = 'huge';
  const world = createWorld({ seed, difficulty: 'normal', computerPlays: true, mode: 'battle', startAge: age, battle: { size, player: armyOf('balanced', age, battleTerms(size, age)), enemy: armyOf('balanced', age, battleTerms(size, age, enemyShare)) } });
  if (world.battle) world.battle.auto = [true, true];
  cmdBeginBattle(world);
  return world;
}

describe('the huge battle', () => {
  it('fields some three hundred men a side in every age, in regiments twice as strong, and never more than the lists hold', () => {
    for (const age of [1, 2, 3]) {
      for (const style of BATTLE_STYLES) {
        const terms = battleTerms('huge', age);
        const men = armyMen(armyOf(style, age, terms), terms.strength);
        expect(men, `age ${age} ${style}`).toBeGreaterThanOrEqual(190);
        expect(men).toBeLessThanOrEqual(BATTLE.huge.maxMen);
        const hard = battleTerms('huge', age, BATTLE.foeBudget.hard);
        const more = armyMen(armyOf(style, age, hard), hard.strength);
        // The harder computer really brings more.
        expect(more, `age ${age} ${style}`).toBeGreaterThan(men);
        expect(more).toBeLessThanOrEqual(MOST_MEN_A_SIDE);
      }
      const world = hugeBattle(3, age);
      for (const r of world.regiments) expect(r.aliveMen).toBe(r.def.men * (r.def.engine ? 1 : BATTLE.huge.men));
      // Every man inside his side's part of the field, in his own place.
      const places = new Set(world.regiments.flatMap((r) => r.soldiers.map((s) => `${s.x.toFixed(1)} ${s.z.toFixed(1)}`)));
      expect(places.size).toBeGreaterThan(0.98 * (menAlive(world, PLAYER) + menAlive(world, COMPUTER)));
    }
  });

  it.each([1, 2, 3])('is fought to the end in age %i, within the time a step may take', async (age) => {
    const world = hugeBattle(5, age, BATTLE.foeBudget.hard);
    const men = menAlive(world, PLAYER) + menAlive(world, COMPUTER);
    let worst = 0;
    let seconds = 0;
    for (; seconds < 1200 && world.winner === -1; seconds++) {
      const t0 = performance.now();
      for (let i = 0; i < 60; i++) stepWorld(world, SIM.stepSeconds);
      worst = Math.max(worst, (performance.now() - t0) / 60);
      // A breath for the test runner, which gives a worker silent for a minute up for lost.
      if (seconds % 10 === 9) await new Promise((done) => setTimeout(done, 0));
    }
    console.log(`[budget] huge battle, age ${age}: ${men} men, ${seconds} s, the slowest second ${worst.toFixed(2)} ms a step`);
    expect(world.winner).not.toBe(-1);
    // A computer's frame is 16 ms; a shared CI runner gets a wide margin.
    expect(worst).toBeLessThan(14);
  }, 240_000);

  it('saved in the middle goes on the same', () => {
    const world = hugeBattle(11, 1);
    run(world, 40);
    const copy = loadWorld(saveWorld(world));
    run(world, 10);
    run(copy, 10);
    const print = (w: World): string => w.regiments.map((r) => `${r.id}:${r.aliveMen}:${r.centreX.toFixed(3)}`).join(' ');
    expect(print(copy)).toBe(print(world));
  }, 60_000);
});
