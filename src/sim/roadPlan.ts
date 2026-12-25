import { FIELDS, MAP, ROADS, STREETS, TOWN, WAYS } from '../config.ts';
import { hypot2 } from '../core/hypot.ts';
import type { Building } from './economy.ts';
import { cellX, cellZ, landOf, NAV_CELLS_PER_SIDE, ROAD_PAVED, roadCells } from './nav.ts';
import { doorOfX, doorOfZ, mayLayRoadAt } from './placement.ts';
import { originX, originZ } from './streets.ts';
import { DEPOSITS, townX, townZ } from './terrain.ts';
import type { Side } from './types.ts';
import type { World } from './world.ts';

// A road that finds its own way. The player points at two places; the ends are drawn to what is there (a building's
// door, a road already laid, the line of a street) and the way between them is the one a town would tread: along
// the lines half-way between the building squares, on roads that are there already where it can, round houses,
// fields, rock and water, with as few bends as it may.

/** What an end of a road was drawn to. */
export type EndKind = 'door' | 'keep' | 'road' | 'lane' | 'free';
export interface RoadEnd {
  x: number;
  z: number;
  kind: EndKind;
}

const N = NAV_CELLS_PER_SIDE;
const CELL = ROADS.cellM;
const G = TOWN.gridM;

const cellAt = (v: number): number => Math.min(N - 1, Math.max(0, Math.floor((v + MAP.halfM) / CELL)));
const indexAt = (x: number, z: number): number => cellAt(z) * N + cellAt(x);

/** The way in to the keep on each of its sides, m from its middle. */
const KEEP_WAY_M = TOWN.keepRadiusM + 1.5;

/** The lane of a road that runs along a street line: always the same of its two cells, so roads drawn twice fall on each other. */
const laneOf = (line: number): number => line - CELL / 2;

/** The nearest line half-way between two squares of the side's grid, in metres along one axis; the keep's own block has none inside it. */
function nearestLine(v: number, origin: number): number {
  const k = Math.round((v - origin) / G - 0.5) + 0.5;
  const first = STREETS.keepBlockHalf + 0.5;
  return origin + (Math.abs(k) < first ? Math.sign(k) * first : k) * G;
}

/** The free cell before a building's door: a step or two out from it where a turned building covers the doorstep itself. */
function doorstep(world: World, b: Building): RoadEnd {
  let x = doorOfX(b);
  let z = doorOfZ(b);
  for (let k = 0; k < 3 && world.nav.built[indexAt(x, z)] === 1; k++) {
    x += Math.sin(b.yawRad);
    z += Math.cos(b.yawRad);
  }
  return { x, z, kind: 'door' };
}

/**
 * Where a road pointed at (x, z) starts or ends: on a building, its door; by a road, on it; near a door, at the
 * door; near a line between the squares, on it; else the place itself.
 */
