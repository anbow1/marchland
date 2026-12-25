import { positionLocal, sin, time, uv, vec3 } from 'three/tsl';
import type { InstancedMesh } from 'three/webgpu';
import { MAP, TOWN } from '../config.ts';
import { fbm2 } from '../core/noise.ts';
import { Rng } from '../core/rng.ts';
import { HAS_RIVER, heightAtM, LAKE_SIDES, lakeShare, lakeX, lakeZ, RIVER_CROSSINGS, RIVER_REACH_M, riverPoint, WATER_LEVEL_M } from '../sim/terrain.ts';
import { cardTuft, flatGeometry, layTufts, sheetMaterial, squareOff, type Tuft } from './meadowView.ts';
import type { Quality } from './quality.ts';
import { gale } from './wind.ts';

// What grows at the water's edge: beds of reeds and bulrushes standing in the shallows, sedge on the wet bank, and
// lily pads out where it is deeper. In beds along the shore with open water between them, where people can get down
// to the lake. Cards painted in code, like the meadow's, and laid like them (meadowView.ts).

/** Columns of the sheet. */
const KINDS = 4;
const REED = 0;
const BULRUSH = 1;
const SEDGE = 2;
const PADS = 3;
const COLUMN_PX = 128;
const TALL_PX = 256;

/** Metres between the places a plant is tried at, by preset. */
const PITCH_M: Record<Quality, number> = { ultra: 0.8, high: 0.95, low: 1.2, minimal: 1.5 };
/** They thin out between these distances from the camera (m): taller than the meadow's tufts, seen from further off. */
const FADE_M: Record<Quality, readonly [number, number]> = { ultra: [400, 560], high: [260, 380], low: [200, 300], minimal: [160, 240] };
/** Reeds stand in water up to so deep, and so far up the bank; the pads float where it is between these depths (m). */
const REED_DEEP_M = 0.42;
const REED_DRY_M = 0.16;
const SEDGE_DRY_M = 0.42;
const PADS_FROM_M = 0.4;
const PADS_TO_M = 0.95;
/** The width of a clump and the height of its tallest stalks (m), before each one's own size. */
const SIZE: readonly (readonly [number, number])[] = [[1.9, 2.15], [1.7, 1.75], [1.5, 0.75], [1.7, 1]];
/** Tints over the painted sheet (linear). */
const TINT: readonly (readonly [number, number, number])[] = [[0.86, 0.92, 0.6], [0.78, 0.9, 0.6], [0.56, 0.68, 0.38], [0.66, 0.76, 0.52]];

