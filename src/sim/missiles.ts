import { rangeFactor, reloadFactor, spreadFactor } from './weather.ts';
import { damageWall, wallCellAt } from './nav.ts';
import { keepRules } from './economy.ts';
import { woodStands } from './trees.ts';
import { ELEVATION, FORMATION, GUNS, MISSILE, MORALE, SIEGE, TOWER, TOWN, type UnitDef, UNITS, VETERANS, WALLS } from '../config.ts';
import { strikeBuilding, wound } from './combat.ts';
import { buildingStands, buildingX, buildingZ } from './movement.ts';
import { angleDelta, filesOf, isArcher, isEngaged, isOnWall, type Regiment, slotRank, type Soldier, veteranRank } from './regiment.ts';
import { heightAtM, isForest, townX, townZ } from './terrain.ts';
import type { Side } from './types.ts';
import { findRegiment, type World } from './world.ts';
import { hypot2 } from '../core/hypot.ts';

// Missiles: arrows, crossbow bolts, cannonballs and mortar balls. Each
// is launched at the elevation that carries it to its aim point under gravity
// (no drag: over a hundred metres these lose little speed), flies for its time
// of flight, and hits whoever stands where it lands. A stone is lobbed on the
// steep trajectory and hurts everyone near its fall.

export interface Arrow {
  active: boolean;
  side: Side;
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  ageS: number;
  flightS: number;
  damage: number;
  /** Share of the target's armour ignored, and the radius of the fall that hurts (0 = one man). */
  pierce: number;
  splashM: number;
  siegeDamage: number;
  /** For the view: 0 arrow, 1 crossbow bolt, 2 cannonball, 3 mortar ball. */
  look: number;
  /** Aimed at a building: the side and plot (-1 = keep); plot -2 means "at soldiers". */
  buildingSide: Side;
  buildingPlot: number;
  /** The regiment that loosed it, credited with whom it brings down; -1 for a keep or a tower. */
  shooterId: number;
  /** A gun's ball: how far it rolls on through the ranks after it lands (0 for anything else). */
  rollM: number;
}

/** What a shot carries, from the unit (or the keep) that looses it. */
interface Shot {
  speedMs: number;
  highArc: boolean;
  damage: number;
  pierce: number;
  splashM: number;
  siegeDamage: number;
  look: number;
  shooterId: number;
  /** A gun's ball rolls on this far, striking whoever stands in its way (0: an arrow, a bolt, a stone). */
  rollM: number;
}

function shotOf(r: Regiment): Shot {
  return { ...shotOfDef(r.def), shooterId: r.id };
}

function shotOfDef(d: UnitDef): Shot {
  // 0 arrow, 1 bolt, 2 gun ball, 3 mortar stone, 4 musket ball.
  const look = d.firearm ? 4 : d.missileSplashM > 0 ? 3 : d.engine ? 2 : d.missilePierce > 0 ? 1 : 0;
  return { speedMs: d.missileSpeedMs, highArc: d.missileHighArc, damage: d.missileDamage, pierce: d.missilePierce, splashM: d.missileSplashM, siegeDamage: d.missileSiegeDamage, look, shooterId: -1, rollM: d.missileRollM ?? 0 };
}

const KEEP_SHOT: Shot = { speedMs: MISSILE.arrowSpeedMs, highArc: false, damage: TOWN.keepArrowDamage, pierce: 0, splashM: 0, siegeDamage: 0, look: 0, shooterId: -1, rollM: 0 };

const AT_SOLDIERS = -2;

export function createArrowPool(): Arrow[] {
  const pool: Arrow[] = [];
  for (let i = 0; i < MISSILE.poolSize; i++) {
    pool.push({ active: false, side: 0, x0: 0, y0: 0, z0: 0, vx: 0, vy: 0, vz: 0, ageS: 0, flightS: 0, damage: 0, pierce: 0, splashM: 0, siegeDamage: 0, look: 0, buildingSide: 0, buildingPlot: AT_SOLDIERS, shooterId: -1, rollM: 0 });
  }
  return pool;
}

