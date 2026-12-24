import { ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, RGBAFormat, UnsignedByteType } from 'three/webgpu';
import { FIELDS, MAP, ROADS, TOWN } from '../config.ts';
import { cellX, cellZ, NAV_CELLS_PER_SIDE, ROAD_NONE, ROAD_TRACK } from '../sim/nav.ts';
import { townX, townZ } from '../sim/terrain.ts';
import { campCentre } from './townView.ts';
import type { World } from '../sim/world.ts';

// What people have done to the ground, as a texture the terrain shader reads:
// R = trodden earth (roads, the yards round buildings), G = ploughed soil,
// B = the corn on it (0 none, rising as it grows, 1 ripe), A = paving (the roads). It covers the
// playable square and is redrawn when a road, a building or a field changes;
// so a road is a road on any slope, with no geometry to float or sink.

/** Edge of the texture in texels: about 1.1 m each (1.3 m on the map of three towns). */
const WORKS_PX = 640;
/** Least seconds between two redraws (corn grows slowly). */
const REDRAW_GAP_S = 0.5;

/**
 * The roads' edges are softened so many times over (each a 1-2-1 blur both ways, about 0.75 m) and then raised by so
 * much. A road is laid on cells of 2 m, and one that runs on the slant climbs them as a staircase: blurred over a
 * step's length it runs straight, and the gain gives a lane one cell wide its middle back.
 */
const ROAD_SOFTEN_PASSES = 4;
const ROAD_SOFTEN_GAIN = 1.45;

/** How far the paved square round a keep reaches past its walls (m). */
const KEEP_SQUARE_M = 7;

export class GroundWorks {
  readonly texture: DataTexture;
  private readonly data = new Uint8Array(WORKS_PX * WORKS_PX * 4);
  private signature = '';
  /** The roads alone, softened: R and A of the texture, two bytes a texel. Kept while the roads stay as they are (corn redraws the rest many times). */
  private readonly roads = new Uint8Array(WORKS_PX * WORKS_PX * 2);
  private roadsVersion = -1;
  private ageS = REDRAW_GAP_S;

  constructor() {
    this.texture = new DataTexture(this.data, WORKS_PX, WORKS_PX, RGBAFormat, UnsignedByteType);
    this.texture.wrapS = this.texture.wrapT = ClampToEdgeWrapping;
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearFilter;
    this.texture.colorSpace = NoColorSpace;
    this.texture.needsUpdate = true;
  }

  private toPx(v: number): number {
    return (v / MAP.sizeM + 0.5) * WORKS_PX;
  }

