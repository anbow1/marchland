import { type ResourceId, RESOURCE_IDS, type Side, type CommandResult } from './types.ts';
import { ARMY, REINFORCE, SIEGE, type SiegeGear } from '../config.ts';
import { cmdMove, commandable } from './commands.ts';
import { damageBuilding, wound } from './combat.ts';
import { cellX, cellZ, damageWall, firstWall, freeCellBeside, isOpenGround, type Nav, wallCellAt, wallLine, type WallLine, wallRun } from './nav.ts';
import { climbs, isEngaged, isOnWall, type Regiment, type WallPosts } from './regiment.ts';
import { buildingRadiusM, buildingStands, buildingX, buildingZ, holdHere } from './movement.ts';
import { clampToMap, townX, townZ } from './terrain.ts';
import type { World } from './world.ts';
import { hypot2 } from '../core/hypot.ts';

// A siege on foot. A regiment makes ladders or a ram where it stands and carries them to an enemy wall: ladders
// open a stretch of it to the foot of its side for as long as they stand (nav.wallLadder), the ram beats a gate or
// a stretch down. Men posted on their own wall shoot from it under cover, push ladders over, and cannot be reached
// from below but by its steps on the inside.

/** Ladders against one wall cell. */
export interface Ladder {
  cell: number;
  side: Side;
  /** 1 when they were raised from the face the cell's line turns to (sin yaw, cos yaw), -1 from the other. */
  face: number;
  /** Seconds of one man's pushing it still stands, and those nobody of its side has been near. */
  holdS: number;
  idleS: number;
}

const LINE: WallLine = { x: 0, z: 0, yaw: 0, stretch: 1 };

/** Foot of the marching army may carry ladders or a ram: not horse, guns, or the home guard. */
export function mayCarry(r: Regiment): boolean {
  return !r.def.cavalry && !r.def.engine && !r.def.defenceOnly;
}

/** Why the regiment cannot make this now; 'ok' if it can. */
export function canMakeGear(world: World, regimentId: number, gear: SiegeGear): CommandResult {
  const r = commandable(world, regimentId);
  if (typeof r === 'string') return r;
  if (!mayCarry(r) || r.gear === gear || r.gearMaking) return 'notThisUnit';
  if (r.sinceMeleeS < REINFORCE.quietS) return 'inCombat';
  const stock = world.towns[r.side].stock;
  const cost: Partial<Record<ResourceId, number>> = SIEGE.gear[gear].cost;
  return RESOURCE_IDS.some((id) => stock[id] < (cost[id] ?? 0)) ? 'cannotAfford' : 'ok';
}

/** The regiment halts and makes ladders or a ram, paid for from the town's stock (`free`: from the woods about, for hosts without a town). */
export function cmdMakeGear(world: World, regimentId: number, gear: SiegeGear, free = false): CommandResult {
  const able = canMakeGear(world, regimentId, gear);
  if (able !== 'ok' && !(free && able === 'cannotAfford')) return able;
  const r = commandable(world, regimentId) as Regiment;
  if (!free) {
    const stock = world.towns[r.side].stock;
    const cost: Partial<Record<ResourceId, number>> = SIEGE.gear[gear].cost;
    for (const id of RESOURCE_IDS) stock[id] -= cost[id] ?? 0;
  }
  holdHere(r);
  r.gear = null;
  r.gearMaking = gear;
  r.gearLeftS = SIEGE.gear[gear].makeS;
  return 'ok';
}

/** Leaves the ladders or the ram behind (or stops making them). */
export function cmdDropGear(world: World, regimentId: number): CommandResult {
  const r = commandable(world, regimentId);
  if (typeof r === 'string') return r;
  r.gear = null;
  r.gearMaking = null;
  if (r.order === 'storm') holdHere(r);
  return 'ok';
}

/** The unit vector from a wall cell's line towards the side (x, z) lies on; LINE is left holding the cell's line. */
function towards(nav: Nav, cell: number, x: number, z: number): [number, number] {
  wallLine(nav, cell, LINE);
  const nx = Math.sin(LINE.yaw);
  const nz = Math.cos(LINE.yaw);
  const sign = (x - LINE.x) * nx + (z - LINE.z) * nz >= 0 ? 1 : -1;
  return [nx * sign, nz * sign];
}

/**
 * To an enemy wall at (x, z) and over or through it: with ladders it raises them and goes over, with a ram it beats the
 * wall or the gate down, with neither it hacks at the stones by hand.
 */
