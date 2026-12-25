import { FIRE, WEATHER, WELL } from '../config.ts';
import { damageBuilding } from './combat.ts';
import { type Building, buildingMaxHp, isBuilt, type Town } from './economy.ts';
import type { Side } from './types.ts';
import { strengthOf } from './weather.ts';
import type { World } from './world.ts';

// Fires in the towns (config FIRE). A building battered below half its strength catches, and burns down unless it is
// put out: by the townspeople with buckets where a well is in reach, by rain anywhere, and by nobody while the enemy
// stands beside it. A fire well alight leaps to the houses round it, farther and oftener downwind in a gale. What is
// left alone in peace is mended slowly, for nothing. The keep, and what is built of stone, does not burn.

/** What is being done about a building's fire. */
export type FireFight = 'rain' | 'enemy' | 'well' | 'none';

export function isBurning(b: Building): boolean {
  return (b.fire ?? 0) > 0;
}

/** Sets a building alight (an enemy's blows, a neighbour's sparks, an accident); false if it cannot burn or burns already. */
export function setAlight(world: World, side: Side, b: Building): boolean {
  if (isBurning(b) || !isBuilt(b) || b.ruin || FIRE.stone.includes(b.kind)) return false;
  b.fire = FIRE.startsAt;
  world.events.push('fireStarted', b.x, b.z, side);
  return true;
}

/** The highest level of a standing well with (x, z) in its reach; 0 without one. */
export function wellLevelAt(town: Town, x: number, z: number): number {
  let best = 0;
  for (const w of town.plots) {
    if (!w || w.kind !== 'well' || w.ruin || w.constructionLeftS > 0 || w.level <= best) continue;
    const reach = WELL.reachM + WELL.reachPerLevelM * (w.level - 1);
    if ((w.x - x) ** 2 + (w.z - z) ** 2 <= reach * reach) best = w.level;
  }
  return best;
}

function enemyBeside(world: World, side: Side, b: Building): boolean {
  return world.regiments.some((r) => r.side !== side && r.aliveMen > 0 && r.state === 'formed' && (r.centreX - b.x) ** 2 + (r.centreZ - b.z) ** 2 <= (FIRE.enemyM + r.radiusM) ** 2);
}

export function fireFight(world: World, side: Side, b: Building): FireFight {
  if (strengthOf(world, 'rain') > 0.3) return 'rain';
  if (enemyBeside(world, side, b)) return 'enemy';
  return wellLevelAt(world.towns[side], b.x, b.z) > 0 ? 'well' : 'none';
}

/** Sparks from a burning building to one of its own side's: more likely the nearer, and downwind in a gale. */
function sparkChance(world: World, from: Building, to: Building): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const gale = strengthOf(world, 'gale');
  const along = d < 0.1 ? 0 : (dx * WEATHER.windX + dz * WEATHER.windZ) / d;
  const downwind = gale * Math.max(0, along);
  if (d > FIRE.leapM * (1 + (FIRE.galeLeap - 1) * downwind)) return 0;
  return FIRE.leapPerSecond * (from.fire ?? 0) * (1 + (FIRE.galeChance - 1) * downwind);
}

/** Once a second. Events 'fireStarted' (each building) and 'fireOut' (the last of a town's). */
export function stepFires(world: World, dtSeconds: number): void {
  const rain = strengthOf(world, 'rain');
  for (const town of world.towns) {
    if (town.absent) continue;
    let burning = 0;
    let putOut = false;
    for (let plot = 0; plot < town.plots.length; plot++) {
      const b = town.plots[plot];
      if (!b || b.ruin || !isBuilt(b)) continue;
      const full = buildingMaxHp(b.kind, b.level);
      const quietS = world.timeS - (b.hitAtS ?? Number.NEGATIVE_INFINITY);
      if (!isBurning(b)) {
        if (quietS <= dtSeconds && b.hp < full * FIRE.catchesBelow && rain < 0.5) setAlight(world, town.side, b);
        else if (quietS > FIRE.mendAfterS && b.hp < full) b.hp = Math.min(full, b.hp + (full * dtSeconds) / FIRE.mendS);
        if (!isBurning(b)) continue;
      }
      const well = enemyBeside(world, town.side, b) ? 0 : wellLevelAt(town, b.x, b.z);
      const quench = well > 0 ? FIRE.wellPerSecond + FIRE.wellPerLevel * (well - 1) : 0;
      const fire = Math.min(1, (b.fire ?? 0) + (FIRE.growsPerSecond - quench - FIRE.rainPerSecond * rain) * dtSeconds);
      if (fire <= 0) {
        b.fire = 0;
        b.hitAtS = world.timeS;
        putOut = true;
        continue;
      }
      b.fire = fire;
      burning += 1;
      if (fire >= FIRE.leapsAbove && rain < 0.3) {
        for (const to of town.plots) {
          if (!to || to === b || isBurning(to) || FIRE.stone.includes(to.kind) || !isBuilt(to) || to.ruin) continue;
          const chance = sparkChance(world, b, to) * (wellLevelAt(town, to.x, to.z) > 0 ? FIRE.wellGuards : 1) * dtSeconds;
          if (chance > 0 && world.rng.next() < chance) setAlight(world, town.side, to);
        }
      }
      damageBuilding(world, town.side, plot, (full * fire * dtSeconds) / FIRE.burnsDownS);
    }
    if (putOut && burning === 0) world.events.push('fireOut', 0, 0, town.side);
  }
}