/**
 * Elevation (radians) of a trajectory that reaches a point `distanceM` away and `riseM` higher at
 * launch speed `speedMs`: the flatter of the two, or the steeper when `highArc`; NaN when out of reach.
 */
export function launchElevationRad(distanceM: number, riseM: number, speedMs: number, gravityMs2: number, highArc = false): number {
  if (distanceM <= 0) throw new Error(`launch distance '${distanceM}' must be positive`);
  const v2 = speedMs * speedMs;
  const discriminant = v2 * v2 - gravityMs2 * (gravityMs2 * distanceM * distanceM + 2 * riseM * v2);
  if (discriminant < 0) return Number.NaN;
  const root = Math.sqrt(discriminant);
  return Math.atan((highArc ? v2 + root : v2 - root) / (gravityMs2 * distanceM));
}

/** Height of an arrow above its launch point's datum at its current age. */
export function arrowY(a: Arrow): number {
  return a.y0 + a.vy * a.ageS - 0.5 * MISSILE.gravityMs2 * a.ageS * a.ageS;
}

/** Launches an arrow from the pool; false when the target is out of reach or the pool is full. */
function launch(world: World, side: Side, shot: Shot, x0: number, y0: number, z0: number, tx: number, ty: number, tz: number, buildingSide: Side, buildingPlot: number): boolean {
  const dx = tx - x0;
  const dz = tz - z0;
  const distanceM = hypot2(dx, dz);
  if (distanceM < 0.5) return false;
  const elevation = launchElevationRad(distanceM, ty - y0, shot.speedMs, MISSILE.gravityMs2, shot.highArc);
  if (Number.isNaN(elevation)) return false;
  for (const a of world.arrows) {
    if (a.active) continue;
    const horizontal = shot.speedMs * Math.cos(elevation);
    a.active = true;
    a.side = side;
    a.x0 = x0;
    a.y0 = y0;
    a.z0 = z0;
    a.vx = (dx / distanceM) * horizontal;
    a.vz = (dz / distanceM) * horizontal;
    a.vy = shot.speedMs * Math.sin(elevation);
    a.ageS = 0;
    a.flightS = distanceM / horizontal;
    a.damage = shot.damage;
    a.pierce = shot.pierce;
    a.splashM = shot.splashM;
    a.siegeDamage = shot.siegeDamage;
    a.look = shot.look;
    a.buildingSide = buildingSide;
    a.buildingPlot = buildingPlot;
    a.shooterId = shot.shooterId;
    a.rollM = shot.rollM;
    // A gun's report and smoke, a mortar's thump, or the twang of a bow.
    const heavy = shot.siegeDamage >= WALLS.breakingShotMin;
    world.events.push(heavy ? (shot.highArc ? 'mortarShot' : 'gunShot') : shot.look === 4 ? 'musketShot' : 'arrowShot', x0, z0, side);
    return true;
  }
  return false;
}

/** A stone's fall: everyone of the other side within its radius is hurt, more the nearer the middle. */
function splash(world: World, a: Arrow, x: number, z: number): void {
  for (const r of world.regiments) {
    if (r.side === a.side || r.aliveMen === 0) continue;
    const reach = r.radiusM + a.splashM;
    if ((r.centreX - x) ** 2 + (r.centreZ - z) ** 2 > reach * reach) continue;
    let hurt = false;
    for (const s of r.soldiers) {
      if (!s.alive) continue;
      const d = hypot2(s.x - x, s.z - z);
      if (d > a.splashM) continue;
      hurt = true;
      wound(world, s, a.damage * (1 - d / (a.splashM * 2)) * (1 - r.def.armour * (1 - a.pierce)), a.side, findRegiment(world, a.shooterId));
    }
    if (hurt) r.morale -= MORALE.stoneShock;
  }
  // A stone also breaks the walls round where it lands.
  breakWalls(world, a, x, z);
  world.events.push('stoneFall', x, z, a.side);
}