export function cmdStorm(world: World, regimentId: number, x: number, z: number): CommandResult {
  const r = commandable(world, regimentId);
  if (typeof r === 'string') return r;
  if (!mayCarry(r)) return 'notThisUnit';
  let cell = wallCellAt(world.nav, x, z);
  if (cell < 0 || world.nav.wallSide[cell] === r.side) return 'needsWall';
  // Ladders go against the wall beside a gate, not over it.
  if (r.gear === 'ladders' && world.nav.wallGate[cell] === 1) cell = wallRun(world.nav, cell, 6, (c) => world.nav.wallGate[c] !== 1).pop() ?? cell;
  // Beside whoever of its side already storms the wall here, not on top of him; only a gate is one place for all.
  if (world.nav.wallGate[cell] !== 1) {
    const others = world.regiments.filter((o) => o !== r && o.side === r.side && o.order === 'storm' && o.aliveMen > 0);
    const clear = (c: number): boolean => others.every((o) => hypot2(o.bombardX - cellX(c), o.bombardZ - cellZ(c)) >= SIEGE.stormGapM);
    if (!clear(cell)) cell = wallRun(world.nav, cell, 60, (c) => world.nav.wallGate[c] !== 1).find(clear) ?? cell;
  }
  const stand = r.gear ? SIEGE.standM[r.gear] : SIEGE.standM.hands;
  const [nx, nz] = towards(world.nav, cell, r.centreX, r.centreZ);
  if (r.stance === 'pikeWall') r.stance = 'normal';
  r.order = 'storm';
  r.bombardX = cellX(cell);
  r.bombardZ = cellZ(cell);
  r.destX = clampToMap(LINE.x + nx * stand);
  r.destZ = clampToMap(LINE.z + nz * stand);
  r.destFacingRad = Math.atan2(-nx, -nz);
  r.targetRegimentId = -1;
  r.run = false;
  r.paceCapMs = 0;
  r.wallWorkS = 0;
  return 'ok';
}

/** The places along the side's own wall from the cell at (x, z) for `men` men, two to a cell, on the town's side of it; null where no post is free. */
function postsAt(world: World, r: Regiment, cell: number): WallPosts | null {
  const nav = world.nav;
  const taken = new Set<number>();
  for (const o of world.regiments) if (o !== r && o.order === 'man' && o.posts) for (const c of o.posts.cells) taken.add(c);
  const cells = wallRun(nav, cell, Math.ceil(r.aliveMen / 2), (c) => nav.wallGate[c] !== 1 && !taken.has(c));
  if (cells.length === 0) return null;
  const [inX, inZ] = towards(nav, cells[0] as number, townX(r.side), townZ(r.side));
  const at: number[] = [];
  for (const c of cells) {
    const [nx, nz] = towards(nav, c, townX(r.side), townZ(r.side));
    // On the planks behind the merlons, half a stretch apart.
    const ax = Math.cos(LINE.yaw) * LINE.stretch * 0.5;
    const az = -Math.sin(LINE.yaw) * LINE.stretch * 0.5;
    at.push(LINE.x + nx * 0.85 - ax, LINE.z + nz * 0.85 - az, LINE.x + nx * 0.85 + ax, LINE.z + nz * 0.85 + az);
  }
  return { cells, at, inX, inZ, up: false };
}

/** Sends foot (shooters above all) up onto their own side's wall at (x, z): they go to its foot on the inside and spread along the top. */
export function cmdManWall(world: World, regimentId: number, x: number, z: number): CommandResult {
  const r = commandable(world, regimentId);
  if (typeof r === 'string') return r;
  if (r.def.cavalry || r.def.engine) return 'notThisUnit';
  const cell = wallCellAt(world.nav, x, z);
  if (cell < 0 || world.nav.wallSide[cell] !== r.side) return 'needsWall';
  const posts = postsAt(world, r, cell);
  if (!posts) return 'cannotGarrison';
  comeDown(world, r);
  wallLine(world.nav, posts.cells[0] as number, LINE);
  const fx = LINE.x + posts.inX * SIEGE.standM.ladders;
  const fz = LINE.z + posts.inZ * SIEGE.standM.ladders;
  const result = cmdMove(world, r.id, fx, fz, Math.atan2(-posts.inX, -posts.inZ), false);
  if (result !== 'ok') return result;
  // Neither ladders nor a ram go up with them.
  r.gear = null;
  r.gearMaking = null;
  r.order = 'man';
  r.posts = posts;
  return 'ok';
}

/** Whoever stands on the wall is at its foot on the inside again, and the regiment has no posts. */
function comeDown(world: World, r: Regiment): void {
  const posts = r.posts;
  r.posts = null;
  if (!posts?.up) return;
  for (const s of r.soldiers) {
    if (!s.alive) continue;
    const cell = wallCellAt(world.nav, s.x, s.z);
    if (cell < 0) continue;
    const free = freeCellBeside(world.nav, cell, cellX(cell) + posts.inX * 3, cellZ(cell) + posts.inZ * 3);
    if (free < 0) continue;
    s.x = cellX(free);
    s.z = cellZ(free);
  }
}

