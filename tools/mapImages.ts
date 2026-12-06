// Draws every map layout from above, from the same terrain functions the game plays on, into
// blueprint/maps/<layout>.png (one pixel a metre), for the blueprint of the game (blueprint/MAPS.md):
//
//   npm run maps        all layouts (each in its own process: the layout is fixed when the terrain loads)
//
// Shading: the hills lit from the north-west; water blue; woods green by their cover; the sheer rock of the
// mountains and crags grey, the outcrops of stone light and of ore rust; the field between the towns a lighter
// band. Marks: each side's keep (player blue, computers red and gold), the other places the player's keep may
// stand (rings), the places in the middle (white diamonds), the river's crossings (yellow), the fortress's walls.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../blueprint/maps/', import.meta.url);

if (!process.env.MARCHLAND_MAP) {
  const { LAYOUTS } = await import('../src/sim/layout.ts');
  mkdirSync(OUT, { recursive: true });
  for (const layout of LAYOUTS) {
    execFileSync(fileURLToPath(new URL('../node_modules/.bin/vite-node', import.meta.url)), [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, MARCHLAND_MAP: layout } });
  }
  process.exit(0);
}

const { MAP } = await import('../src/config.ts');
const { LAYOUT, START } = await import('../src/sim/layout.ts');
const T = await import('../src/sim/terrain.ts');
const { createPoints } = await import('../src/sim/points.ts');
const F = await import('../src/sim/fortress.ts');

const size = Math.round(MAP.sizeM);
const half = MAP.halfM;
const rgb = new Uint8Array(size * size * 3);
const at = (px: number): number => -half + px + 0.5;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const put = (px: number, pz: number, r: number, g: number, b: number): void => {
  if (px < 0 || pz < 0 || px >= size || pz >= size) return;
  const i = (pz * size + px) * 3;
  rgb[i] = Math.max(0, Math.min(255, Math.round(r)));
  rgb[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
  rgb[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
};

// The ground.
for (let pz = 0; pz < size; pz++) {
  const z = at(pz);
  for (let px = 0; px < size; px++) {
    const x = at(px);
    const h = T.heightAtM(x, z);
    // Lit from the north-west (−x, −z): the slope's fall towards the light brightens it.
    const dx = T.heightAtM(x + 1, z) - T.heightAtM(x - 1, z);
    const dz = T.heightAtM(x, z + 1) - T.heightAtM(x, z - 1);
    const light = Math.max(0.55, Math.min(1.3, 1 - (dx + dz) * 0.35));
    let r = 118;
    let g = 142;
    let b = 74;
    // Higher ground a little paler.
    const up = Math.max(0, Math.min(1, h / 40));
    r = mix(r, 160, up);
    g = mix(g, 160, up);
    b = mix(b, 118, up);
    const cover = T.forestCoverAt(x, z);
    if (cover > 0.5) {
      const t = Math.min(1, (cover - 0.5) * 2.5);
      r = mix(r, 44, t);
      g = mix(g, 84, t);
      b = mix(b, 46, t);
    }
    const cliff = T.cliffKind(x, z);
    if (cliff) {
      const grey = cliff === 'mountain' ? 128 : 112;
      r = grey;
      g = grey;
      b = grey + 6;
    }
    if (T.isRock(x, z)) {
      const d = T.depositNear('ore', x, z, 0);
      [r, g, b] = d ? [150, 92, 60] : [196, 190, 176];
    }
    if (T.isWater(x, z) && h < T.WATER_LEVEL_M) {
      const deep = Math.max(0, Math.min(1, (T.WATER_LEVEL_M - h) / 2.5));
      put(px, pz, mix(98, 40, deep), mix(150, 86, deep), mix(196, 150, deep));
      continue;
    }
    put(px, pz, r * light, g * light, b * light);
  }
}

const toPx = (v: number): number => Math.round(v + half - 0.5);
const disc = (x: number, z: number, radiusM: number, r: number, g: number, b: number, ring = false): void => {
  const cx = toPx(x);
  const cz = toPx(z);
  const n = Math.ceil(radiusM) + 1;
  for (let dz = -n; dz <= n; dz++) {
    for (let dx = -n; dx <= n; dx++) {
      const d = Math.hypot(dx, dz);
      if (d > radiusM || (ring && d < radiusM - 2.5)) continue;
      put(cx + dx, cz + dz, r, g, b);
    }
  }
};
const diamond = (x: number, z: number, n: number, r: number, g: number, b: number): void => {
  for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) if (Math.abs(dx) + Math.abs(dz) <= n) put(toPx(x) + dx, toPx(z) + dz, r, g, b);
};

// The fortress's two rings of wall.
if (T.HAS_FORTRESS) {
  for (let pz = 1; pz < size - 1; pz++) {
    for (let px = 1; px < size - 1; px++) {
      for (const ring of [F.OUTER, F.INNER]) {
        const inside = F.insideRing(ring, at(px), at(pz));
        if (inside && (!F.insideRing(ring, at(px + 1), at(pz)) || !F.insideRing(ring, at(px - 1), at(pz)) || !F.insideRing(ring, at(px), at(pz + 1)) || !F.insideRing(ring, at(px), at(pz - 1)))) {
          disc(at(px), at(pz), 1.2, 70, 62, 56);
        }
      }
    }
  }
}

// The places in the middle.
for (const p of createPoints()) diamond(p.x, p.z, 7, 250, 250, 250);

// The river's crossings (yellow rings: the places in the middle stand on them).
for (const [x, z] of T.RIVER_CROSSINGS) disc(x, z, 12, 232, 200, 70, true);

// The other places the player's keep may stand (two towns only).
if (T.SIDES.length === 2 && LAYOUT !== 'fortress') {
  MAP.startSites.forEach(([x, z], i) => {
    if (i !== START) disc(x, z, 9, 70, 110, 220, true);
  });
}

// The keeps.
const KEEP_COLOURS: readonly (readonly [number, number, number])[] = [
  [50, 90, 220],
  [210, 50, 40],
  [220, 170, 40],
];
for (const side of T.SIDES) {
  const [r, g, b] = KEEP_COLOURS[side] ?? [255, 255, 255];
  disc(T.townX(side), T.townZ(side), 12, 20, 20, 20);
  disc(T.townX(side), T.townZ(side), 10, r, g, b);
}

// PNG: 8-bit RGB, one filterless row after another.
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array): number => {
  let c = 0xffffffff;
  for (const byte of bytes) c = (CRC[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Uint8Array): Buffer => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(size, 0);
ihdr.writeUInt32BE(size, 4);
ihdr[8] = 8;
ihdr[9] = 2;
const raw = Buffer.alloc(size * (size * 3 + 1));
for (let pz = 0; pz < size; pz++) Buffer.from(rgb.buffer, pz * size * 3, size * 3).copy(raw, pz * (size * 3 + 1) + 1);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))]);
mkdirSync(OUT, { recursive: true });
writeFileSync(new URL(`${LAYOUT}.png`, OUT), png);
console.log(`wrote blueprint/maps/${LAYOUT}.png (${size} × ${size} m, ${(png.length / 1024).toFixed(0)} kB)`);