function breakWalls(world: World, a: Arrow, x: number, z: number): void {
  if (a.siegeDamage <= 0) return;
  const r = Math.max(a.splashM, WALLS.siegeRadiusM);
  for (let dz = -r; dz <= r; dz += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (dx * dx + dz * dz > r * r) continue;
      const cell = wallCellAt(world.nav, x + dx, z + dz);
      if (cell < 0 || world.nav.wallSide[cell] === a.side) continue;
      if (damageWall(world.nav, cell, a.siegeDamage * WALLS.shotFactor)) world.events.push('wallBroken', x + dx, z + dz, a.side);
    }
  }
}

/**
 * A gun's ball does not stop where it lands: it bounds on along the ground through the ranks, striking
 * whoever stands in its path (most of them; a little less hard the further it has run), up to MISSILE.ballMaxStruck men.
 */
function rollThrough(world: World, a: Arrow, x: number, z: number): void {
  const len = hypot2(a.vx, a.vz) || 1;
  const dx = a.vx / len;
  const dz = a.vz / len;
  const shooter = findRegiment(world, a.shooterId);
  let struck = 0;
  for (const r of world.regiments) {
    if (r.side === a.side || r.aliveMen === 0) continue;
    // Far off the ball's path: none of its men can be in the way.
    const cx = r.centreX - x;
    const cz = r.centreZ - z;
    const along = cx * dx + cz * dz;
    if (along < -r.radiusM - 1 || along > a.rollM + r.radiusM + 1 || Math.abs(cx * dz - cz * dx) > r.radiusM + 1) continue;
    let hurt = false;
    for (const s of r.soldiers) {
      // The ball runs along the ground: a man up on the wall is over it.
      if (!s.alive || (s.liftM ?? 0) > 1) continue;
      const px = s.x - x;
      const pz = s.z - z;
      const t = px * dx + pz * dz;
      if (t < -0.8 || t > a.rollM || Math.abs(px * dz - pz * dx) > 0.55 + r.def.bodyRadiusM * 0.5) continue;
      if (world.rng.next() >= MISSILE.ballStrikeChance) continue;
      const spent = 1 - 0.5 * Math.max(0, t) / a.rollM;
      wound(world, s, a.damage * spent * (1 - r.def.armour * (1 - a.pierce)), a.side, shooter);
      hurt = true;
      if (++struck >= MISSILE.ballMaxStruck) break;
    }
    if (hurt) {
      r.sinceShotS = 0;
      r.morale -= MORALE.arrowHitShock * 3;
    }
    if (struck >= MISSILE.ballMaxStruck) break;
  }
  if (struck > 0) world.events.push('arrowHit', x, z, a.side);
}