  /** Raises one channel towards `value` inside a disc, fading over the last `fadeM`. The outermost texels stay empty. */
  private disc(x: number, z: number, radiusM: number, fadeM: number, channel: number, value: number): void {
    const perM = WORKS_PX / MAP.sizeM;
    const cx = this.toPx(x);
    const cy = this.toPx(z);
    const r = radiusM * perM;
    const x0 = Math.max(1, Math.floor(cx - r));
    const x1 = Math.min(WORKS_PX - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r));
    const y1 = Math.min(WORKS_PX - 2, Math.ceil(cy + r));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / perM;
        if (d > radiusM) continue;
        const v = Math.round(value * 255 * Math.min(1, (radiusM - d) / fadeM));
        const o = (py * WORKS_PX + px) * 4 + channel;
        if (v > (this.data[o] as number)) this.data[o] = v;
      }
    }
  }

  /** Raises a channel along a segment (a capsule of `radiusM`), fading over the last `fadeM`: joins two cells of a road. */
  private segment(ax: number, az: number, bx: number, bz: number, radiusM: number, fadeM: number, channel: number, value: number): void {
    const perM = WORKS_PX / MAP.sizeM;
    const x0 = Math.max(1, Math.floor(this.toPx(Math.min(ax, bx) - radiusM)));
    const x1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(Math.max(ax, bx) + radiusM)));
    const y0 = Math.max(1, Math.floor(this.toPx(Math.min(az, bz) - radiusM)));
    const y1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(Math.max(az, bz) + radiusM)));
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const x = (px + 0.5) / perM - MAP.halfM;
        const z = (py + 0.5) / perM - MAP.halfM;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
        if (d > radiusM) continue;
        const v = Math.round(value * 255 * Math.min(1, (radiusM - d) / fadeM));
        const o = (py * WORKS_PX + px) * 4 + channel;
        if (v > (this.data[o] as number)) this.data[o] = v;
      }
    }
  }

  /** Sets a channel inside a square `halfM` from the middle each way, along the map's axes (the town grid), fading over `fadeM`. */
  private square(x: number, z: number, halfM: number, fadeM: number, channel: number, value: number): void {
    const perM = WORKS_PX / MAP.sizeM;
    const cx = this.toPx(x);
    const cy = this.toPx(z);
    const r = halfM * perM;
    const x0 = Math.max(1, Math.floor(cx - r));
    const x1 = Math.min(WORKS_PX - 2, Math.ceil(cx + r));
    const y0 = Math.max(1, Math.floor(cy - r));
    const y1 = Math.min(WORKS_PX - 2, Math.ceil(cy + r));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const d = Math.max(Math.abs(px + 0.5 - cx), Math.abs(py + 0.5 - cy)) / perM;
        if (d > halfM) continue;
        const v = Math.round(value * 255 * Math.min(1, (halfM - d) / fadeM));
        const o = (py * WORKS_PX + px) * 4 + channel;
        if (v > (this.data[o] as number)) this.data[o] = v;
      }
    }
  }

  /** Sets soil and corn inside a strip: a rectangle `lengthM` across (along the farm's side axis) and `widthM` deep, turned by `yawRad`. */
  private strip(x: number, z: number, yawRad: number, lengthM: number, widthM: number, corn: number): void {
    const perM = WORKS_PX / MAP.sizeM;
    const sin = Math.sin(yawRad);
    const cos = Math.cos(yawRad);
    const reach = Math.hypot(lengthM, widthM) / 2;
    const x0 = Math.max(1, Math.floor(this.toPx(x - reach)));
    const x1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(x + reach)));
    const y0 = Math.max(1, Math.floor(this.toPx(z - reach)));
    const y1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(z + reach)));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px + 0.5) / perM - MAP.halfM - x;
        const dz = (py + 0.5) / perM - MAP.halfM - z;
        // Along the door's direction (depth) and across it (length).
        const deep = Math.abs(dx * sin + dz * cos);
        const across = Math.abs(dx * cos - dz * sin);
        if (deep > widthM / 2 || across > lengthM / 2) continue;
        const o = (py * WORKS_PX + px) * 4;
        this.data[o + 1] = 255;
        this.data[o + 2] = Math.round(corn * 255);
      }
    }
  }

  /** The edge of a strip of land not yet worked: a thin band of trodden earth round it, half strength. */
  private balk(x: number, z: number, yawRad: number, lengthM: number, widthM: number): void {
    const perM = WORKS_PX / MAP.sizeM;
    const sin = Math.sin(yawRad);
    const cos = Math.cos(yawRad);
    const reach = Math.hypot(lengthM, widthM) / 2;
    const x0 = Math.max(1, Math.floor(this.toPx(x - reach)));
    const x1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(x + reach)));
    const y0 = Math.max(1, Math.floor(this.toPx(z - reach)));
    const y1 = Math.min(WORKS_PX - 2, Math.ceil(this.toPx(z + reach)));
    const edge = Math.max(0.9, 2 / perM);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px + 0.5) / perM - MAP.halfM - x;
        const dz = (py + 0.5) / perM - MAP.halfM - z;
        const deep = Math.abs(dx * sin + dz * cos);
        const across = Math.abs(dx * cos - dz * sin);
        if (deep > widthM / 2 || across > lengthM / 2) continue;
        if (deep < widthM / 2 - edge && across < lengthM / 2 - edge) continue;
        const o = (py * WORKS_PX + px) * 4;
        this.data[o] = Math.max(this.data[o] as number, 190);
      }
    }
  }

  /** Call once a frame; redraws only when something on the ground has changed. */
  update(world: World, frameSeconds: number): void {
    this.ageS += frameSeconds;
    if (this.ageS < REDRAW_GAP_S) return;
    let signature = `${world.nav.version}${world.battle ? 'b' : ''}`;
    for (const town of world.towns) {
      for (let plot = 0; plot < town.plots.length; plot++) {
        const b = town.plots[plot];
        if (!b) continue;
        signature += `|${plot}${b.kind}${b.level}`;
        for (const s of b.strips) signature += s.state === 'wild' ? 'w' : s.state === 'bare' ? 'b' : s.state === 'ripe' ? 'r' : Math.floor(s.growth * 10);
      }
    }
    if (signature === this.signature) return;
    this.signature = signature;
    this.ageS = 0;
    this.data.fill(0);
    this.drawRoads(world);
    // The invader's camp (missions 1 and 2): its ground trodden bare inside the ring.
    if (world.campaign && world.campaign.mission <= 2) {
      const [cx, cz] = campCentre(world.campaign.campX, world.campaign.campZ);
      this.disc(cx, cz, 25, 4, 0, 0.75);
    }
    for (const town of world.battle ? [] : world.towns) {
      // The keep's square: paved like the streets, square to the town's grid, with a worn edge.
      this.square(townX(town.side), townZ(town.side), TOWN.keepRadiusM + KEEP_SQUARE_M, 1.2, 0, 1);
      this.square(townX(town.side), townZ(town.side), TOWN.keepRadiusM + KEEP_SQUARE_M - 0.6, 1.2, 3, 1);
      for (const b of town.plots) {
        if (!b) continue;
        // A farm's land: only the strips its level works, once they are broken.
        const worked = Math.min(FIELDS.stripsPerLevel[b.level - 1] as number, b.strips.length);
        // The land kept for its higher levels: marked out by a trodden edge (a balk), so the player sees it is taken.
        for (let i = worked; i < b.strips.length; i++) {
          const s = b.strips[i] as (typeof b.strips)[number];
          this.balk(s.x, s.z, b.yawRad, FIELDS.stripLengthM, FIELDS.stripWidthM);
        }
        for (let i = 0; i < worked; i++) {
          const s = b.strips[i] as (typeof b.strips)[number];
          if (s.state === 'wild') continue;
          // Corn on a farm's strips; a vineyard's are bare earth between the rows (the vines are drawn as models).
          const corn = b.kind === 'vineyard' ? 0 : s.state === 'ripe' ? 1 : s.state === 'growing' ? 0.15 + 0.7 * s.growth : 0;
          this.strip(s.x, s.z, b.yawRad, FIELDS.stripLengthM, FIELDS.stripWidthM, corn);
        }
        // The yard, and the worn ground at the door.
        this.disc(b.x, b.z, TOWN.buildingRadiusM - 0.6, 3.5, 0, 0.8);
        this.disc(b.x + Math.sin(b.yawRad) * (TOWN.buildingRadiusM + 1), b.z + Math.cos(b.yawRad) * (TOWN.buildingRadiusM + 1), 2.2, 1.5, 0, 1);
      }
    }
    this.texture.needsUpdate = true;
  }

  /** Draws the roads into the empty texture: worked out anew only when what is built has changed. */
  private drawRoads(world: World): void {
    if (this.roadsVersion === world.nav.version) {
      for (let i = 0, o = 0; i < this.roads.length; i += 2, o += 4) {
        this.data[o] = this.roads[i] as number;
        this.data[o + 3] = this.roads[i + 1] as number;
      }
      return;
    }
    this.roadsVersion = world.nav.version;
    // Roads. Each cell is joined to its neighbours of the same kind (diagonals too) by a band, so a road on the
    // slant runs smooth instead of in steps.
    const road = world.nav.road;
    const n = NAV_CELLS_PER_SIDE;
    for (let cell = 0; cell < road.length; cell++) {
      const kind = road[cell];
      if (kind === ROAD_NONE) continue;
      const x = cellX(cell);
      const z = cellZ(cell);
      // A track is trodden earth, narrower and unpaved; a road or a street is paved.
      const track = kind === ROAD_TRACK;
      const width = ROADS.cellM * (track ? 0.75 : 0.95);
      const col = cell % n;
      // Right, below, and the two diagonals below: each pair drawn once. A diagonal only where no straight
      // neighbour makes the corner already (else the band would fill the corner into a blob).
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [-1, 1]] as const) {
        const c2 = col + dc;
        if (c2 < 0 || c2 >= n) continue;
        const other = cell + dr * n + dc;
        if (other >= road.length || road[other] !== kind) continue;
        if (dc !== 0 && dr !== 0 && (road[cell + dc] === kind || road[cell + dr * n] === kind)) continue;
        const ox = cellX(other);
        const oz = cellZ(other);
        this.segment(x, z, ox, oz, width, 0.9, 0, track ? 0.85 : 1);
        if (!track) this.segment(x, z, ox, oz, ROADS.cellM * 0.85, 0.7, 3, 1);
      }
      // Ends and lone cells keep their round cap.
      this.disc(x, z, width, 0.9, 0, track ? 0.85 : 1);
      if (!track) this.disc(x, z, ROADS.cellM * 0.85, 0.7, 3, 1);
    }
    this.soften();
  }

  /** Blurs the roads just drawn (channels R and A) inside the box they lie in, and keeps them for the next redraws. */
  private soften(): void {
    const n = WORKS_PX;
    const data = this.data;
    let x0 = n;
    let x1 = 0;
    let y0 = n;
    let y1 = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (data[(y * n + x) * 4] === 0) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
    this.roads.fill(0);
    if (x1 < x0) return;
    // The box and the reach of the blur round it; the outermost texels stay empty.
    const pad = ROAD_SOFTEN_PASSES + 1;
    x0 = Math.max(1, x0 - pad);
    y0 = Math.max(1, y0 - pad);
    x1 = Math.min(n - 2, x1 + pad);
    y1 = Math.min(n - 2, y1 + pad);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const a = new Float32Array(w * h);
    const b = new Float32Array(w * h);
    for (const channel of [0, 3] as const) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = data[((y + y0) * n + x + x0) * 4 + channel] as number;
      for (let pass = 0; pass < ROAD_SOFTEN_PASSES; pass++) {
        for (let y = 0; y < h; y++) for (let x = 1; x < w - 1; x++) b[y * w + x] = ((a[y * w + x - 1] as number) + 2 * (a[y * w + x] as number) + (a[y * w + x + 1] as number)) / 4;
        for (let y = 1; y < h - 1; y++) for (let x = 0; x < w; x++) a[y * w + x] = ((b[(y - 1) * w + x] as number) + 2 * (b[y * w + x] as number) + (b[(y + 1) * w + x] as number)) / 4;
      }
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = Math.min(255, Math.round((a[y * w + x] as number) * ROAD_SOFTEN_GAIN));
          const i = (y + y0) * n + x + x0;
          data[i * 4 + channel] = v;
          this.roads[i * 2 + (channel === 0 ? 0 : 1)] = v;
        }
      }
    }
  }
}