export function snapRoadEnd(world: World, side: Side, x: number, z: number): RoadEnd {
  const town = world.towns[side];
  let door: RoadEnd | null = null;
  let doorM: number = WAYS.doorSnapM;
  for (const b of town.plots) {
    if (!b) continue;
    if (hypot2(x - b.x, z - b.z) <= TOWN.buildingRadiusM) return doorstep(world, b);
    const step = doorstep(world, b);
    const d = hypot2(x - step.x, z - step.z);
    if (d < doorM) {
      doorM = d;
      door = step;
    }
  }
  // The keep: the middle of the side of its yard nearest the pointer.
  const kx = x - townX(side);
  const kz = z - townZ(side);
  if (town.keepHp > 0 && hypot2(kx, kz) <= TOWN.keepRadiusM + 1) {
    return Math.abs(kx) > Math.abs(kz) ? { x: townX(side) + Math.sign(kx) * KEEP_WAY_M, z: townZ(side), kind: 'keep' } : { x: townX(side), z: townZ(side) + (Math.sign(kz) || 1) * KEEP_WAY_M, kind: 'keep' };
  }
  // A road already there, unless a door is nearer still.
  const reach = Math.ceil(WAYS.roadSnapM / CELL);
  let road = -1;
  let roadM: number = Math.min(WAYS.roadSnapM, doorM);
  for (let dz = -reach; dz <= reach; dz++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const cx = cellAt(x) + dx;
      const cz = cellAt(z) + dz;
      if (cx < 0 || cz < 0 || cx >= N || cz >= N) continue;
      const i = cz * N + cx;
      if (world.nav.road[i] !== ROAD_PAVED) continue;
      const d = hypot2(cellX(i) - x, cellZ(i) - z);
      if (d < roadM) {
        roadM = d;
        road = i;
      }
    }
  }
  if (road >= 0) return { x: cellX(road), z: cellZ(road), kind: 'road' };
  if (door) return door;
  const here = indexAt(x, z);
  const end: RoadEnd = { x: cellX(here), z: cellZ(here), kind: 'free' };
  if (hypot2(kx, kz) > WAYS.gridReachM) return end;
  const lineX = nearestLine(x, originX(side));
  const lineZ = nearestLine(z, originZ(side));
  if (Math.abs(x - lineX) <= WAYS.lineSnapM) {
    end.x = laneOf(lineX);
    end.kind = 'lane';
  }
  if (Math.abs(z - lineZ) <= WAYS.lineSnapM) {
    end.z = laneOf(lineZ);
    end.kind = 'lane';
  }
  return end;
}

// ---- the search ------------------------------------------------------------
// A* over (cell, way it was entered): a bend costs, so the road runs straight where it can. The arrays are made when
// the first road is drawn and kept.

const DX = [1, 1, 0, -1, -1, -1, 0, 1] as const;
const DZ = [0, 1, 1, 1, 0, -1, -1, -1] as const;
const DIRS = 8;

interface Work {
  cost: Float32Array;
  from: Int32Array;
  stamp: Uint32Array;
  shut: Uint32Array;
  /** What it costs to lay a road over each cell, for this search; read once a cell. */
  ground: Float32Array;
  groundStamp: Uint32Array;
  field: Uint32Array;
}
let work: Work | null = null;
let run = 0;
/** Forest, rock outcrops and water, a price for each cell that never changes; -1 where no road can go. */
let land: Float32Array | null = null;

function landCosts(): Float32Array {
  if (land) return land;
  land = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const kind = landOf(i);
    land[i] = kind === 'shut' ? -1 : kind === 'wood' ? WAYS.forestCost : WAYS.openCost;
  }
  const r = TOWN.depositRadiusM;
  for (const d of DEPOSITS) {
    for (let x = d.x - r; x <= d.x + r; x += CELL) {
      for (let z = d.z - r; z <= d.z + r; z += CELL) {
        const i = indexAt(x, z);
        if ((land[i] as number) > 0 && hypot2(x - d.x, z - d.z) <= r) land[i] = WAYS.rockCost;
      }
    }
  }
  return land;
}

const heapCell: number[] = [];
const heapKey: number[] = [];

function push(state: number, key: number): void {
  let i = heapCell.length;
  heapCell.push(state);
  heapKey.push(key);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if ((heapKey[p] as number) <= key) break;
    heapCell[i] = heapCell[p] as number;
    heapKey[i] = heapKey[p] as number;
    i = p;
  }
  heapCell[i] = state;
  heapKey[i] = key;
}

function pop(): number {
  const top = heapCell[0] as number;
  const state = heapCell.pop() as number;
  const key = heapKey.pop() as number;
  const n = heapCell.length;
  if (n === 0) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= n) break;
    if (c + 1 < n && (heapKey[c + 1] as number) < (heapKey[c] as number)) c++;
    if ((heapKey[c] as number) >= key) break;
    heapCell[i] = heapCell[c] as number;
    heapKey[i] = heapKey[c] as number;
    i = c;
  }
  heapCell[i] = state;
  heapKey[i] = key;
  return top;
}

