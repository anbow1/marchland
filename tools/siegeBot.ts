// The campaign's sieges (missions 5 and 6) played by a plain bot, to weigh their balance: the guns breach the outer
// wall beside the gate; the foot and horse stand 35 m before them and fall together on whatever comes out at them
// (the sally, the relief) without going under the towers; once the outer wall is down the guns turn on the inner
// wall, and once that is down too the army storms in, all together at the enemy nearest it, to the guard. Every minute a line; at the end who won, when, the
// stars, the breach and the losses.
//   MARCHLAND_MAP=fortress npx vite-node tools/siegeBot.ts [mission 5|6] [seed] [minutes] [carried men a regiment, 0: none]
// With carried men (20: a full army brought from the mission before, as the campaign does) the scenario's own army
// comes at that strength; the bot also raises what the town's stores allow (mission 6) while the guns work.
import { WALLS } from '../src/config.ts';
import { cmdAttackRegiment, cmdBombard, cmdMove, cmdRecruit } from '../src/sim/commands.ts';
import { fortressFrame, fortressPoint, INNER, insideRing, OUTER, type Ring } from '../src/sim/fortress.ts';
import { wallCellAt } from '../src/sim/nav.ts';
import type { Regiment } from '../src/sim/regiment.ts';
import { COMPUTER, PLAYER, type Side, type UnitKind } from '../src/sim/types.ts';
import { createWorld, findRegiment } from '../src/sim/world.ts';
import { run } from '../tests/helpers.ts';

const mission = Number(process.argv[2] ?? 6);
const seed = Number(process.argv[3] ?? 1);
const minutes = Number(process.argv[4] ?? 45);
const carriedMen = Number(process.argv[5] ?? 20);
const make = (carried: { kind: UnitKind; men: number; xp: number }[]) => createWorld({ seed, difficulty: 'normal', computerPlays: true, mode: 'campaign', campaign: { mission, carried, gold: 0 } });
// The scenario's own army, brought at full strength from the mission before.
const kinds = make([]).regiments.filter((r) => r.side === PLAYER && !r.def.engine).map((r) => r.kind);
const world = make(carriedMen > 0 ? kinds.map((kind) => ({ kind, men: carriedMen, xp: 0 })) : []);
const c = world.campaign;
if (!c) throw new Error('no campaign');

const living = (side: Side): Regiment[] => world.regiments.filter((r) => r.side === side && r.aliveMen > 0);
const men = (side: Side): number => living(side).reduce((n, r) => n + r.aliveMen, 0);
const grown = (ring: Ring, m: number): Ring => ({ halfWidthM: ring.halfWidthM + m, backM: ring.backM + m, frontM: ring.frontM + m });
const startMen = men(PLAYER);
const startGuns = living(PLAYER).filter((r) => r.def.engine).length;

// Where the walls are to go down: the outer wall 30 m right of the gate, the inner wall in front of the donjon.
const [outerX, outerZ] = fortressPoint(30, OUTER.frontM);
const [gateX, gateZ] = fortressPoint(0, OUTER.frontM);
const [innerX, innerZ] = fortressPoint(20, INNER.frontM);
// The screen: in front of the guns, out of the towers' reach.
const [screenX, screenZ] = fortressPoint(0, OUTER.frontM + 150);
const facing = fortressFrame().yawRad + Math.PI;
const standing = (x: number, z: number): boolean => wallCellAt(world.nav, x, z) >= 0;

