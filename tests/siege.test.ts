import { describe, expect, it } from 'vitest';
import { SIEGE, UNITS } from '../src/config.ts';
import { cmdAttackRegiment, cmdHalt, cmdMove } from '../src/sim/commands.ts';
import { fight } from '../src/sim/ai.ts';
import { cellX, cellZ, gateCells, layGate, layWall, wallCellAt, wallCells } from '../src/sim/nav.ts';
import { cmdDropGear, cmdMakeGear, cmdManWall, cmdStorm } from '../src/sim/siege.ts';
import { loadWorld, saveWorld } from '../src/sim/save.ts';
import { heightAtM, townX, townZ } from '../src/sim/terrain.ts';
import { COMPUTER, PLAYER, type Side, type UnitKind } from '../src/sim/types.ts';
import { createWorld, spawnRegiment, type World } from '../src/sim/world.ts';
import { run, runUntil } from './helpers.ts';

const quiet = (seed = 1): World => createWorld({ seed, difficulty: 'normal', computerPlays: false });

function wall(world: World, side: Side, x0: number, z0: number, x1: number, z1: number, hp = 260): void {
  const cells: number[] = [];
  wallCells(world.nav, x0, z0, x1, z1, cells);
  layWall(world.nav, cells, side, x0, z0, x1, z1, hp);
}

/** A closed square of wall round a point of the open middle. */
function ring(world: World, side: Side, cx: number, cz: number, half: number): void {
  wall(world, side, cx - half, cz - half, cx + half, cz - half);
  wall(world, side, cx + half, cz - half, cx + half, cz + half);
  wall(world, side, cx + half, cz + half, cx - half, cz + half);
  wall(world, side, cx - half, cz + half, cx - half, cz - half);
}

const inside = (r: { soldiers: { alive: boolean; x: number; z: number }[] }, cx: number, cz: number, half: number): number => r.soldiers.filter((s) => s.alive && Math.abs(s.x - cx) < half && Math.abs(s.z - cz) < half).length;