/** The stretch of an enemy wall under attack: the cell itself and those next to it along the wall, `count` at most, no gate. */
function stretchOf(nav: Nav, cell: number, count: number): number[] {
  return wallRun(nav, cell, count, (c) => nav.wallGate[c] !== 1);
}

function raiseLadders(world: World, r: Regiment, cell: number): void {
  const nav = world.nav;
  const ladders = (world.ladders ??= []);
  for (const c of stretchOf(nav, cell, SIEGE.ladderCells)) {
    if (nav.wallLadder[c] !== 0) continue;
    const [nx, nz] = towards(nav, c, r.anchorX, r.anchorZ);
    nav.wallLadder[c] = r.side + 1;
    ladders.push({ cell: c, side: r.side, face: nx * Math.sin(LINE.yaw) + nz * Math.cos(LINE.yaw) > 0 ? 1 : -1, holdS: SIEGE.ladderHoldS, idleS: 0 });
  }
  nav.version += 1;
  r.gear = null;
  world.events.push('laddersUp', cellX(cell), cellZ(cell), r.side);
  goOver(world, r, cell);
}

/** Over the top at a laddered cell, and drawn up beyond; nearer when there is no room. */
function goOver(world: World, r: Regiment, cell: number): void {
  const nav = world.nav;
  const [nx, nz] = towards(nav, cell, r.anchorX, r.anchorZ);
  let beyond = 14;
  while (beyond > 6 && !isOpenGround(nav, LINE.x - nx * beyond, LINE.z - nz * beyond)) beyond -= 2;
  cmdMove(world, r.id, LINE.x - nx * beyond, LINE.z - nz * beyond, Math.atan2(-nx, -nz), false);
}

/** One blow of the ram at the wall or the gate it stands before. */
function ramWall(world: World, r: Regiment, cell: number): void {
  const nav = world.nav;
  world.events.push('ramHit', cellX(cell), cellZ(cell), r.side);
  for (const s of r.soldiers) s.sinceAttackS = 0;
  if (nav.wallGate[cell] === 1) {
    if (!damageWall(nav, cell, SIEGE.ramGate)) return;
    // The leaves are broken in: the whole gate is open.
    const gate = world.gates.find((g) => g.cells.includes(cell));
    for (const c of gate?.cells ?? []) damageWall(nav, c, nav.wallHp[c] as number);
    world.events.push('wallBroken', cellX(cell), cellZ(cell), r.side);
    return;
  }
  let down = false;
  for (const c of stretchOf(nav, cell, 3)) if (damageWall(nav, c, SIEGE.ramWall)) down = true;
  if (down) world.events.push('wallBroken', cellX(cell), cellZ(cell), r.side);
}

/** The regiment at the wall it storms: ladders go up, the ram swings. */
function stepStorm(world: World, r: Regiment, dtSeconds: number): void {
  const cell = wallCellAt(world.nav, r.bombardX, r.bombardZ);
  // The wall fell: movement.ts has it hold.
  if (cell < 0 || isEngaged(r)) return;
  if (!r.gear) {
    // Hacking at the stones by hand: up the ladders of its side as soon as some stand close by.
    const by = world.ladders?.find((l) => l.side === r.side && hypot2(cellX(l.cell) - cellX(cell), cellZ(l.cell) - cellZ(cell)) < SIEGE.stormGapM * 2);
    if (by) goOver(world, r, by.cell);
    return;
  }
  if (hypot2(r.anchorX - r.destX, r.anchorZ - r.destZ) > 0.7 || r.speedMs > 0.1 || r.lagM > ARMY.cohesionLagM * 1.5) return;
  if (r.gear === 'ram' && r.aliveMen < SIEGE.ramMinMen) return;
  r.wallWorkS = (r.wallWorkS ?? 0) + dtSeconds;
  if (r.gear === 'ladders') {
    // Ladders of its side stand here already: up those.
    if (r.wallWorkS >= SIEGE.raiseS || world.nav.wallLadder[cell] === r.side + 1) raiseLadders(world, r, cell);
    return;
  }
  if (r.wallWorkS < SIEGE.ramEveryS) return;
  r.wallWorkS = 0;
  ramWall(world, r, cell);
}

/** A ram brought against a building or the keep. */
function stepRamAtBuilding(world: World, r: Regiment, dtSeconds: number): void {
  if (r.aliveMen < SIEGE.ramMinMen || r.speedMs > 0.1 || isEngaged(r) || !buildingStands(world, r.targetSide, r.targetPlot)) return;
  const x = buildingX(world, r.targetSide, r.targetPlot);
  const z = buildingZ(world, r.targetSide, r.targetPlot);
  if (hypot2(r.anchorX - x, r.anchorZ - z) > buildingRadiusM(r.targetPlot) + 4) return;
  r.wallWorkS = (r.wallWorkS ?? 0) + dtSeconds;
  if (r.wallWorkS < SIEGE.ramEveryS) return;
  r.wallWorkS = 0;
  world.events.push('ramHit', x, z, r.side);
  damageBuilding(world, r.targetSide, r.targetPlot, SIEGE.ramBuilding);
}