let phase: 'siege' | 'storm' = 'siege';
let innerDownS = -1;
for (let minute = 0; minute < minutes * 6 && world.winner === -1; minute++) {
  // Every ten seconds the bot looks and gives its orders.
  const army = living(PLAYER);
  const guns = army.filter((r) => r.def.engine);
  const troops = army.filter((r) => !r.def.engine);
  if (innerDownS < 0 && !standing(innerX, innerZ)) innerDownS = world.timeS;
  // The storm once both rings are open: going in at the first breach left the army under the inner towers.
  if (phase === 'siege' && (c.breachS ?? -1) >= 0 && innerDownS >= 0) phase = 'storm';
  // Whatever the stores raise (muskets and pikes first), while the guns work.
  for (const kind of ['musketeers', 'pikemen', 'landsknechts', 'swordsmen'] as UnitKind[]) if (cmdRecruit(world, PLAYER, kind) === 'ok') break;
  // The guns, all at the outer wall beside the gate (the sooner the breach, the shorter the time under the sally),
  // then at the inner wall.
  for (const g of guns) {
    const [tx, tz] = standing(outerX, outerZ) ? [outerX, outerZ] : standing(innerX, innerZ) ? [innerX, innerZ] : [gateX, gateZ];
    if (!standing(tx, tz)) continue;
    if (g.order !== 'bombard' || Math.hypot(g.bombardX - tx, g.bombardZ - tz) > 1) cmdBombard(world, g.id, tx, tz);
  }
  // The guns' middle, and the screen 35 m before it towards the fortress.
  const f = fortressFrame();
  let gx = screenX;
  let gz = screenZ;
  if (guns.length > 0) {
    gx = guns.reduce((n, g) => n + g.centreX, 0) / guns.length;
    gz = guns.reduce((n, g) => n + g.centreZ, 0) / guns.length;
  }
  const postX = gx - f.fx * 35;
  const postZ = gz - f.fz * 35;
  // The foot and horse together at one enemy: in the siege the one nearest the guns of those come out within 200 m
  // of them (never under the towers); in the storm the one nearest the army.
  const middleX = troops.reduce((n, r) => n + r.centreX, 0) / Math.max(1, troops.length);
  const middleZ = troops.reduce((n, r) => n + r.centreZ, 0) / Math.max(1, troops.length);
  const [ax, az] = phase === 'storm' ? [middleX, middleZ] : [gx, gz];
  const foes = living(COMPUTER).filter((e) => e.state !== 'routing' && (phase === 'storm' || (!insideRing(grown(OUTER, 40), e.centreX, e.centreZ) && Math.hypot(e.centreX - gx, e.centreZ - gz) < 200)));
  let target: Regiment | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const e of foes) {
    const d = Math.hypot(e.centreX - ax, e.centreZ - az);
    if (d < bestD) {
      target = e;
      bestD = d;
    }
  }
  troops.forEach((r, i) => {
    const current = r.order === 'attackRegiment' ? findRegiment(world, r.targetRegimentId) : null;
    if (current && current.aliveMen > 0 && current.state === 'formed' && foes.includes(current) && Math.hypot(current.centreX - r.centreX, current.centreZ - r.centreZ) < 25) return;
    if (target) {
      if (r.targetRegimentId !== target.id || r.order !== 'attackRegiment') cmdAttackRegiment(world, r.id, target.id);
      return;
    }
    if (phase === 'siege') {
      const across = (i - (troops.length - 1) / 2) * 20;
      const px = postX + f.rx * across;
      const pz = postZ + f.rz * across;
      if (r.order !== 'move' && Math.hypot(r.anchorX - px, r.anchorZ - pz) > 10) cmdMove(world, r.id, px, pz, facing, false);
    }
  });
  run(world, 10);
  if (minute % 6 === 5) {
    const t = (world.timeS / 60).toFixed(0);
    const breach = (c.breachS ?? -1) >= 0 ? `breach ${((c.breachS as number) / 60).toFixed(1)}'` : 'no breach';
    const inner = innerDownS >= 0 ? ` inner ${(innerDownS / 60).toFixed(1)}'` : '';
    console.log(`${t.padStart(3)}' ${phase} ${breach}${inner} · player ${men(PLAYER)} men, ${living(PLAYER).filter((r) => r.def.engine).length} guns · enemy ${men(COMPUTER)} men · guard ${(c.guardIds ?? []).map((id) => findRegiment(world, id)?.aliveMen ?? 0).join('/')}`);
  }
}
const won = world.winner === PLAYER ? 'WON' : world.winner === COMPUTER ? 'LOST' : 'undecided';
const gunsLeft = living(PLAYER).filter((r) => r.def.engine).length;
console.log(`mission ${mission} seed ${seed}: ${won} at ${(world.timeS / 60).toFixed(1)} min · stars ${c.stars ?? 0} · breach ${(c.breachS ?? -1) >= 0 ? `${((c.breachS as number) / 60).toFixed(1)} min` : 'none'} · lost ${startMen - men(PLAYER)} of ${startMen} men, guns ${startGuns - gunsLeft} of ${startGuns} · wall hp ${WALLS.hp}`);