function land(world: World, a: Arrow): void {
  if (a.buildingPlot !== AT_SOLDIERS) {
    // The keep (plot -1) gives way to heavy shot (GUNS.keepFactor).
    const heavyOnKeep = a.buildingPlot === -1 && a.siegeDamage >= WALLS.breakingShotMin;
    if (buildingStands(world, a.buildingSide, a.buildingPlot)) strikeBuilding(world, a.buildingSide, a.buildingPlot, a.siegeDamage * (heavyOnKeep ? GUNS.keepFactor : 1));
    if (a.splashM > 0) world.events.push('stoneFall', a.x0 + a.vx * a.flightS, a.z0 + a.vz * a.flightS, a.side);
    return;
  }
  const x = a.x0 + a.vx * a.flightS;
  const z = a.z0 + a.vz * a.flightS;
  if (a.splashM > 0) {
    splash(world, a, x, z);
    return;
  }
  // A gun's ball breaks the wall it strikes (an arrow's siege damage is for burning thatch, not stone).
  if (a.siegeDamage >= WALLS.breakingShotMin) breakWalls(world, a, x, z);
  if ((a.rollM ?? 0) > 0) {
    rollThrough(world, a, x, z);
    return;
  }
  let victim: Soldier | null = null;
  let bestD2 = MISSILE.hitRadiusM * MISSILE.hitRadiusM;
  for (const r of world.regiments) {
    if (r.side === a.side || r.aliveMen === 0) continue;
    const reach = r.radiusM + MISSILE.hitRadiusM + r.def.bodyRadiusM;
    if ((r.centreX - x) ** 2 + (r.centreZ - z) ** 2 > reach * reach) continue;
    for (const s of r.soldiers) {
      if (!s.alive) continue;
      // A bigger body (a horse, an engine) is a bigger target.
      const d2 = Math.max(0, hypot2(s.x - x, s.z - z) - r.def.bodyRadiusM + 0.36) ** 2;
      if (d2 < bestD2) {
        victim = s;
        bestD2 = d2;
      }
    }
  }
  if (!victim) return;
  const r = victim.regiment;
  // Open order lets arrows through the gaps; a shield wall turns more of them.
  const shield = r.stance === 'shields' ? Math.min(FORMATION.shieldBlockMax, r.def.missileBlock * FORMATION.shieldBlockFactor) : r.def.missileBlock;
  // A musket ball goes through a shield as it goes through armour: only what it does not pierce is stopped.
  const block = a.look === 4 ? shield * (1 - a.pierce) : shield;
  const loose = r.formation === 'loose' ? FORMATION.looseHitFactor : 1;
  // Seasoned shooters hit more often.
  const shooter = findRegiment(world, a.shooterId);
  const skill = shooter ? 1 + VETERANS.missileHitPerRank * veteranRank(shooter) : 1;
  // Behind the merlons, or under the ram's roof.
  const cover = isOnWall(r) && (victim.liftM ?? 0) > 1 ? SIEGE.coverHitFactor : r.gear === 'ram' && r.order === 'storm' ? 1 - SIEGE.ramCover : 1;
  const chance = MISSILE.hitChance * loose * skill * cover * (isForest(x, z) && woodStands(world.stand, x, z) ? MISSILE.forestHitFactor : 1) * (1 - block);
  if (world.rng.next() >= chance) return;
  r.sinceShotS = 0;
  r.morale -= MORALE.arrowHitShock;
  world.events.push('arrowHit', x, z, a.side);
  wound(world, victim, a.damage * (1 - r.def.armour * (1 - a.pierce)), a.side, shooter);
}

/** How far a regiment's shooters reach at a point: further down onto lower ground (ELEVATION), less in rain or fog, more downwind in a gale (weather.ts). */
export function reachM(world: World, r: Regiment, x: number, z: number): number {
  const rise = heightAtM(r.centreX, r.centreZ) - heightAtM(x, z);
  return rangeFactor(world, r.def.firearm === true, r.def.engine, r.centreX, r.centreZ, x, z) * (r.def.missileRangeM + (isOnWall(r) ? SIEGE.rangeBonusM : 0)) * (1 + ELEVATION.rangeBonus * Math.min(1, Math.max(0, rise / ELEVATION.fullRiseM)));
}

/** Nearest enemy regiment whose centre is within range of this one; -1 if none. */
function nearestInRange(world: World, r: Regiment): number {
  let best = -1;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (const other of world.regiments) {
    if (other.side === r.side || other.aliveMen === 0) continue;
    const d2 = (other.centreX - r.centreX) ** 2 + (other.centreZ - r.centreZ) ** 2;
    const reach = reachM(world, r, other.centreX, other.centreZ);
    if (d2 < bestD2 && d2 < reach * reach && d2 >= r.def.missileMinRangeM ** 2) {
      best = other.id;
      bestD2 = d2;
    }
  }
  return best;
}

/** Foot with firearms fire by ranks, one rank a volley, the next MISSILE.volleyGapS later. */
function firesByRanks(r: Regiment): boolean {
  return r.def.firearm === true && !r.def.cavalry && !r.def.engine;
}

