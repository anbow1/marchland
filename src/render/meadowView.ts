import { attribute, cameraPosition, float, mix, positionWorld, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4, MeshStandardNodeMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three/webgpu';
import { MAP, POINTS, TOWN } from '../config.ts';
import { fbm2 } from '../core/noise.ts';
import { Rng } from '../core/rng.ts';
import { THREE_TOWNS } from '../sim/setting.ts';
import { DEPOSITS, forestCoverAt, heapShare, heightAtM, isImpassable, lakeShare, pointX, pointZ, townX, townZ, WATER_LEVEL_M } from '../sim/terrain.ts';
import { CHUNK_M } from './chunks.ts';
import { markStaticInstances } from './instancing.ts';
import type { Quality } from './quality.ts';

// What stands up out of the meadow, so open land is not one green sheet from a strategy camera: tussocks of long
// grass, and drifts of flowers (yarrow, buttercups, clover), each a few cards painted in code, leaning out from one root. The blades
// of grassView.ts are finer than a pixel from there and are off; these are a metre or two across and carry on to
// where they too would only shimmer. One mesh a square of the map, one material: a square is one draw. They are
// cleared by buildings, roads and fields like the bushes (clearings.ts) and cast no shadows.

/** What a tuft is: its column in the painted sheet. */
const KINDS = 4;
type Kind = 0 | 1 | 2 | 3;
const GRASS: Kind = 0;
/** One column of the sheet (px). */
const COLUMN_PX = 128;

/** Metres between the places a tuft is tried at, by preset (a fifth of them take one): the drifts are as wide on each, only thinner. */
const PITCH_M: Record<Quality, number> = { ultra: 1.75, high: 2.3, low: 3, minimal: 4 };
/** The tufts thin out between these distances from the camera (m). */
const FADE_M: Record<Quality, readonly [number, number]> = { ultra: [280, 400], high: [170, 260], low: [130, 200], minimal: [110, 170] };
/** A card's cut-out: alpha above this is drawn near, nothing at all past the fade. */
const CUT = 0.38;
const TUFT_WIDE_M = 1.7;
const TUFT_TALL_M = 0.72;

/** The long grass's own colour over the painted sheet's (linear): a little lighter and drier than the sward it stands in. */
const GRASS_TINT: readonly [number, number, number] = [0.5, 0.46, 0.32];

/** The sheet: long grass gone to seed, then three flowers over a little green. */
function paintSheet(): HTMLCanvasElement {
  const px = COLUMN_PX;
  const canvas = document.createElement('canvas');
  canvas.width = px * KINDS;
  canvas.height = px;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const rng = new Rng(29);
  const stalk = (x0: number, x: number, top: number, bend: number, wide: number, style: string): void => {
    g.strokeStyle = style;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(x0 + x, px);
    g.quadraticCurveTo(x0 + x + bend * 0.2, (px + top) / 2, x0 + x + bend, top);
    g.stroke();
  };
  const green = (l: number): string => `rgb(${Math.round(150 * l)}, ${Math.round(176 * l)}, ${Math.round(84 * l)})`;
  // Long grass: a sheaf leaning out from its foot, the seed heads straw-coloured.
  for (let i = 0; i < 90; i++) {
    const from = rng.range(0.24, 0.76) * px;
    const out = (from / px - 0.5) * rng.range(20, 90);
    const top = rng.range(0.08, 0.6) * px + Math.abs(from / px - 0.5) * 60;
    const l = rng.range(0.62, 1.08);
    stalk(0, from, top, out, rng.range(1.6, 3), green(l));
    if (i % 3 === 0) {
      g.fillStyle = `rgb(${Math.round(205 * l)}, ${Math.round(184 * l)}, ${Math.round(122 * l)})`;
      g.beginPath();
      g.ellipse(from + out, top, 2.4, 7, out * 0.02, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Flowers: low leaves, stalks, and heads big enough to be seen from sixty metres up.
  const heads: readonly (readonly [string, number])[] = [['236, 232, 214', 5.6], ['238, 200, 52', 4.6], ['176, 92, 150', 4.8]];
  heads.forEach(([rgb, size], k) => {
    const x0 = (k + 1) * px;
    g.save();
    g.beginPath();
    g.rect(x0, 0, px, px);
    g.clip();
    for (let i = 0; i < 46; i++) {
      const from = rng.range(0.14, 0.86) * px;
      stalk(x0, from, rng.range(0.5, 0.85) * px, rng.range(-12, 12), rng.range(1.6, 2.8), green(rng.range(0.6, 0.95)));
    }
    for (let i = 0; i < 26; i++) {
      const from = rng.range(0.14, 0.86) * px;
      const top = rng.range(0.14, 0.62) * px;
      const bend = rng.range(-8, 8);
      stalk(x0, from, top, bend, 1.8, green(0.8));
      g.fillStyle = `rgb(${rgb})`;
      g.beginPath();
      g.ellipse(x0 + from + bend, top, size * rng.range(0.75, 1.15), size * rng.range(0.5, 0.8), 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  });
  return canvas;
}

/** Cards to a tuft, and how far each leans out from the middle (rad): upright crossed cards are thin lines from above, where the game is played from. */
const CARDS = 5;
const LEAN_RAD = 0.72;

/** A rosette of cards leaning out from one root, a metre across and one tall; lit as the ground it stands on. */
export function cardTuft(cards = CARDS, leanRad = LEAN_RAD, halfWide = 0.34): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const reach = Math.sin(leanRad) * 0.62;
  for (let k = 0; k < cards; k++) {
    const a = (k / cards) * Math.PI * 2;
    // Out from the middle, and across it.
    const [ox, oz] = [Math.cos(a), Math.sin(a)];
    const base = pos.length / 3;
    for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
      // Every other card stands steeper, so the tuft has a middle.
      const out = 0.05 + y * reach * (k % 2 === 0 ? 1 : 0.55);
      const half = halfWide + y * 0.08;
      pos.push(ox * out - oz * s * half, y * (k % 2 === 0 ? 0.8 : 1), oz * out + ox * s * half);
      nor.push(0, 1, 0);
      uvs.push((s + 1) / 2, y);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return flatGeometry(pos, nor, uvs, index);
}

/** Positions, normals and texture places as a geometry of cards. */
export function flatGeometry(pos: number[], nor: number[], uvs: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.setIndex(index);
  return g;
}

/** A material for cards cut out of a painted sheet of `kinds` columns (each instance's `kind` picks one), gone between the two distances. */
export function sheetMaterial(name: string, canvas: HTMLCanvasElement, kinds: number, fadeM: readonly [number, number], foot = 0.62): MeshStandardNodeMaterial {
  const sheet = new CanvasTexture(canvas);
  sheet.colorSpace = SRGBColorSpace;
  sheet.minFilter = LinearMipmapLinearFilter;
  sheet.anisotropy = 4;
  const m = new MeshStandardNodeMaterial({ name, side: DoubleSide, roughness: 0.95, metalness: 0 });
  // Kept half a texel off its neighbours in the sheet.
  const column = uv().x.mul(0.97).add(0.015).add(attribute('kind', 'float')).div(kinds);
  const read = texture(sheet, vec2(column, uv().y));
  // Darker at the foot, where the sward closes over it.
  m.colorNode = read.rgb.mul(mix(vec3(foot), vec3(1), smoothstep(0, 0.6, uv().y)));
  m.opacityNode = read.a;
  const [from, gone] = fadeM;
  m.alphaTestNode = mix(float(CUT), float(1.01), smoothstep(from, gone, positionWorld.sub(cameraPosition).length()));
  return m;
}

/** The sides that have a keep on this map. */
const SIDES: readonly (0 | 1 | 2)[] = THREE_TOWNS ? [0, 1, 2] : [0, 1];

/** 0–1: how thickly the drifts lie here. */
const drift = (x: number, z: number, sizeM: number, salt: number): number => fbm2(x / sizeM + salt, z / sizeM - salt, 3, MAP.terrainSeed + 303) * 0.5 + 0.5;

/** The tufts of the whole map, a mesh for each square that has any. */
export function buildMeadow(quality: Quality): InstancedMesh[] {
  const rng = new Rng(MAP.terrainSeed + 307);
  const pitch = PITCH_M[quality];
  const half = MAP.halfM + 40;
  const byChunk = new Map<string, Tuft[]>();
  for (let gz = -half; gz < half; gz += pitch) {
    for (let gx = -half; gx < half; gx += pitch) {
      const x = gx + rng.next() * pitch;
      const z = gz + rng.next() * pitch;
      const roll = rng.next();
      const flower = rng.next();
      const size = rng.range(0.7, 1.35);
      const yaw = rng.range(0, Math.PI);
      const shade = rng.range(0.85, 1.12);
      // Long grass in drifts tens of metres across; flowers in smaller ones inside and beside them.
      const long = Math.max(0, drift(x, z, 46, 1.7) - 0.54) * 6;
      const bloom = Math.max(0, drift(x, z, 21, 5.3) - 0.59) * 7;
      if (roll > Math.min(0.8, 0.012 + long + bloom)) continue;
      if (forestCoverAt(x, z) > 0.3 || isImpassable(x, z) || lakeShare(x, z) < 1.12 || heapShare(x, z) < 1.05 || heightAtM(x, z) < WATER_LEVEL_M + 0.25) continue;
      // Trodden short round the keeps and where regiments stand for a place.
      if (SIDES.some((side) => Math.hypot(x - townX(side), z - townZ(side)) < TOWN.keepRadiusM + 14)) continue;
      if (POINTS.list.some((p, i) => Math.hypot(x - pointX(i, p.sideM), z - pointZ(i, p.sideM)) < POINTS.radiusM)) continue;
      if (DEPOSITS.some((d) => Math.hypot(x - d.x, z - d.z) < TOWN.depositRadiusM)) continue;
      // Which flower: one kind to a drift.
      const kind = flower * (long + bloom + 0.02) < bloom ? 1 + (Math.floor(drift(x, z, 60, 9.1) * 23) % 3) : GRASS;
      squareOff(byChunk, { x, z, size, yaw, shade, kind });
    }
  }
  return layTufts('meadow', byChunk, cardTuft(), sheetMaterial('meadow', paintSheet(), KINDS, FADE_M[quality]), FADE_M[quality][1], (t, p, s, colour) => {
    const low = t.kind === GRASS ? 1 : 0.62;
    p.set(t.x, heightAtM(t.x, t.z) - 0.05, t.z);
    s.set(TUFT_WIDE_M * t.size, TUFT_TALL_M * t.size * low, TUFT_WIDE_M * t.size);
    if (t.kind === GRASS) colour.setRGB(GRASS_TINT[0] * t.shade, GRASS_TINT[1] * t.shade, GRASS_TINT[2] * t.shade);
    else colour.setRGB(t.shade * 0.8, t.shade * 0.8, t.shade * 0.76);
  });
}

/** One plant laid on the land: which column of its sheet it shows, and how it differs from its neighbours. */
export interface Tuft {
  x: number;
  z: number;
  size: number;
  yaw: number;
  shade: number;
  kind: number;
}

/** Puts a plant into the square of the map it stands on. */
export function squareOff(byChunk: Map<string, Tuft[]>, t: Tuft): void {
  const key = `${Math.floor(t.x / CHUNK_M)}:${Math.floor(t.z / CHUNK_M)}`;
  const list = byChunk.get(key);
  if (list) list.push(t);
  else byChunk.set(key, [t]);
}

/** One mesh for each square of the map that has any; `write` says where a plant stands, how big it is and its tint. */
export function layTufts(name: string, byChunk: ReadonlyMap<string, readonly Tuft[]>, base: BufferGeometry, material: MeshStandardNodeMaterial, goneM: number, write: (t: Tuft, p: Vector3, s: Vector3, colour: Color) => void): InstancedMesh[] {
  const m = new Matrix4();
  const p = new Vector3();
  const s = new Vector3();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const colour = new Color();
  const out: InstancedMesh[] = [];
  for (const [key, list] of byChunk) {
    // Each square has its own list of kinds over the one shape.
    const geometry = new BufferGeometry();
    for (const attribute of ['position', 'normal', 'uv'] as const) geometry.setAttribute(attribute, base.getAttribute(attribute));
    geometry.setIndex(base.getIndex());
    const kinds = new Float32Array(list.length);
    const mesh = new InstancedMesh(geometry, material, list.length);
    mesh.name = `${name} ${key}`;
    list.forEach((t, k) => {
      kinds[k] = t.kind;
      write(t, p, s, colour);
      q.setFromAxisAngle(up, t.yaw);
      mesh.setMatrixAt(k, m.compose(p, q, s));
      mesh.setColorAt(k, colour);
    });
    geometry.setAttribute('kind', new InstancedBufferAttribute(kinds, 1));
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    // Nothing of it is drawn past the fade: the view skips the whole square there (worldView.ts).
    mesh.userData['goneM'] = goneM;
    out.push(markStaticInstances(mesh));
  }
  return out;
}

/** Leaves out the squares wholly past their fade. */
export function cullMeadow(meshes: readonly InstancedMesh[], camera: Vector3): void {
  for (const mesh of meshes) {
    const sphere = mesh.boundingSphere;
    if (sphere) mesh.visible = sphere.center.distanceTo(camera) - sphere.radius < (mesh.userData['goneM'] as number);
  }
}
