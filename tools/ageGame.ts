// A game of computers only, begun in an age, to the end (or `minutes`): every five minutes each side's men under
// arms, its regiments by age, its muskets and iron, and who has fallen. The later ages' balance reads this.
//   MARCHLAND_MAP=triangle npx vite-node tools/ageGame.ts [age 1-3] [minutes] [seed]
import { ARMS_GOODS, SIM, UNITS } from '../src/config.ts';
import { createAiState, stepAi } from '../src/sim/ai.ts';
import { SIDE_COUNT } from '../src/sim/layout.ts';
import { PLAYER, type Side } from '../src/sim/types.ts';
import { createWorld, fallTown, menAlive, stepWorld } from '../src/sim/world.ts';

const age = Number(process.argv[2] ?? 2);
const minutes = Number(process.argv[3] ?? 90);
const seed = Number(process.argv[4] ?? 7);
const world = createWorld({ seed, difficulty: 'normal', computerPlays: true, startAge: age });
// The player's town runs on the computer's rules too, its arms workshops working without orders like a computer's.
const player = createAiState(PLAYER);
for (const good of ARMS_GOODS) delete world.towns[PLAYER].orders[good];
const sides = Array.from({ length: SIDE_COUNT }, (_, i) => i as Side);

const standing = (): number => world.towns.filter((t) => !t.absent && t.keepHp > 0).length;
for (let minute = 1; minute <= minutes && standing() > 1; minute++) {
  for (let i = 0; i < Math.round(60 / SIM.stepSeconds); i++) {
    if (!world.towns[PLAYER].absent) stepAi(world, player, SIM.stepSeconds);
    stepWorld(world, SIM.stepSeconds);
    // The player's town is a computer's here: when it falls, the others play on to the last town standing.
    if (world.winner !== -1 && standing() > 1) {
      if (world.towns[PLAYER].keepHp <= 0 && !world.towns[PLAYER].absent) {
        console.log(`    side ${PLAYER} fell at ${(world.timeS / 60).toFixed(1)} min`);
        fallTown(world, PLAYER);
      }
      world.winner = -1;
    }
  }
  if (minute % 5 !== 0) continue;
  const rows = sides.map((side) => {
    const town = world.towns[side];
    const byAge = [0, 0, 0];
    for (const r of world.regiments) {
      if (r.side !== side || r.aliveMen === 0) continue;
      const level = UNITS[r.kind].barracksLevel;
      byAge[level >= 5 ? 2 : level >= 4 ? 1 : 0] += 1;
    }
    const fallen = town.keepHp <= 0 ? ' FALLEN' : '';
    return `side ${side}: keep ${town.keepLevel} men ${menAlive(world, side)} regiments ${byAge.join('/')} muskets ${town.stock.musket.toFixed(0)} powder ${town.stock.powder.toFixed(0)} leather ${town.stock.leatherArmor.toFixed(0)} iron ${town.stock.iron.toFixed(0)} gold ${town.stock.gold.toFixed(0)}${fallen}`;
  });
  console.log(`${String(minute).padStart(3)}' ${rows.join(' | ')}`);
}
const last = world.towns.filter((t) => !t.absent && t.keepHp > 0).map((t) => t.side);
console.log('standing', last.join(', '), 'at', (world.timeS / 60).toFixed(1), 'min');