function paintSheet(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const w = COLUMN_PX;
  const h = TALL_PX;
  canvas.width = w * KINDS;
  canvas.height = h;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const rng = new Rng(53);
  const blade = (x0: number, y0: number, x1: number, y1: number, bend: number, wide: number, style: string): void => {
    // A leaf tapering to its tip.
    g.fillStyle = style;
    const mx = (x0 + x1) / 2 + bend;
    const my = (y0 + y1) / 2;
    g.beginPath();
    g.moveTo(x0 - wide / 2, y0);
    g.quadraticCurveTo(mx - wide / 2, my, x1, y1);
    g.quadraticCurveTo(mx + wide / 2, my, x0 + wide / 2, y0);
    g.fill();
  };
  const tone = (r: number, gr: number, b: number, l: number): string => `rgb(${Math.round(r * l)}, ${Math.round(gr * l)}, ${Math.round(b * l)})`;
  const column = (k: number, paint: (x0: number) => void): void => {
    g.save();
    g.beginPath();
    g.rect(k * w, 0, w, h);
    g.clip();
    paint(k * w);
    g.restore();
  };
  // Common reed: tall stalks with leaves standing off them, last year's straw among the green, plumes on top.
  column(REED, (x0) => {
    for (let i = 0; i < 34; i++) {
      const from = rng.range(0.16, 0.84) * w;
      const top = rng.range(0.03, 0.34) * h;
      const lean = (from / w - 0.5) * 26 + rng.range(-8, 8);
      const old = rng.next() < 0.28;
      const l = rng.range(0.7, 1.1);
      const style = old ? tone(206, 186, 128, l) : tone(140, 160, 84, l);
      blade(x0 + from, h, x0 + from + lean, top, 0, 4, style);
      for (let k = 0; k < 4; k++) {
        const t = rng.range(0.25, 0.85);
        const lx = x0 + from + lean * t;
        const ly = h + (top - h) * t;
        const out = (rng.next() < 0.5 ? -1 : 1) * rng.range(12, 28);
        blade(lx, ly, lx + out, ly - rng.range(4, 34), out * 0.15, 4.5, style);
      }
      if (i % 2 === 0) {
        g.fillStyle = tone(156, 128, 104, rng.range(0.8, 1.1));
        g.beginPath();
        g.ellipse(x0 + from + lean, top + 9, 4, 13, lean * 0.012, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  // Bulrush: straight flat leaves and the brown clubs over them.
  column(BULRUSH, (x0) => {
    for (let i = 0; i < 40; i++) {
      const from = rng.range(0.2, 0.8) * w;
      const top = rng.range(0.12, 0.5) * h;
      const l = rng.range(0.65, 1.08);
      blade(x0 + from, h, x0 + from + (from / w - 0.5) * 50 + rng.range(-10, 10), top, rng.range(-5, 5), 5.5, tone(126, 156, 88, l));
    }
    for (let i = 0; i < 9; i++) {
      const from = rng.range(0.24, 0.76) * w;
      const top = rng.range(0.06, 0.3) * h;
      const lean = (from / w - 0.5) * 24;
      blade(x0 + from, h, x0 + from + lean, top, 0, 3.4, tone(150, 160, 96, 0.9));
      g.fillStyle = tone(112, 74, 42, rng.range(0.85, 1.15));
      g.beginPath();
      g.ellipse(x0 + from + lean, top + 18, 4.6, 14, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  // Sedge: a low sheaf arching over.
  column(SEDGE, (x0) => {
    for (let i = 0; i < 70; i++) {
      const from = rng.range(0.3, 0.7) * w;
      const out = (from / w - 0.5) * rng.range(90, 240);
      blade(x0 + from, h, x0 + from + out, rng.range(0.05, 0.6) * h, out * 0.05, 4.4, tone(138, 168, 84, rng.range(0.6, 1.08)));
    }
  });
  // Lily pads from above, a slit in each, and a white flower or two (the column is twice as tall as wide: drawn squashed).
  column(PADS, (x0) => {
    for (let i = 0; i < 15; i++) {
      const x = rng.range(0.14, 0.86) * w;
      const y = rng.range(0.12, 0.88) * h;
      const r = rng.range(9, 16);
      const a = rng.range(0, Math.PI * 2);
      g.save();
      g.translate(x0 + x, y);
      g.scale(1, 2);
      g.fillStyle = tone(112, 150, 74, rng.range(0.72, 1.08));
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, a + 0.22, a + Math.PI * 2 - 0.22);
      g.fill();
      if (i % 6 === 0) {
        g.fillStyle = 'rgb(240, 236, 224)';
        g.beginPath();
        g.arc(r * 0.3, r * 0.2, 4.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  });
  return canvas;
}

const noise = (x: number, z: number, sizeM: number, salt: number): number => fbm2(x / sizeM + salt, z / sizeM - salt, 3, MAP.terrainSeed + 311) * 0.5 + 0.5;

/** The plants of every shore of the map, a mesh for each square that has any: what stands, and the pads that float. */
export function buildReeds(quality: Quality): InstancedMesh[] {
  const rng = new Rng(MAP.terrainSeed + 313);
  const standing = new Map<string, Tuft[]>();
  const floating = new Map<string, Tuft[]>();
  const pitch = PITCH_M[quality];
  const plant = (x: number, z: number): void => {
    const roll = rng.next();
    const size = rng.range(0.72, 1.2);
    const yaw = rng.range(0, Math.PI * 2);
    const shade = rng.range(0.82, 1.12);
    const depth = WATER_LEVEL_M - heightAtM(x, z);
    if (depth < -SEDGE_DRY_M || depth > PADS_TO_M) return;
    // Beds of ten metres and more along the shore, as wide as the shallows let them be; ragged at their edges.
    const bed = noise(x, z, 13, 3.1) + (noise(x, z, 3.2, 7.7) - 0.5) * 0.25;
    if (depth > PADS_FROM_M && bed > 0.42) {
      if (roll < 0.34 * (noise(x, z, 6, 11.9) > 0.5 ? 1 : 0)) squareOff(floating, { x, z, size: size * 1.15, yaw, shade, kind: PADS });
      return;
    }
    if (depth <= REED_DEEP_M && depth >= -REED_DRY_M && bed > 0.47) {
      if (roll > Math.min(0.92, (bed - 0.47) * 14)) return;
      squareOff(standing, { x, z, size, yaw, shade, kind: noise(x, z, 9, 21.3) > 0.56 ? BULRUSH : REED });
      return;
    }
    // Between the beds and above them the wet bank grows sedge, thinner where it is drier.
    if (depth < 0.05 && roll < 0.3 * (1 + depth / SEDGE_DRY_M)) squareOff(standing, { x, z, size, yaw, shade, kind: SEDGE });
  };
  for (const side of LAKE_SIDES) {
    const reach = TOWN.lakeRadiusM * 1.6;
    for (let gz = -reach; gz < reach; gz += pitch) {
      for (let gx = -reach; gx < reach; gx += pitch) {
        const x = lakeX(side) + gx + rng.next() * pitch;
        const z = lakeZ(side) + gz + rng.next() * pitch;
        // The lake's own shore only: a hollow of the hills that dips as low is dry land (landView.ts).
        const share = lakeShare(x, z);
        if (share > 0.7 && share < 1.03) plant(x, z);
      }
    }
  }
  if (HAS_RIVER) {
    // Only where the river's water is: the hollows behind its banks lie as low and are dry.
    const across = RIVER_REACH_M;
    for (let s = -MAP.halfM - 30; s < MAP.halfM + 30; s += pitch) {
      for (let a = -across; a < across; a += pitch) {
        const [x, z] = riverPoint(s + rng.next() * pitch, a + rng.next() * pitch);
        // The fords and the causeway stay clear: people and armies cross there.
        if (RIVER_CROSSINGS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < MAP.crossingHalfM + MAP.riverHalfWidthM)) continue;
        plant(x, z);
      }
    }
  }
  const [, gone] = FADE_M[quality];
  const reeds = sheetMaterial('reeds', paintSheet(), KINDS, FADE_M[quality], 0.45);
  // A slow lean to and fro, more the higher up the stalk (three places the instance first: this is in the world's metres).
  const up = uv().y;
  const sway = gale.mul(1.8).add(1).mul(sin(time.mul(1.1).add(positionLocal.x.mul(0.35)).add(positionLocal.z.mul(0.27))).add(sin(time.mul(2.3).add(positionLocal.x.mul(0.9))).mul(0.35)));
  reeds.positionNode = positionLocal.add(vec3(sway.mul(up).mul(up).mul(0.07), 0, sway.mul(up).mul(up).mul(0.045)));
  const pads = sheetMaterial('lily pads', paintSheet(), KINDS, FADE_M[quality], 1);
  const flat = flatGeometry([-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]);
  const tint = (t: Tuft): readonly [number, number, number] => TINT[t.kind] as readonly [number, number, number];
  return [
    ...layTufts('reeds', standing, cardTuft(5, 0.3, 0.42), reeds, gone, (t, p, s, colour) => {
      const [wide, tall] = SIZE[t.kind] as readonly [number, number];
      p.set(t.x, heightAtM(t.x, t.z) - 0.06, t.z);
      s.set(wide * t.size, tall * t.size, wide * t.size);
      const [r, g, b] = tint(t);
      colour.setRGB(r * t.shade, g * t.shade, b * t.shade);
    }),
    ...layTufts('lily pads', floating, flat, pads, gone, (t, p, s, colour) => {
      const [wide] = SIZE[PADS] as readonly [number, number];
      p.set(t.x, WATER_LEVEL_M + 0.025, t.z);
      s.set(wide * t.size, 1, wide * t.size);
      const [r, g, b] = tint(t);
      colour.setRGB(r * t.shade, g * t.shade, b * t.shade);
    }),
  ];
}
