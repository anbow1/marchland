import type { BufferGeometry } from 'three/webgpu';
import { surfacePaint } from './buildingParts.ts';
import { MeshBuilder } from './meshBuilder.ts';
import { EMBER_LAYER, GLASS_LAYER, type SurfaceLibrary } from './surfaces.ts';

// The houses' side and back windows. The Blender models have theirs on the front only, so a street seen from behind
// was a row of blind walls. Each one is a leaded pane between a sill and a lintel with a pair of shutters; behind some a
// candle burns. Taken over from mediveal-village, whose houses are the same models.

/** One window: its middle (m, the model's own space), how wide and how high, whether it faces sideways, whether it is lit. */
type Window = readonly [x: number, y: number, z: number, wide: number, high: number, side: 0 | 1, lit: 0 | 1];

/** By the house's level, with 'b' for its second look. */
const WINDOWS: Readonly<Record<string, readonly Window[]>> = {
  '1': [
    [-3.54, 1.75, -1.05, 0.84, 0.94, 1, 0],
    [-3.54, 1.75, 1.05, 0.84, 0.94, 1, 1],
    [3.54, 1.75, -1.05, 0.84, 0.94, 1, 0],
    [3.54, 1.75, 1.05, 0.84, 0.94, 1, 0],
    [-3.54, 3.85, 0, 0.78, 0.86, 1, 0],
    [3.54, 3.85, 0, 0.78, 0.86, 1, 1],
    [-1.65, 1.75, -2.54, 0.86, 0.94, 0, 0],
    [0, 1.75, -2.54, 0.86, 0.94, 0, 0],
    [1.65, 1.75, -2.54, 0.86, 0.94, 0, 0],
  ],
  '2': [
    [-3.86, 1.75, -1.15, 0.86, 0.98, 1, 0],
    [-3.86, 1.75, 1.15, 0.86, 0.98, 1, 0],
    [3.86, 1.75, -1.15, 0.86, 0.98, 1, 0],
    [3.86, 1.75, 1.15, 0.86, 0.98, 1, 1],
    [-3.86, 4.15, -0.82, 0.82, 0.94, 1, 0],
    [-3.86, 4.15, 0.82, 0.82, 0.94, 1, 1],
    [3.86, 4.15, -0.82, 0.82, 0.94, 1, 0],
    [3.86, 4.15, 0.82, 0.82, 0.94, 1, 0],
    [-2.25, 1.75, -2.76, 0.86, 0.98, 0, 0],
    [0, 1.75, -2.76, 0.86, 0.98, 0, 0],
    [2.25, 1.75, -2.76, 0.86, 0.98, 0, 0],
  ],
  '3': [
    [-3.88, 1.8, -1.15, 0.88, 1.02, 1, 0],
    [-3.88, 1.8, 1.15, 0.88, 1.02, 1, 0],
    [3.88, 1.8, -1.15, 0.88, 1.02, 1, 0],
    [3.88, 1.8, 1.15, 0.88, 1.02, 1, 0],
    [-3.88, 4.25, -1.2, 0.9, 1.06, 1, 1],
    [-3.88, 4.25, 1.2, 0.9, 1.06, 1, 0],
    [3.88, 4.25, -1.2, 0.9, 1.06, 1, 0],
    [3.88, 4.25, 1.2, 0.9, 1.06, 1, 1],
    [-3.88, 6.45, -0.85, 0.82, 0.94, 1, 0],
    [-3.88, 6.45, 0.85, 0.82, 0.94, 1, 0],
    [3.88, 6.45, -0.85, 0.82, 0.94, 1, 0],
    [3.88, 6.45, 0.85, 0.82, 0.94, 1, 1],
    [2.2, 4.25, 3.02, 0.9, 1.06, 0, 1],
    [-2.15, 1.8, -2.76, 0.88, 1.02, 0, 0],
    [0, 1.8, -2.76, 0.88, 1.02, 0, 0],
    [2.15, 1.8, -2.76, 0.88, 1.02, 0, 0],
    [-2.25, 4.25, -3.02, 0.9, 1.06, 0, 0],
    [0, 4.25, -3.02, 0.9, 1.06, 0, 1],
    [2.25, 4.25, -3.02, 0.9, 1.06, 0, 0],
  ],
  '1b': [
    [0, 3.75, 3.56, 0.8, 0.88, 0, 1],
    [-1.1, 1.65, -3.56, 0.84, 0.94, 0, 0],
    [1.1, 1.65, -3.56, 0.84, 0.94, 0, 0],
    [0, 3.75, -3.56, 0.8, 0.88, 0, 0],
    [-2.64, 1.65, -2.05, 0.84, 0.94, 1, 0],
    [-2.64, 1.65, 0, 0.84, 0.94, 1, 1],
    [-2.64, 1.65, 2.05, 0.84, 0.94, 1, 0],
    [2.64, 1.65, -2.05, 0.84, 0.94, 1, 0],
    [2.64, 1.65, 0, 0.84, 0.94, 1, 0],
    [2.64, 1.65, 2.05, 0.84, 0.94, 1, 1],
  ],
  '2b': [
    [-0.82, 6.35, 3.88, 0.8, 0.9, 0, 1],
    [0.82, 6.35, 3.88, 0.8, 0.9, 0, 0],
    [-1.25, 1.7, -3.88, 0.86, 0.98, 0, 0],
    [1.25, 1.7, -3.88, 0.86, 0.98, 0, 0],
    [-1.25, 4.15, -3.88, 0.88, 1.02, 0, 1],
    [1.25, 4.15, -3.88, 0.88, 1.02, 0, 0],
    [-0.82, 6.35, -3.88, 0.8, 0.9, 0, 0],
    [0.82, 6.35, -3.88, 0.8, 0.9, 0, 0],
    [-2.88, 1.7, -2.35, 0.88, 1.02, 1, 0],
    [-2.88, 1.7, 0, 0.88, 1.02, 1, 0],
    [-2.88, 1.7, 2.35, 0.88, 1.02, 1, 0],
    [2.88, 1.7, -2.35, 0.88, 1.02, 1, 0],
    [2.88, 1.7, 0, 0.88, 1.02, 1, 0],
    [2.88, 1.7, 2.35, 0.88, 1.02, 1, 0],
    [-2.88, 4.15, -2.35, 0.88, 1.02, 1, 0],
    [-2.88, 4.15, 0, 0.88, 1.02, 1, 1],
    [-2.88, 4.15, 2.35, 0.88, 1.02, 1, 0],
    [2.88, 4.15, -2.35, 0.88, 1.02, 1, 0],
    [2.88, 4.15, 0, 0.88, 1.02, 1, 1],
    [2.88, 4.15, 2.35, 0.88, 1.02, 1, 0],
  ],
  '3b': [
    [1.55, 4.15, 4.08, 0.88, 1.04, 0, 1],
    [-1.65, 6.2, 4.24, 0.9, 1.06, 0, 0],
    [1.65, 6.2, 4.24, 0.9, 1.06, 0, 1],
    [-0.9, 8.4, 4.34, 0.82, 0.94, 0, 1],
    [0.9, 8.4, 4.34, 0.82, 0.94, 0, 0],
    [-1.25, 1.65, -3.88, 0.86, 0.98, 0, 0],
    [1.25, 1.65, -3.88, 0.86, 0.98, 0, 0],
    [-1.35, 4.15, -3.88, 0.88, 1.02, 0, 0],
    [1.35, 4.15, -3.88, 0.88, 1.02, 0, 1],
    [-1.7, 6.2, -3.88, 0.88, 1.04, 0, 0],
    [0, 6.2, -3.88, 0.88, 1.04, 0, 1],
    [1.7, 6.2, -3.88, 0.88, 1.04, 0, 0],
    [0, 8.4, -3.88, 0.82, 0.94, 0, 0],
    [-2.88, 1.6, -2.4, 0.86, 0.96, 1, 0],
    [-2.88, 1.6, 0, 0.86, 0.96, 1, 0],
    [-2.88, 1.6, 2.4, 0.86, 0.96, 1, 0],
    [2.88, 1.45, -2.05, 0.84, 0.84, 1, 0],
    [2.88, 1.45, 0.55, 0.84, 0.84, 1, 0],
    [-3.02, 4.15, -2.45, 0.88, 1.04, 1, 0],
    [-3.02, 4.15, 0, 0.88, 1.04, 1, 1],
    [-3.02, 4.15, 2.45, 0.88, 1.04, 1, 0],
    [3.02, 4.15, -2.45, 0.88, 1.04, 1, 1],
    [3.02, 4.15, 0, 0.88, 1.04, 1, 0],
    [3.02, 4.15, 2.45, 0.88, 1.04, 1, 1],
    [-3.22, 6.2, -2.45, 0.9, 1.06, 1, 0],
    [-3.22, 6.2, 0, 0.9, 1.06, 1, 0],
    [-3.22, 6.2, 2.45, 0.9, 1.06, 1, 1],
    [3.22, 6.2, -2.45, 0.9, 1.06, 1, 0],
    [3.22, 6.2, 0, 0.9, 1.06, 1, 1],
    [3.22, 6.2, 2.45, 0.9, 1.06, 1, 0],
  ],
};