function shootAtRegiment(world: World, r: Regiment, target: Regiment): void {
  const shot = shotOf(r);
  const volley = firesByRanks(r);
  let rankNow = -1;
  if (volley) {
    if ((r.volleyWaitS ?? 0) > 0) return;
    const ranks = Math.max(1, Math.ceil(r.aliveMen / filesOf(r)));
    rankNow = (r.volleyRank ?? 0) % ranks;
    // A rank with nobody left in it passes its turn.
    let standing = 0;
    for (const s of r.soldiers) if (s.alive && slotRank(r, s.slot) === rankNow) standing++;
    if (standing === 0) {
      r.volleyRank = rankNow + 1;
      return;
    }
  }
  let fired = 0;
  for (const s of r.soldiers) {
    if (!s.alive || s.target || s.attackCooldownS > 0) continue;
    if (volley && slotRank(r, s.slot) !== rankNow) continue;
    // A random living man of the target: a few tries, then wait for the next step.
    let victim: Soldier | null = null;
    for (let tries = 0; tries < 4 && !victim; tries++) {
      const candidate = target.soldiers[world.rng.int(0, target.soldiers.length - 1)] as Soldier;
      if (candidate.alive) victim = candidate;
    }
    if (!victim) continue;
    const distanceM = hypot2(victim.x - s.x, victim.z - s.z);
    if (distanceM > reachM(world, r, target.centreX, target.centreZ) * 1.05 || distanceM < r.def.missileMinRangeM) {
      s.attackCooldownS = 0.3;
      continue;
    }
    // Lead a moving man by the time of flight; the aim scatters more at long range. A lobbed stone
    // is in the air far longer than its speed over the ground suggests.
    const elevation = launchElevationRad(distanceM, 0, shot.speedMs, MISSILE.gravityMs2, shot.highArc);
    const flightS = Number.isNaN(elevation) ? 0 : distanceM / (shot.speedMs * Math.cos(elevation));
    const spread = spreadFactor(world, r.def.firearm === true || r.def.engine) * MISSILE.spreadAtRangeM * (r.def.missileSpreadFactor ?? 1) * (1 / 3 + (2 / 3) * Math.min(1, distanceM / r.def.missileRangeM));
    const tx = victim.x + victim.vx * flightS + world.rng.gauss() * spread;
    const tz = victim.z + victim.vz * flightS + world.rng.gauss() * spread;
    const y0 = heightAtM(s.x, s.z) + MISSILE.chestHeightM + (s.liftM ?? 0);
    const ty = heightAtM(tx, tz) + MISSILE.chestHeightM + (victim.liftM ?? 0);
    if (launch(world, r.side, shot, s.x, y0, s.z, tx, ty, tz, r.side, AT_SOLDIERS)) {
      s.sinceAttackS = 0;
      s.headingRad = Math.atan2(tx - s.x, tz - s.z);
      fired++;
    }
    // A rank reloads together; loose shooters each at their own pace.
    s.attackCooldownS = reloadFactor(world, r.def.firearm === true || r.def.engine) * (volley ? r.def.reloadS : r.def.reloadS * world.rng.range(0.85, 1.15));
  }
  if (volley && fired > 0) {
    // The rank has fired: the next gives fire a moment later; each rank again once it has reloaded.
    r.volleyRank = rankNow + 1;
    r.volleyWaitS = MISSILE.volleyGapS;
    // The crash of a volley shakes the men it is fired at, hit or miss.
    target.morale -= MORALE.volleyShockPerBall * fired;
  }
}

/** Each man (a gun, a crew) in range lets fly at a point: a stretch of enemy wall to be broken. */
function shootAtPoint(world: World, r: Regiment, x: number, z: number): void {
  const shot = shotOf(r);
  for (const s of r.soldiers) {
    if (!s.alive || s.target || s.attackCooldownS > 0) continue;
    const distanceM = hypot2(x - s.x, z - s.z);
    if (distanceM > reachM(world, r, x, z) || distanceM < r.def.missileMinRangeM) continue;
    const y0 = heightAtM(s.x, s.z) + MISSILE.chestHeightM;
    if (launch(world, r.side, shot, s.x, y0, s.z, x + world.rng.gauss() * 0.7, heightAtM(x, z) + 1.5, z + world.rng.gauss() * 0.7, r.targetSide, AT_SOLDIERS)) {
      s.sinceAttackS = 0;
      s.headingRad = Math.atan2(x - s.x, z - s.z);
    }
    s.attackCooldownS = reloadFactor(world, r.def.firearm === true || r.def.engine) * r.def.reloadS * world.rng.range(0.85, 1.15);
  }
}

