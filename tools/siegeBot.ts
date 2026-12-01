// The campaign's sieges (missions 5 and 6) played by a plain bot, to weigh their balance: the heavy guns breach the
// outer wall beside the gate, the light ones batter the gate; the foot and horse screen the guns from the sally and
// the relief without going under the towers; once the outer wall is down the guns turn on the inner wall and the
// army storms in, fighting whatever is nearest, to the guard. Every minute a line; at the end who won, when, the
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
  // The guns: heavy ones (the most siege damage) at the wall, light ones at the gate; after the breach, the inner wall.
  const bySiege = [...guns].sort((a, b) => b.def.missileSiegeDamage - a.def.missileSiegeDamage);
  bySiege.forEach((g, i) => {
    const heavy = i < Math.ceil(bySiege.length / 2);
    let tx = heavy ? outerX : gateX;
    let tz = heavy ? outerZ : gateZ;
    if ((c.breachS ?? -1) >= 0 || !standing(tx, tz)) [tx, tz] = standing(innerX, innerZ) ? [innerX, innerZ] : standing(outerX, outerZ) ? [outerX, outerZ] : [gateX, gateZ];
    if (!standing(tx, tz)) return;
    if (g.order !== 'bombard' || Math.hypot(g.bombardX - tx, g.bombardZ - tz) > 1) cmdBombard(world, g.id, tx, tz);
  });
  // The foot and horse: in the siege, at whatever enemy comes out within 220 m of the screen (never under the
  // towers), else back on the screen; in the storm, at the nearest enemy anywhere.
  const foes = living(COMPUTER).filter((f) => (phase === 'storm' ? true : !insideRing(grown(OUTER, 45), f.centreX, f.centreZ) && Math.hypot(f.centreX - screenX, f.centreZ - screenZ) < 220));
  troops.forEach((r, i) => {
    const current = r.order === 'attackRegiment' ? findRegiment(world, r.targetRegimentId) : null;
    if (current && current.aliveMen > 0 && current.state === 'formed' && foes.includes(current)) return;
    let best: Regiment | null = null;
    let bestD = Number.POSITIVE_INFINITY;
    for (const f of foes) {
      if (f.state === 'routing') continue;
      const d = Math.hypot(f.centreX - r.centreX, f.centreZ - r.centreZ);
      if (d < bestD) {
        best = f;
        bestD = d;
      }
    }
    if (best) {
      cmdAttackRegiment(world, r.id, best.id);
      return;
    }
    if (phase === 'siege') {
      const across = (i - (troops.length - 1) / 2) * 22;
      const f = fortressFrame();
      const px = screenX + f.rx * across;
      const pz = screenZ + f.rz * across;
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