const PANE = 0x2c4154;
/** Through the glow of surfaces.ts: a soft yellow, not the red of a forge. */
const CANDLE = 0xb9bccd;
/** Tints over the scans of beams and boards, as the models' own (tools/blender/buildings.py). */
const FRAME = 0xd8cfc6;
const SHUTTER = 0xb8a898;

/** The windows added to a house of this level and look ('1' … '3b'), or null where it has none. */
export function houseWindows(look: string, lib: SurfaceLibrary): BufferGeometry | null {
  const windows = WINDOWS[look];
  if (!windows) return null;
  const b = new MeshBuilder(
    0,
    new Map([
      [PANE, { layer: GLASS_LAYER, sizeM: 1, tintHex: PANE }],
      [CANDLE, { layer: EMBER_LAYER, sizeM: 1, tintHex: CANDLE }],
      [FRAME, surfacePaint(lib, 'beam', FRAME)],
      [SHUTTER, surfacePaint(lib, 'boards', SHUTTER)],
    ]),
  );
  for (const [x, y, z, wide, high, side, lit] of windows) {
    /** A box in the wall's own directions: along it, up, and out of it. */
    const put = (along: number, up: number, w: number, h: number, thick: number, hex: number): void => {
      if (side) b.box(x, y + up - h / 2, z + along, thick, h, w, hex);
      else b.box(x + along, y + up - h / 2, z, w, h, thick, hex);
    };
    put(0, 0, wide, high, 0.16, lit ? CANDLE : PANE);
    put(0, 0, 0.055, high, 0.205, FRAME);
    put(0, 0, wide, 0.055, 0.205, FRAME);
    put(0, -high / 2 - 0.055, wide + 0.28, 0.11, 0.32, FRAME);
    put(0, high / 2 + 0.065, wide + 0.26, 0.13, 0.29, FRAME);
    const leaf = Math.min(0.32, wide * 0.34);
    for (const s of [-1, 1]) put(s * (wide / 2 + 0.05 + leaf / 2), 0, leaf, high + 0.02, 0.2, SHUTTER);
  }
  return b.build();
}