function shootAtBuilding(world: World, r: Regiment): void {
  const bx = buildingX(world, r.targetSide, r.targetPlot);
  const bz = buildingZ(world, r.targetSide, r.targetPlot);
  const shot = shotOf(r);
  for (const s of r.soldiers) {
    if (!s.alive || s.target || s.attackCooldownS > 0) continue;
    const distanceM = hypot2(bx - s.x, bz - s.z);
    if (distanceM > reachM(world, r, bx, bz) || distanceM < r.def.missileMinRangeM) continue;
    const y0 = heightAtM(s.x, s.z) + MISSILE.chestHeightM;
    if (launch(world, r.side, shot, s.x, y0, s.z, bx + world.rng.gauss(), heightAtM(bx, bz) + 3, bz + world.rng.gauss(), r.targetSide, r.targetPlot)) {
      s.sinceAttackS = 0;
      s.headingRad = Math.atan2(bx - s.x, bz - s.z);
    }
    s.attackCooldownS = reloadFactor(world, r.def.firearm === true || r.def.engine) * r.def.reloadS * world.rng.range(0.85, 1.15);
  }
}

/** The bearing from a gun to what it would fire at this step (its building, its wall, its mark); NaN for nothing. */
function aimBearing(world: World, r: Regiment): number {
  let x: number;
  let z: number;
  if (r.order === 'attackBuilding' && buildingStands(world, r.targetSide, r.targetPlot)) {
    x = buildingX(world, r.targetSide, r.targetPlot);
    z = buildingZ(world, r.targetSide, r.targetPlot);
  } else if (r.order === 'bombard') {
    x = r.bombardX;
    z = r.bombardZ;
  } else {
    const target = findRegiment(world, r.fireTargetId);
    if (!target || target.aliveMen === 0) return Number.NaN;
    x = target.centreX;
    z = target.centreZ;
  }
  return Math.atan2(x - r.anchorX, z - r.anchorZ);
}

function stepArchers(world: World, r: Regiment, dtSeconds: number): void {
  r.fireSearchS -= dtSeconds;
  if ((r.volleyWaitS ?? 0) > 0) r.volleyWaitS = (r.volleyWaitS as number) - dtSeconds;
  if (r.fireSearchS <= 0) {
    r.fireSearchS = 0.5;
    // On the wall they shoot at the mark they were given while it is in reach, without coming down after it.
    const marked = r.order === 'attackRegiment' || (r.order === 'man' && r.targetRegimentId >= 0) ? findRegiment(world, r.targetRegimentId) : null;
    const ordered = marked && r.order === 'man' && hypot2(marked.centreX - r.centreX, marked.centreZ - r.centreZ) > reachM(world, r, marked.centreX, marked.centreZ) ? null : marked;
    // At will they choose their own mark; held, they shoot only at what they are sent against.
    r.fireTargetId = ordered && ordered.aliveMen > 0 ? ordered.id : r.order === 'attackBuilding' || !r.fireAtWill ? -1 : nearestInRange(world, r);
  }
  // A gun: the crew swings it to bear on its mark, and it fires only unlimbered and within its arc.
  if (r.def.limberS) {
    r.aimRad = aimBearing(world, r);
    if (r.limbered || (r.limberLeftS ?? 0) > 0) return;
    if (!Number.isNaN(r.aimRad) && Math.abs(angleDelta(r.aimRad, r.facingRad)) > GUNS.arcRad) return;
  }
  // Archers shoot standing, and not while someone is at their throats.
  if (isEngaged(r) || r.speedMs > 0.3) return;
  if (r.order === 'attackBuilding' && buildingStands(world, r.targetSide, r.targetPlot)) {
    shootAtBuilding(world, r);
    return;
  }
  if (r.order === 'bombard') {
    shootAtPoint(world, r, r.bombardX, r.bombardZ);
    return;
  }
  const target = findRegiment(world, r.fireTargetId);
  if (target && target.aliveMen > 0) shootAtRegiment(world, r, target);
}

/** The nearest living enemy soldier of `side` within `rangeM` of a point, and its distance squared. */
function nearestEnemy(world: World, side: Side, x: number, z: number, rangeM: number): Soldier | null {
  let victim: Soldier | null = null;
  let bestD2 = rangeM * rangeM;
  for (const r of world.regiments) {
    if (r.side === side || r.aliveMen === 0) continue;
    const reach = rangeM + r.radiusM;
    if ((r.centreX - x) ** 2 + (r.centreZ - z) ** 2 > reach * reach) continue;
    for (const s of r.soldiers) {
      if (!s.alive) continue;
      const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d2 < bestD2) {
        victim = s;
        bestD2 = d2;
      }
    }
  }
  return victim;
}