describe('a siege on foot', () => {
  it('ladders cost wood and time, take the foot over a closed wall, and let no horse by', () => {
    const w = quiet();
    ring(w, COMPUTER, 0, 20, 24);
    const r = spawnRegiment(w, PLAYER, 'swordsmen', 0, -40, 0);
    const wood = w.towns[PLAYER].stock.wood;
    expect(cmdMakeGear(w, r.id, 'ladders')).toBe('ok');
    expect(w.towns[PLAYER].stock.wood).toBe(wood - SIEGE.gear.ladders.cost.wood);
    run(w, SIEGE.gear.ladders.makeS + 1);
    expect(r.gear).toBe('ladders');
    expect(cmdStorm(w, r.id, 0, -4)).toBe('ok');
    const t = runUntil(w, 90, () => (w.ladders?.length ?? 0) > 0);
    expect(t).toBeLessThan(90);
    expect(r.gear ?? null).toBeNull();
    let highest = 0;
    const over = runUntil(w, 80, () => {
      for (const s of r.soldiers) highest = Math.max(highest, s.liftM ?? 0);
      return inside(r, 0, 20, 23) === r.aliveMen;
    });
    console.log(`over the wall in ${over.toFixed(0)} s after the ladders, highest ${highest.toFixed(1)} m`);
    expect(over).toBeLessThan(80);
    expect(highest).toBeGreaterThan(2);
    // Down again inside, and the wall still stands to the horse.
    run(w, 6);
    expect(r.soldiers.every((s) => (s.liftM ?? 0) < 0.1)).toBe(true);
    const horse = spawnRegiment(w, PLAYER, 'lightCavalry', 0, -40, 0);
    cmdMove(w, horse.id, 0, 20, 0, false);
    run(w, 25);
    expect(inside(horse, 0, 20, 23)).toBe(0);
  }, 30_000);

  it('a second regiment without ladders follows over those of the first; left alone the ladders are taken down', () => {
    const w = quiet();
    ring(w, COMPUTER, 0, 20, 24);
    const a = spawnRegiment(w, PLAYER, 'swordsmen', 0, -30, 0);
    const b = spawnRegiment(w, PLAYER, 'archers', 20, -40, 0);
    a.gear = 'ladders';
    cmdStorm(w, a.id, 0, -4);
    runUntil(w, 60, () => (w.ladders?.length ?? 0) > 0);
    cmdMove(w, b.id, 5, 30, 0, false);
    const t = runUntil(w, 120, () => inside(b, 0, 20, 23) === b.aliveMen);
    expect(t).toBeLessThan(120);
    for (const r of [a, b]) cmdMove(w, r.id, 0, 30, 0, false);
    // Far off, out of the ring's reach: gone after a while.
    for (const r of [a, b]) for (const s of r.soldiers) { s.x += 150; r.anchorX = r.destX = 150; }
    for (const r of [a, b]) cmdHalt(w, r.id);
    run(w, SIEGE.ladderIdleS + 3);
    expect(w.ladders?.length ?? 0).toBe(0);
    expect(w.nav.wallLadder.every((v) => v === 0)).toBe(true);
  }, 30_000);

  it('three regiments sent at one spot stand side by side, and those without ladders go up those of the first', () => {
    const w = quiet();
    ring(w, COMPUTER, 0, 20, 30);
    const all = [0, 1, 2].map((i) => spawnRegiment(w, PLAYER, 'swordsmen', (i - 1) * 10, -45, 0));
    const [a, b, c] = all as [(typeof all)[0], (typeof all)[0], (typeof all)[0]];
    a.gear = 'ladders';
    for (const r of all) expect(cmdStorm(w, r.id, 0, -10)).toBe('ok');
    for (const [p, q] of [[a, b], [a, c], [b, c]] as const) expect(Math.hypot(p.bombardX - q.bombardX, p.bombardZ - q.bombardZ)).toBeGreaterThanOrEqual(SIEGE.stormGapM);
    const t = runUntil(w, 120, () => all.every((r) => inside(r, 0, 20, 29) === r.aliveMen));
    expect(t).toBeLessThan(120);
  }, 30_000);

  it('a ram breaks a gate in half a minute; by hand it takes far longer', () => {
    const times: number[] = [];
    for (const gear of ['ram', null] as const) {
      const w = quiet();
      ring(w, COMPUTER, 0, 20, 24);
      const cells: number[] = [];
      expect(gateCells(w.nav, 0, -4, COMPUTER, 5, cells)).toBe(5);
      layGate(w.nav, cells, 400);
      w.gates.push({ side: COMPUTER, cells: [...cells], x: cellX(cells[2] as number), z: cellZ(cells[2] as number), dir: 0 });
      const r = spawnRegiment(w, PLAYER, 'swordsmen', 0, -12, 0);
      r.gear = gear;
      expect(cmdStorm(w, r.id, 0, -4)).toBe('ok');
      times.push(runUntil(w, 300, () => cells.some((c) => w.nav.wallHp[c] === 0)));
      if (gear === 'ram') expect(cells.every((c) => w.nav.wallHp[c] === 0)).toBe(true);
    }
    console.log('gate down: with a ram', times[0]?.toFixed(0), 's, by hand', times[1]?.toFixed(0), 's');
    expect(times[0]).toBeLessThan(45);
    expect(times[1]).toBeGreaterThan((times[0] as number) * 2);
    expect(times[1]).toBeLessThan(300);
  }, 30_000);

  it('men on the wall stand up on it, reach further, lose fewer to arrows, and nobody below outside strikes them', () => {
    const lost = (onWall: boolean): number => {
      let dead = 0;
      for (const seed of [1, 2, 3]) {
        const w = quiet(seed);
        const x = townX(PLAYER) + 60;
        const z = townZ(PLAYER);
        wall(w, PLAYER, x, z - 24, x, z + 24);
        const mine = spawnRegiment(w, PLAYER, 'archers', x - 12, z, Math.PI / 2);
        if (onWall) {
          expect(cmdManWall(w, mine.id, x, z)).toBe('ok');
          run(w, 25);
          const up = mine.soldiers.filter((s) => (s.liftM ?? 0) > 1.5).length;
          expect(up).toBe(mine.aliveMen);
        }
        const foe = spawnRegiment(w, COMPUTER, 'archers', x + 45, z, -Math.PI / 2);
        run(w, 60);
        void foe;
        dead += mine.initialMen - mine.aliveMen;
        if (onWall) for (const s of mine.soldiers) if (s.alive) expect(s.liftM ?? 0).toBeGreaterThan(1);
      }
      return dead;
    };
    const [covered, open] = [lost(true), lost(false)];
    console.log(`archers shot at for a minute: ${covered} lost on the wall, ${open} on the ground`);
    expect(covered).toBeLessThan(open);

    const w = quiet();
    const x = townX(PLAYER) + 60;
    const z = townZ(PLAYER);
    wall(w, PLAYER, x, z - 24, x, z + 24, 60_000);
    const mine = spawnRegiment(w, PLAYER, 'archers', x - 12, z, Math.PI / 2);
    cmdManWall(w, mine.id, x, z);
    run(w, 25);
    mine.fireAtWill = false;
    const foe = spawnRegiment(w, COMPUTER, 'swordsmen', x + 8, z, -Math.PI / 2);
    cmdAttackRegiment(w, foe.id, mine.id);
    // Straight at the foot of the wall outside.
    foe.def = { ...UNITS.swordsmen };
    run(w, 6);
    const full = mine.soldiers.every((s) => s.alive && s.hp === mine.def.hp);
    expect(full).toBe(true);
    // From inside, up the steps, they are.
    const within = spawnRegiment(w, COMPUTER, 'swordsmen', x - 10, z, Math.PI / 2);
    cmdAttackRegiment(w, within.id, mine.id);
    run(w, 25);
    expect(mine.soldiers.some((s) => !s.alive || s.hp < mine.def.hp)).toBe(true);
  }, 40_000);

  it('a move brings them down on the inside; a stretch battered down under them leaves them in the breach', () => {
    const w = quiet();
    const x = townX(PLAYER) + 60;
    const z = townZ(PLAYER);
    wall(w, PLAYER, x, z - 24, x, z + 24);
    const mine = spawnRegiment(w, PLAYER, 'crossbowmen', x - 12, z, Math.PI / 2);
    cmdManWall(w, mine.id, x, z);
    run(w, 25);
    cmdHalt(w, mine.id);
    run(w, 1);
    expect(mine.order).toBe('man');
    cmdMove(w, mine.id, x - 20, z, null, false);
    run(w, 1);
    for (const s of mine.soldiers) expect(s.x).toBeLessThan(x);
    run(w, 15);
    for (const s of mine.soldiers) expect(s.liftM ?? 0).toBeLessThan(0.05);
    cmdManWall(w, mine.id, x, z);
    run(w, 25);
    for (let i = 0; i < w.nav.wallHp.length; i++) if ((w.nav.wallHp[i] as number) > 0) w.nav.wallHp[i] = 0;
    w.nav.version++;
    run(w, 4);
    expect(mine.order).toBe('hold');
    expect(mine.soldiers.every((s) => (s.liftM ?? 0) < 0.05)).toBe(true);
  }, 30_000);

  it('defenders on the wall push the ladders over, and whoever is on them falls', () => {
    const w = quiet();
    const x = townX(PLAYER) + 60;
    const z = townZ(PLAYER);
    wall(w, PLAYER, x, z - 30, x, z + 30);
    const mine = spawnRegiment(w, PLAYER, 'swordsmen', x - 12, z, Math.PI / 2);
    cmdManWall(w, mine.id, x, z);
    run(w, 25);
    // Few, so nobody keeps the defenders busy for long.
    const foe = spawnRegiment(w, COMPUTER, 'archers', x + 20, z, -Math.PI / 2);
    foe.gear = 'ladders';
    cmdStorm(w, foe.id, x, z);
    expect(runUntil(w, 60, () => (w.ladders?.length ?? 0) > 0)).toBeLessThan(60);
    cmdMove(w, foe.id, x + 40, z, null, true);
    expect(runUntil(w, 40, () => (w.ladders?.length ?? 0) === 0)).toBeLessThan(40);
    expect(w.nav.wallLadder.every((v) => v === 0)).toBe(true);
  }, 30_000);

  it('the computer storms a closed town: ram and ladders are made, and its men get in', () => {
    const w = quiet();
    const kx = townX(PLAYER);
    const kz = townZ(PLAYER);
    w.nav.built.fill(0);
    ring(w, PLAYER, kx, kz, 30);
    const kinds: UnitKind[] = ['swordsmen', 'swordsmen', 'landsknechts', 'archers', 'lightCavalry'];
    const d = Math.hypot(kx, kz);
    const army = kinds.map((k, i) => spawnRegiment(w, COMPUTER, k, kx - (kx / d) * 95 + (i - 2) * 12 * (-kz / d), kz - (kz / d) * 95 + (i - 2) * 12 * (kx / d), Math.atan2(kx, kz)));
    let made = '';
    let ladders = 0;
    let enteredAt = -1;
    for (let s = 0; s < 260 && enteredAt < 0; s++) {
      const alive = army.filter((r) => r.aliveMen > 0 && r.state === 'formed');
      if (alive.length === 0) break;
      fight(w, alive, 110, true, PLAYER);
      run(w, 1);
      for (const r of army) if (r.gear && !made.includes(r.gear)) made += `${r.gear} `;
      ladders = Math.max(ladders, w.ladders?.length ?? 0);
      if (army.some((r) => inside(r, kx, kz, 28) > 4)) enteredAt = w.timeS;
    }
    console.log(`storm: made ${made}, ladders up ${ladders}, in after ${enteredAt.toFixed(0)} s`);
    expect(made).toContain('ram');
    expect(made).toContain('ladders');
    expect(enteredAt).toBeGreaterThan(0);
  }, 60_000);

  it('a save in the middle of a storm goes on the same', () => {
    const w = quiet();
    ring(w, COMPUTER, 0, 20, 24);
    const r = spawnRegiment(w, PLAYER, 'swordsmen', 0, -30, 0);
    r.gear = 'ladders';
    cmdStorm(w, r.id, 0, -4);
    runUntil(w, 60, () => (w.ladders?.length ?? 0) > 0);
    run(w, 3);
    const other = loadWorld(saveWorld(w));
    run(w, 20);
    run(other, 20);
    expect(other.regiments[0]?.soldiers.map((s) => [s.x, s.z, s.liftM])).toEqual(w.regiments[0]?.soldiers.map((s) => [s.x, s.z, s.liftM]));
  }, 30_000);

  it('what may not carry is refused, and what is carried can be left behind', () => {
    const w = quiet();
    const horse = spawnRegiment(w, PLAYER, 'lightCavalry', 0, 0, 0);
    const foot = spawnRegiment(w, PLAYER, 'pikemen', 20, 0, 0);
    expect(cmdMakeGear(w, horse.id, 'ladders')).toBe('notThisUnit');
    expect(cmdManWall(w, foot.id, 0, 0)).toBe('needsWall');
    w.towns[PLAYER].stock.wood = 0;
    expect(cmdMakeGear(w, foot.id, 'ram')).toBe('cannotAfford');
    foot.gear = 'ram';
    expect(cmdDropGear(w, foot.id)).toBe('ok');
    expect(foot.gear).toBeNull();
    expect(wallCellAt(w.nav, 0, 0)).toBe(-1);
    expect(heightAtM(0, 0)).toBeTypeOf('number');
  });
});