/** Ladders pushed over by whoever of the other side stands by them unoccupied, fallen with their wall, or left behind. */
function stepLadders(world: World, dtSeconds: number): void {
  const ladders = world.ladders;
  if (!ladders || ladders.length === 0) return;
  const nav = world.nav;
  let changed = false;
  for (const l of ladders) {
    if (nav.wallHp[l.cell] === 0) {
      l.holdS = -1;
      continue;
    }
    const x = cellX(l.cell);
    const z = cellZ(l.cell);
    let pushing = 0;
    let near = false;
    for (const r of world.regiments) {
      if (r.aliveMen === 0 || r.state !== 'formed') continue;
      const d = hypot2(r.centreX - x, r.centreZ - z) - r.radiusM;
      if (r.side === l.side) {
        near ||= d < SIEGE.ladderIdleM && climbs(r);
        continue;
      }
      if (d > SIEGE.ladderPushM || r.def.cavalry || r.def.engine) continue;
      for (const s of r.soldiers) if (s.alive && !s.target && (s.x - x) ** 2 + (s.z - z) ** 2 < SIEGE.ladderPushM ** 2) pushing++;
    }
    l.idleS = near ? 0 : l.idleS + dtSeconds;
    l.holdS -= pushing * dtSeconds;
    if (l.holdS > 0 && l.idleS < SIEGE.ladderIdleS) continue;
    const thrown = l.holdS <= 0;
    l.holdS = -1;
    nav.wallLadder[l.cell] = 0;
    changed = true;
    if (thrown) throwDown(world, l, x, z);
  }
  if (changed) nav.version += 1;
  world.ladders = ladders.filter((l) => l.holdS > 0);
}

/** Whoever is on a ladder as it goes over falls with it, back on the side it stood. */
function throwDown(world: World, l: Ladder, x: number, z: number): void {
  world.events.push('ladderDown', x, z, l.side);
  wallLine(world.nav, l.cell, LINE);
  const outX = Math.sin(LINE.yaw) * l.face;
  const outZ = Math.cos(LINE.yaw) * l.face;
  for (const r of world.regiments) {
    if (r.side !== l.side || r.aliveMen === 0) continue;
    for (const s of r.soldiers) {
      if (!s.alive || (s.liftM ?? 0) < 0.8 || wallCellAt(world.nav, s.x, s.z) !== l.cell) continue;
      s.x = LINE.x + outX * 2;
      s.z = LINE.z + outZ * 2;
      wound(world, s, SIEGE.fallDamage, (world.nav.wallSide[l.cell] ?? 0) as Side, null);
    }
  }
}

/** Everything of a siege on foot, once a step before the regiments move. */
export function stepSiege(world: World, dtSeconds: number): void {
  for (const r of world.regiments) {
    if (r.gear || r.gearMaking) {
      if (r.state !== 'formed' || r.aliveMen === 0 || r.rearmTo !== null) {
        r.gear = null;
        r.gearMaking = null;
      } else if (r.gearMaking && r.order === 'hold' && !isEngaged(r)) {
        r.gearLeftS = (r.gearLeftS ?? 0) - dtSeconds;
        if (r.gearLeftS <= 0) {
          r.gear = r.gearMaking;
          r.gearMaking = null;
          world.events.push('gearReady', r.centreX, r.centreZ, r.side);
        }
      }
    }
    if (r.posts) {
      if (r.order !== 'man' || r.state !== 'formed' || r.aliveMen === 0) comeDown(world, r);
      else if (!r.posts.up && hypot2(r.anchorX - r.destX, r.anchorZ - r.destZ) < 0.7 && r.lagM < ARMY.cohesionLagM * 1.5) r.posts.up = true;
      // Every stretch it stood on is down: it holds in the breach.
      else if (isOnWall(r) && r.posts.cells.every((c) => world.nav.wallHp[c] === 0)) holdHere(r);
    }
    if (r.order === 'storm') stepStorm(world, r, dtSeconds);
    else if (r.gear === 'ram' && r.order === 'attackBuilding') stepRamAtBuilding(world, r, dtSeconds);
  }
  // Four times a second is enough for the ladders.
  if (world.stepCount % 15 === 0) stepLadders(world, dtSeconds * 15);
}

/** The first enemy wall on the straight way from a regiment to a point, unless ladders or a breach let it by; -1 with none. */
export function wallBefore(world: World, r: Regiment, x: number, z: number): number {
  return firstWall(world.nav, r.side, r.centreX, r.centreZ, x, z, climbs(r));
}