/** Each watchtower's garrison shoots from the top, one man after another, further than from the ground. */
function stepTowers(world: World, dtSeconds: number): void {
  for (const town of world.towns) {
    for (const b of town.plots) {
      if (!b || b.kind !== 'tower' || b.garrison === 0 || b.garrisonKind === null || b.constructionLeftS > 0) continue;
      b.shotS -= dtSeconds;
      if (b.shotS > 0) continue;
      const def = UNITS[b.garrisonKind];
      const victim = nearestEnemy(world, town.side, b.x, b.z, (def.missileRangeM + TOWER.rangeBonusM + TOWER.rangePerLevelM * (b.level - 1)) * rangeFactor(world, def.firearm === true, false, b.x, b.z, b.x, b.z));
      if (!victim) {
        b.shotS = 0.3;
        continue;
      }
      const shot = shotOfDef(def);
      const flightS = hypot2(victim.x - b.x, victim.z - b.z) / shot.speedMs;
      const tx = victim.x + victim.vx * flightS + world.rng.gauss() * 0.8;
      const tz = victim.z + victim.vz * flightS + world.rng.gauss() * 0.8;
      launch(world, town.side, shot, b.x, heightAtM(b.x, b.z) + TOWER.topM, b.z, tx, heightAtM(tx, tz) + MISSILE.chestHeightM, tz, town.side, AT_SOLDIERS);
      b.shotS = def.reloadS / b.garrison;
    }
  }
}

/** The keep's garrison shoots at the nearest enemy in range. */
function stepKeep(world: World, side: Side, dtSeconds: number): void {
  if (world.towns[side].keepHp <= 0) return;
  world.keepShotCooldownS[side] -= dtSeconds;
  if (world.keepShotCooldownS[side] > 0) return;
  const kx = townX(side);
  const kz = townZ(side);
  let victim: Soldier | null = null;
  let bestD2 = TOWN.keepRangeM * TOWN.keepRangeM;
  for (const r of world.regiments) {
    if (r.side === side || r.aliveMen === 0) continue;
    const reach = TOWN.keepRangeM + r.radiusM;
    if ((r.centreX - kx) ** 2 + (r.centreZ - kz) ** 2 > reach * reach) continue;
    for (const s of r.soldiers) {
      if (!s.alive) continue;
      const d2 = (s.x - kx) ** 2 + (s.z - kz) ** 2;
      if (d2 < bestD2) {
        victim = s;
        bestD2 = d2;
      }
    }
  }
  if (!victim) {
    // Look again soon, but not every step.
    world.keepShotCooldownS[side] = 0.25;
    return;
  }
  const flightS = Math.sqrt(bestD2) / MISSILE.arrowSpeedMs;
  const tx = victim.x + victim.vx * flightS + world.rng.gauss() * 0.8;
  const tz = victim.z + victim.vz * flightS + world.rng.gauss() * 0.8;
  launch(world, side, KEEP_SHOT, kx, TOWN.keepTopM, kz, tx, heightAtM(tx, tz) + MISSILE.chestHeightM, tz, side, AT_SOLDIERS);
  world.keepShotCooldownS[side] = keepRules(world.towns[side]).shotIntervalS;
}

export function stepMissiles(world: World, dtSeconds: number): void {
  for (const r of world.regiments) {
    if (r.aliveMen === 0 || r.state !== 'formed' || !isArcher(r)) continue;
    stepArchers(world, r, dtSeconds);
  }
  stepKeep(world, 0, dtSeconds);
  stepKeep(world, 1, dtSeconds);
  stepTowers(world, dtSeconds);
  for (const a of world.arrows) {
    if (!a.active) continue;
    a.ageS += dtSeconds;
    if (a.ageS >= a.flightS) {
      a.active = false;
      land(world, a);
    }
  }
}
