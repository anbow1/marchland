import { describe, expect, it } from 'vitest';
import { ROADS, TOWN } from '../src/config.ts';
import { cmdBuild, cmdBuildWay, wayCost } from '../src/sim/commands.ts';
import type { Building } from '../src/sim/economy.ts';
import { cellX, cellZ, isBuiltOn, ROAD_PAVED } from '../src/sim/nav.ts';
import { doorOfX, doorOfZ } from '../src/sim/placement.ts';
import { planRoad, snapRoadEnd, wayCells } from '../src/sim/roadPlan.ts';
import { originX, originZ, streetYaw } from '../src/sim/streets.ts';
import { townX, townZ } from '../src/sim/terrain.ts';
import { type BuildingKind, PLAYER } from '../src/sim/types.ts';
import { createWorld, type World } from '../src/sim/world.ts';

const G = TOWN.gridM;
const ox = originX(PLAYER);
const oz = originZ(PLAYER);

function town(): World {
  const world = createWorld({ seed: 1, difficulty: 'normal', computerPlays: false });
  const stock = world.towns[PLAYER].stock;
  stock.wood = stock.stone = stock.gold = stock.planks = 5000;
  return world;
}

/** A building on a square of the grid, its door on the street nearest `yaw`. */
function put(world: World, kind: BuildingKind, i: number, j: number, yaw = 0): Building {
  const x = ox + i * G;
  const z = oz + j * G;
  expect(cmdBuild(world, PLAYER, kind, x, z, streetYaw(PLAYER, x, z, yaw))).toBe('ok');
  return world.towns[PLAYER].plots.find((b) => b && b.x === x && b.z === z) as Building;
}

const gap = (cells: readonly number[], x: number, z: number): number => Math.min(...cells.map((c) => Math.hypot(cellX(c) - x, cellZ(c) - z)));

describe('a road that finds its own way', () => {
  it('starts and ends at the doors of the buildings pointed at', () => {
    const world = town();
    const a = put(world, 'house', 2, -1, -Math.PI / 2);
    const b = put(world, 'house', 3, -2, 0);
    const from = snapRoadEnd(world, PLAYER, a.x + 2, a.z - 1);
    const to = snapRoadEnd(world, PLAYER, b.x, b.z);
    expect(from).toMatchObject({ kind: 'door', x: doorOfX(a), z: doorOfZ(a) });
    expect(to.kind).toBe('door');
    const cost = wayCost(world, PLAYER, from, to);
    const cells = [...wayCells(world, PLAYER, from, to)];
    expect(cost).toBe(Math.ceil(cells.length * ROADS.stonePerCell));
    const before = world.towns[PLAYER].stock.stone;
    expect(cmdBuildWay(world, PLAYER, from, to)).toBe('ok');
    expect(before - world.towns[PLAYER].stock.stone).toBe(cost);
    // What was shown is what was laid, from doorstep to doorstep, and through no house.
    for (const c of cells) {
      expect(world.nav.road[c]).toBe(ROAD_PAVED);
      expect(isBuiltOn(world.nav, cellX(c), cellZ(c))).toBe(false);
    }
    expect(gap(cells, doorOfX(a), doorOfZ(a))).toBeLessThan(ROADS.cellM);
    expect(gap(cells, doorOfX(b), doorOfZ(b))).toBeLessThan(ROADS.cellM);
    // Laid once, it is there: the same road again costs nothing.
    expect(wayCost(world, PLAYER, from, to)).toBe(0);
  });

  it('runs between the squares of the grid, not over them', () => {
    const world = town();
    const from = snapRoadEnd(world, PLAYER, ox + 1.5 * G + 1, oz - 3.5 * G);
    const to = snapRoadEnd(world, PLAYER, ox + 4.5 * G, oz - 1.5 * G + 2);
    expect(from.kind).toBe('lane');
    expect(to.kind).toBe('lane');
    const cells = planRoad(world, PLAYER, from, to) as number[];
    for (const c of cells) {
      const i = Math.round((cellX(c) - ox) / G);
      const j = Math.round((cellZ(c) - oz) / G);
      // A house's half-width clear of every dot.
      expect(Math.max(Math.abs(cellX(c) - ox - i * G), Math.abs(cellZ(c) - oz - j * G))).toBeGreaterThan(TOWN.buildingRadiusM);
    }
  });

  it('goes round what is built and takes the roads that are there', () => {
    const world = town();
    const a = put(world, 'house', 2, -1, -Math.PI / 2);
    const b = put(world, 'house', 2, -3, -Math.PI / 2);
    const c = put(world, 'house', 4, -2, 0);
    const [endA, endB, endC] = [a, b, c].map((h) => snapRoadEnd(world, PLAYER, h.x, h.z)) as [ReturnType<typeof snapRoadEnd>, ReturnType<typeof snapRoadEnd>, ReturnType<typeof snapRoadEnd>];
    const alone = wayCells(world, PLAYER, endC, endB).length;
    cmdBuildWay(world, PLAYER, endA, endB);
    // The road past A's and B's doors serves C as well.
    expect(wayCells(world, PLAYER, endC, endB).length).toBeLessThan(alone);
  });

  it('joins a building pointed at twice to the nearest road, or to the keep', () => {
    const world = town();
    const a = put(world, 'house', 3, -2, 0);
    const end = snapRoadEnd(world, PLAYER, a.x, a.z);
    const first = [...wayCells(world, PLAYER, end, end)];
    expect(first.length).toBeGreaterThan(3);
    expect(gap(first, townX(PLAYER), townZ(PLAYER))).toBeLessThan(TOWN.keepRadiusM + 4);
    cmdBuildWay(world, PLAYER, end, end);
    const b = put(world, 'house', 4, -1, Math.PI);
    const other = snapRoadEnd(world, PLAYER, b.x, b.z);
    const second = wayCells(world, PLAYER, other, other);
    // A short one, to the road just laid.
    expect(second.length).toBeGreaterThan(0);
    expect(second.length).toBeLessThan(first.length);
  });

  it('keeps off fields, and says no to a road at the enemy’s keep or without the stone', () => {
    const world = town();
    const farm = put(world, 'farm', 5, -5, Math.PI / 2);
    expect(farm.strips.length).toBeGreaterThan(0);
    const strip = farm.strips[0] as { x: number; z: number };
    const from = snapRoadEnd(world, PLAYER, strip.x - 12, strip.z - 20);
    const to = snapRoadEnd(world, PLAYER, strip.x + 12, strip.z + 20);
    for (const c of planRoad(world, PLAYER, from, to) as number[]) expect(farm.strips.some((s) => Math.hypot(cellX(c) - s.x, cellZ(c) - s.z) < 1.5)).toBe(false);
    const end = snapRoadEnd(world, PLAYER, farm.x, farm.z);
    expect(cmdBuildWay(world, PLAYER, end, { x: townX(1), z: townZ(1) - 20, kind: 'free' })).toBe('tooFar');
    world.towns[PLAYER].stock.stone = 0;
    expect(cmdBuildWay(world, PLAYER, end, end)).toBe('cannotAfford');
  });
});