/** Marks the land of every farm and vineyard: a road goes round it. */
function markFields(world: World, w: Work): void {
  for (const town of world.towns) {
    for (const b of town.plots) {
      if (!b) continue;
      const c = Math.cos(b.yawRad);
      const s = Math.sin(b.yawRad);
      for (const strip of b.strips) {
        for (let u = -FIELDS.stripLengthM / 2; u <= FIELDS.stripLengthM / 2; u += 1.5) {
          for (let v = -FIELDS.stripWidthM / 2; v <= FIELDS.stripWidthM / 2; v += 1.5) w.field[indexAt(strip.x + u * c + v * s, strip.z - u * s + v * c)] = run;
        }
      }
    }
  }
}

/**
 * The cells of the best way for a road from one end to the other, in order; with no second end, to the nearest road
 * (or the keep). Null when there is none within reach. Cells that are road already are part of it, and free to lay.
 */
export function planRoad(world: World, side: Side, from: RoadEnd, to: RoadEnd | null): number[] | null {
  const nav = world.nav;
  const wild = landCosts();
  const w = (work ??= { cost: new Float32Array(N * N * DIRS), from: new Int32Array(N * N * DIRS), stamp: new Uint32Array(N * N * DIRS), shut: new Uint32Array(N * N * DIRS), ground: new Float32Array(N * N), groundStamp: new Uint32Array(N * N), field: new Uint32Array(N * N) });
  run++;
  heapCell.length = 0;
  heapKey.length = 0;
  markFields(world, w);
  // The keep has a way in on each side: a road from it, or to it, takes whichever is best.
  const yard = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => indexAt(townX(side) + (a as number) * KEEP_WAY_M, townZ(side) + (b as number) * KEEP_WAY_M));
  const start = indexAt(from.x, from.z);
  const goal = to ? indexAt(to.x, to.z) : -1;
  if (start === goal) return [start];
  const starts = from.kind === 'keep' ? yard : [start];
  const ends = !to ? (from.kind === 'keep' ? [] : yard) : to.kind === 'keep' ? yard : [goal];
  const reach = to ? WAYS.marginCells : WAYS.seekCells;
  const [sx, sz] = [start % N, (start / N) | 0];
  const [gx, gz] = goal >= 0 ? [goal % N, (goal / N) | 0] : [sx, sz];
  const x0 = Math.max(0, Math.min(sx, gx) - reach);
  const x1 = Math.min(N - 1, Math.max(sx, gx) + reach);
  const z0 = Math.max(0, Math.min(sz, gz) - reach);
  const z1 = Math.min(N - 1, Math.max(sz, gz) + reach);
  const ox = originX(side);
  const oz = originZ(side);

  /** What a cell costs to lead the road over, below 0 where it cannot go. */
  const groundOf = (cx: number, cz: number): number => {
    const i = cz * N + cx;
    if (w.groundStamp[i] === run) return w.ground[i] as number;
    w.groundStamp[i] = run;
    const x = cellX(i);
    const z = cellZ(i);
    let g = wild[i] as number;
    if (nav.road[i] === ROAD_PAVED) g = WAYS.laidCost;
    else if (g >= 0) {
      if (nav.built[i] === 1 || ((nav.wallHp[i] as number) > 0 && nav.wallGate[i] !== 1) || !mayLayRoadAt(side, x, z)) g = -1;
      else {
        // Near the town the road keeps to the lines between the squares, and off the squares themselves: houses go there.
        if (g === WAYS.openCost && hypot2(x - townX(side), z - townZ(side)) <= WAYS.gridReachM) {
          const off = Math.min(Math.abs(x - laneOf(nearestLine(x, ox))), Math.abs(z - laneOf(nearestLine(z, oz))));
          g = off < 0.1 ? WAYS.laneCost : WAYS.squareCost;
        }
        if (w.field[i] === run) g += WAYS.fieldCost;
        // Not along a wall: a step off every house it passes.
        let near = false;
        for (let k = 0; k < DIRS && !near; k++) {
          const nx = cx + (DX[k] as number);
          const nz = cz + (DZ[k] as number);
          if (nx >= 0 && nz >= 0 && nx < N && nz < N && nav.built[nz * N + nx] === 1) near = true;
        }
        if (near) g += WAYS.wallsideCost;
      }
    }
    w.ground[i] = g;
    return g;
  };

  for (const cell of starts) {
    if (cell !== start && groundOf(cell % N, (cell / N) | 0) < 0) continue;
    for (let d = 0; d < DIRS; d++) {
      const s = cell * DIRS + d;
      w.cost[s] = 0;
      w.from[s] = -1;
      w.stamp[s] = run;
      push(s, 0);
    }
  }
  let last = -1;
  let looked = 0;
  while (heapCell.length > 0 && ++looked < WAYS.maxLooked) {
    const state = pop();
    if (w.shut[state] === run) continue;
    w.shut[state] = run;
    const cell = (state / DIRS) | 0;
    const dir = state % DIRS;
    const begun = w.from[state] !== -1;
    if (ends.includes(cell) || (goal < 0 && begun && nav.road[cell] === ROAD_PAVED)) {
      last = state;
      break;
    }
    const cx = cell % N;
    const cz = (cell / N) | 0;
    const here = w.cost[state] as number;
    for (let k = 0; k < DIRS; k++) {
      let bend = Math.abs(k - dir);
      if (bend > 4) bend = 8 - bend;
      // Never sharper than a right angle, but for the first step.
      if (bend > 2 && begun) continue;
      const nx = cx + (DX[k] as number);
      const nz = cz + (DZ[k] as number);
      if (nx < x0 || nz < z0 || nx > x1 || nz > z1) continue;
      const g = groundOf(nx, nz);
      if (g < 0) continue;
      const slant = (k & 1) === 1;
      // No squeezing between two corners.
      if (slant && (groundOf(cx, nz) < 0 || groundOf(nx, cz) < 0)) continue;
      const cost = here + g * (slant ? Math.SQRT2 : 1) + (begun ? (WAYS.bendCost[bend] as number) : 0);
      const next = (nz * N + nx) * DIRS + k;
      if (w.stamp[next] === run && cost >= (w.cost[next] as number)) continue;
      w.stamp[next] = run;
      w.cost[next] = cost;
      w.from[next] = state;
      const ax = Math.abs(nx - gx);
      const az = Math.abs(nz - gz);
      push(next, cost + (goal >= 0 ? (Math.max(ax, az) + (Math.SQRT2 - 1) * Math.min(ax, az)) * WAYS.guess : 0));
    }
  }
  if (last < 0) return null;
  const cells: number[] = [];
  for (let s = last; s !== -1; s = w.from[s] as number) {
    const cell = (s / DIRS) | 0;
    if (cells[cells.length - 1] !== cell) cells.push(cell);
  }
  return cells.reverse();
}

const straight: number[] = [];
let memoWorld: World | null = null;
let memoKey = '';
let memoWay: number[] = [];

/**
 * The cells a guided road from one end to the other would lay (none of them road yet). An end pointed at twice, the
 * same door, means: to the nearest road. Where no way is found, a straight line, as a road drawn without the grid.
 */
export function wayCells(world: World, side: Side, from: RoadEnd, to: RoadEnd): readonly number[] {
  const key = `${world.nav.version}|${side}|${from.x}|${from.z}|${to.x}|${to.z}`;
  if (world === memoWorld && key === memoKey) return memoWay;
  memoWorld = world;
  memoKey = key;
  const same = indexAt(from.x, from.z) === indexAt(to.x, to.z);
  const way = planRoad(world, side, from, same ? null : to);
  if (way) memoWay = way.filter((i) => world.nav.road[i] !== ROAD_PAVED && world.nav.built[i] !== 1);
  else {
    roadCells(world.nav, from.x, from.z, to.x, to.z, straight);
    memoWay = [...straight];
  }
  return memoWay;
}
