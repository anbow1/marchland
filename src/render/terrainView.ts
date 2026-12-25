import { cameraPosition, float, int, max, min, mix, normalWorld, positionWorld, smoothstep, texture, transformNormalToView, vec2, vec3 } from 'three/tsl';
import { type BufferAttribute, ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardNodeMaterial, type Node, NoColorSpace, PlaneGeometry, RepeatWrapping, RGBAFormat, type Texture, UnsignedByteType } from 'three/webgpu';
import { MAP, TOWN } from '../config.ts';
import { fbm2, tileFbm } from '../core/noise.ts';
import { DEPOSITS, forestCoverAt, heapShare, heightAtM, lakeShare, WATER_LEVEL_M } from '../sim/terrain.ts';
import { wetness } from './wind.ts';
import { layerOf, type SurfaceId, type SurfaceLibrary } from './surfaces.ts';

// The ground: one mesh from the simulation's height function, reaching well
// past the playable square so the horizon is land, not a void. Six scanned
// surfaces (meadow, dry grass, forest floor, bare rock, trodden earth,
// ploughed soil) are laid by two maps. The cover map is drawn once from what
// the rules know: where the forest is, which ground is high and dry, where
// rock breaks through and where the lakes' banks are. The works map
// (groundWorks.ts) changes as people build: roads, yards, fields and the corn. Each is sampled at its
// real size up close and at a much larger one from afar, and toned by a slow
// noise, so a hundred repeats across the screen do not read as a grid
// (GUIDE §2b: flat ground, tiling).

/** The terrain's height grid and its cover map, for what grows on it. */
export interface TerrainGrid {
  heights: Float32Array;
  originX: number;
  originZ: number;
  cellM: number;
  samples: number;
  cover: DataTexture;
  extentM: number;
}

/** The mesh reaches this far beyond the playable square on every side. */
export const TERRAIN_MARGIN_M = 120;
const CELL_M = 4;
/** Edge of the cover map in texels: about 1.35 m each over the whole mesh. */
const COVER_PX = 768;
/** Far from the camera each surface is drawn this many times larger, and takes over between these distances. */
const FAR_SCALE = 6.3;
const FAR_FROM_M = 70;
const FAR_FULL_M = 230;
/** Beyond these distances the scans give way to their average colour (a small mip level). */
const VERY_FAR_FROM_M = 300;
const VERY_FAR_FULL_M = 560;
/** The last mip of any scan: one colour. (The seventh, used before, is still 8 × 8 patches, and they lay over the land as a grid.) */
const FLAT_MIP = 12;
/**
 * The grass scans add only their grain: what is smaller than this. A scan's broader light and dark comes back at every
 * repeat (each 2 m), and from a height that is all there is left of it: a chequer over every meadow.
 */
const GRAIN_M = 0.14;
/** The grain and the bumps are gone by the second distance: a repeat is a dozen pixels there. */
const DETAIL_NEAR_M = 35;
const DETAIL_FAR_M = 120;
/** How far the tufts of a meadow stand out from its mean, by colour (red most: the light ones are the dry ones). */
const MOTTLE = [0.95, 0.8, 0.5] as const;
/** Grass dried out on high ground, as a multiplier of the green. */
const DRY_TINT = [1.08, 1.03, 0.8] as const;
/** The odd angle (about 37°) the second reading of every texture is turned by. */
const TURN_SIN = Math.sin(0.65);
const TURN_COS = Math.cos(0.65);
/** Turf gives way to rock between these slopes (rise over run). */
const STEEP_FROM = 0.42;
const STEEP_FULL = 0.7;
/**
 * The scans were taken on worn, late-season ground; high summer grass is greener. A tint per surface
 * (linear RGB multipliers, tuned by eye against the scans' own green patches), kept apart from the scans.
 */
const SEASON_TINT: Partial<Record<SurfaceId, readonly [number, number, number]>> = {
  // The drone photograph is of lush grass under a grey sky; a touch warmer for an afternoon sun.
  // Sunlit summer meadow: lighter and warmer than the photograph's overcast green.
  // Kept well short of a golf course: a touch more red and blue than the eye first asks for.
  pasture: [1.32, 1.27, 0.86],
  // The litter scan is near black under a strategy camera's exposure.
  forest_floor: [0.6, 0.7, 0.46],
  // Grey rock reads as snow from above unless it is darkened and greened by lichen.
  rock: [0.62, 0.64, 0.56],
  // Trodden earth in a wet country is grey-brown, not the scan's ochre.
  dirt: [0.72, 0.7, 0.68],
  // Road setts: a light, weathered grey-beige stone, as country roads read from the air.
};

/** 1 inside `radiusM` of a point, falling to 0 over `fadeM` beyond it. */
function near(distanceM: number, radiusM: number, fadeM: number): number {
  return 1 - Math.min(1, Math.max(0, (distanceM - radiusM) / fadeM));
}

/** 0…1: ground that was trodden before anyone built: the lakes' muddy banks. Roads are the players' own. */
function earthAt(x: number, z: number): number {
  let earth = 0;
  // The bank and the bed of the lake, following its bays.
  // The bed is mud; above the waterline only a strip a stride or two wide, broken where the turf runs
  // down to the water and widening into trampled patches where beasts come to drink.
  const share = lakeShare(x, z);
  if (share > 1.25) return 0;
  const bed = 1 - Math.min(1, Math.max(0, (share - 0.87) / 0.03));
  const patches = fbm2(x / 7, z / 7, 3, MAP.terrainSeed + 67) * 0.5 + 0.5;
  const trampled = Math.min(1, Math.max(0, (patches - 0.52) / 0.14));
  const reach = 0.895 + 0.12 * trampled;
  const bank = 1 - Math.min(1, Math.max(0, (share - reach) / 0.03));
  earth = Math.max(earth, bed, bank * (0.45 + 0.55 * trampled));
  return earth;
}

/** 0…1: bare rock: the outcrops of stone and ore, and slopes too steep to hold turf. */
function rockAt(x: number, z: number): number {
  let rock = 0;
  for (const d of DEPOSITS) {
    // A ragged edge: the rock breaks through the turf in tongues and islands, not as a painted disc.
    const ragged = 0.55 + 0.6 * (fbm2(x / 6 + d.x, z / 6 - d.z, 3, MAP.terrainSeed + 41) * 0.5 + 0.5);
    rock = Math.max(rock, near(Math.hypot(x - d.x, z - d.z) / ragged, TOWN.depositRadiusM * 0.7, 3));
  }
  // The massifs and crags: bare grey rock above their foothills, the turf breaking up in tongues below.
  const heap = heapShare(x, z);
  if (heap < 1.2) {
    const ragged = 0.08 * fbm2(x / 9, z / 9, 3, MAP.terrainSeed + 43);
    rock = Math.max(rock, 1 - Math.min(1, Math.max(0, (heap + ragged - 0.78) / 0.14)));
  }
  const slope = Math.hypot(heightAtM(x + 2, z) - heightAtM(x - 2, z), heightAtM(x, z + 2) - heightAtM(x, z - 2)) / 4;
  return Math.max(rock, Math.min(1, Math.max(0, (slope - STEEP_FROM) / (STEEP_FULL - STEEP_FROM))));
}

/** How many cells of noise the texture is across, channel by channel: one read gives four noises, from broad to fine. */
const NOISE_CELLS = [8, 13, 21, 10] as const;
/** How far they stray from their mean of one half (standard deviation): hardly ever cut off at 0 or 1. */
const NOISE_SPREAD = 0.19;

/** A tiling texture of four noises that have nothing to do with each other, built once in memory. */
function noiseTexture(sizePx: number): DataTexture {
  const data = new Uint8Array(sizePx * sizePx * 4);
  const raw = new Float32Array(sizePx * sizePx);
  NOISE_CELLS.forEach((cells, c) => {
    let sum = 0;
    let squares = 0;
    for (let y = 0; y < sizePx; y++) {
      for (let x = 0; x < sizePx; x++) {
        const n = tileFbm((x / sizePx) * cells, (y / sizePx) * cells, cells, 4, 3 + c * 17);
        raw[y * sizePx + x] = n;
        sum += n;
        squares += n * n;
      }
    }
    // Measured and set to a mean of one half: taken for granted once, it was three quarters, two readings added up to
    // white all over, and every map this noise should have broken up lay on the land in plain repeats.
    const mean = sum / raw.length;
    const spread = Math.sqrt(squares / raw.length - mean * mean);
    raw.forEach((n, i) => {
      data[i * 4 + c] = Math.min(255, Math.max(0, Math.round((0.5 + ((n - mean) / spread) * NOISE_SPREAD) * 255)));
    });
  });
  const tex = new DataTexture(data, sizePx, sizePx, RGBAFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** What covers the ground, per texel: R = dryness, G = trodden earth, B = forest floor, A = bare rock. */
function coverTexture(extentM: number): DataTexture {
  const data = new Uint8Array(COVER_PX * COVER_PX * 4);
  for (let py = 0; py < COVER_PX; py++) {
    for (let px = 0; px < COVER_PX; px++) {
      const x = ((px + 0.5) / COVER_PX - 0.5) * extentM;
      const z = ((py + 0.5) / COVER_PX - 0.5) * extentM;
      // Hilltops dry out, hollows stay green.
      // Round the lakes the turf is always lush.
      const byWater = Math.min(1, Math.max(0, (lakeShare(x, z) - 1) / 0.35));
      const dryness = Math.min(1, Math.max(0, 0.42 + heightAtM(x, z) / (MAP.hillHeightM * 1.3))) * byWater;
      const o = (py * COVER_PX + px) * 4;
      data[o] = Math.round(dryness * 255);
      data[o + 1] = Math.round(earthAt(x, z) * 255);
      data[o + 2] = Math.round(forestCoverAt(x, z) * 255);
      data[o + 3] = Math.round(rockAt(x, z) * 255);
    }
  }
  const tex = new DataTexture(data, COVER_PX, COVER_PX, RGBAFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** `works` is the map of roads, yards and fields (groundWorks.ts): it covers the playable square. */
/**
 * `cheap` (the Minimal preset, weak tablet GPUs): each scan read twice at one scale instead of four or five times at
 * two, no photograph: about 18 texture reads a pixel instead of 45 (an Adreno 510 stuttered
 * on the full shader and may have refused it).
 */
export function buildTerrain(lib: SurfaceLibrary, works: Texture, cheap = false, finer = 1): Mesh {
  const extentM = MAP.sizeM + 2 * TERRAIN_MARGIN_M;
  const cells = Math.round(extentM / CELL_M);
  const geometry = new PlaneGeometry(extentM, extentM, cells, cells).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < position.count; i++) position.setY(i, heightAtM(position.getX(i), position.getZ(i)));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const noise = noiseTexture(256);
  const cover = coverTexture(extentM);
  const material = new MeshStandardNodeMaterial({ name: 'terrain', metalness: 0 });
  const xz = vec2(positionWorld.x, positionWorld.z);
  // The noise texture repeats; one read of it would lay a grid over the land at its period. Each use
  // reads it twice, the second time turned by an odd angle and scaled by the golden ratio, so the two
  // repeats never line up and the sum has no period a player can see.
  const turned = vec2(xz.x.mul(TURN_COS).sub(xz.y.mul(TURN_SIN)), xz.x.mul(TURN_SIN).add(xz.y.mul(TURN_COS)));
  const noiseAt = (sizeM: number, ox: number, oy: number): Node<'vec4'> => {
    const a = texture(noise, xz.div(sizeM).add(vec2(ox, oy)));
    // The broadest repeats two or three times over the whole map: on Very low one reading does.
    if (cheap && sizeM > 200) return a.toVar();
    const b = texture(noise, turned.div(sizeM * 1.618).add(vec2(oy, ox)));
    // The mean of two keeps the middle but loses contrast: stretch it back (by √2).
    return a.add(b).sub(1).mul(Math.SQRT1_2).add(0.5).clamp(0, 1).toVar();
  };
  // Three sizes of it, four noises each. Features of about 2.5 m (tufts and worn patches), 9 m (drifts of colour across
  // a meadow) and 30 m.
  const small = noiseAt(19, 0, 0);
  const middling = noiseAt(71, 0.37, 0.11);
  const broad = noiseAt(233, 0.71, 0.53);
  const fine = small.r;
  const coarse = middling.r;
  const patch = broad.r;
  const what = texture(cover, xz.div(extentM).add(0.5));
  // Ragged edges: the noise decides where exactly one surface gives way to the next.
  const ragged = fine.mul(0.6).add(coarse.mul(0.4)).sub(0.5);
  const dry = smoothstep(0.42, 0.72, what.r.add(patch.sub(0.5).mul(0.7)).add(ragged.mul(0.35)));
  /** The noise frays what is there; it makes no bare patch where the map has none. */
  const some = (share: Node<'float'>): Node<'float'> => share.mul(5).min(1);
  // Leaf litter only where the trees stand thick: thin woodland keeps its grass.
  const forest = smoothstep(0.1, 0.4, what.b.add(ragged.mul(0.6).mul(some(what.b))));
  const made = texture(works, xz.div(MAP.sizeM).add(0.5));
  /** Crumbs under a metre: what frays the edge of a road or a yard. The broad noise that shapes the woods' edges made a street wander like a stream. */
  const crumb = small.b;
  const frayed = crumb.sub(0.5);
  const earth = smoothstep(0.17, 0.35, max(what.g.add(ragged.mul(0.55).mul(some(what.g))), made.r.add(frayed.mul(0.3)).add(coarse.sub(0.5).mul(0.1)).sub(0.03)));
  const rock = smoothstep(0.12, 0.36, what.a.add(ragged.mul(0.7).mul(some(what.a))));
  const soil = smoothstep(0.3, 0.5, made.g.add(ragged.mul(0.2)));
  // Roads are cart tracks: trodden bare earth, its edges ragged where the turf creeps in.
  const paved = smoothstep(0.26, 0.52, made.a.add(frayed.mul(0.2)));
  // Across a track the map rises from its edges to a flat middle: wheel ruts run just inside the edges,
  // and down the middle, where no wheel goes, tufts of grass hold on.
  const rutBand = smoothstep(0.5, 0.66, made.a).mul(float(1).sub(smoothstep(0.78, 0.92, made.a)));
  const crown = smoothstep(0.97, 1.0, made.a).mul(smoothstep(0.45, 0.7, fine.add(coarse.mul(0.4)).sub(0.2)));
  // A street's kerb: a band of set stones along its edge, where the paving gives way to the verge.
  const kerb = smoothstep(0.46, 0.52, made.a).mul(float(1).sub(smoothstep(0.57, 0.63, made.a))).mul(smoothstep(0.3, 0.55, crumb));
  // Its middle, trodden by feet and hooves: a little darker and smoother than the wheel tracks either side.
  const trodden = smoothstep(0.92, 1.0, made.a);
  // v runs against z so the scans' normals keep their handedness on the ground (tangent +X, bitangent −Z).
  const ground = vec2(positionWorld.x, positionWorld.z.negate());
  const far = smoothstep(FAR_FROM_M, FAR_FULL_M, positionWorld.sub(cameraPosition).length()).mul(0.8);
  const veryFar = smoothstep(VERY_FAR_FROM_M, VERY_FAR_FULL_M, positionWorld.sub(cameraPosition).length());
  const uvOf = (id: SurfaceId, scale: number): Node<'vec2'> => ground.div(lib.sizeM[id] * scale);
  const groundTurned = vec2(turned.x, turned.y.negate());
  /** Where each of a scan's two readings shows: soft patches a few metres across, never a straight seam. */
  const which = smoothstep(0.3, 0.7, crumb);
  const averageOf = (id: SurfaceId): Node<'vec3'> => texture(lib.colour, vec2(0.5, 0.5)).depth(int(layerOf(id))).level(float(FLAT_MIP)).rgb;
  const distanceM = positionWorld.sub(cameraPosition).length();
  /** Very low: the two readings and no more, each scan's once for all who ask (a yard and a track are the same earth). */
  const cheapReadings = new Map<SurfaceId, Node<'vec3'>>();
  const cheaply = (id: SurfaceId): Node<'vec3'> => {
    const known = cheapReadings.get(id);
    if (known) return known;
    const read = (uv: Node<'vec2'>): Node<'vec3'> => texture(lib.colour, uv).depth(int(layerOf(id))).rgb;
    const both = mix(read(uvOf(id, 1)), read(groundTurned.div(lib.sizeM[id] * 1.27).add(vec2(0.43, 0.29))), which).toVar();
    cheapReadings.set(id, both);
    return both;
  };
  /**
   * A scan's colour without its repeat: read twice (as laid, and turned, scaled and shifted), the two
   * mixed by `which`, and the mix pushed back out from the scan's average so the blend does not wash the
   * detail flat where the two meet (a cheap form of histogram-preserving blending).
   */
  const untiled = (id: SurfaceId, scale: number, shift: number): Node<'vec3'> => {
    if (cheap) return cheaply(id);
    const layer = int(layerOf(id));
    const a = texture(lib.colour, uvOf(id, scale).add(vec2(shift, shift * 0.6))).depth(layer).rgb;
    const b = texture(lib.colour, groundTurned.div(lib.sizeM[id] * scale * 1.27).add(vec2(0.43 + shift, 0.29))).depth(layer).rgb;
    const mean = averageOf(id);
    const w = which;
    const spread = w.mul(w).add(float(1).sub(w).mul(float(1).sub(w))).sqrt();
    return mix(a, b, w).sub(mean).div(spread).add(mean);
  };
  /** One of the three maps of a surface, blended over the ground surfaces: nature first, then what people made of it. */
  const blend = (sample: (id: SurfaceId) => Node<'vec3'>, wildTint: Node<'vec3'> | null = null): Node<'vec3'> => {
    const grass = mix(sample('meadow'), sample('dry_grass'), dry);
    const turf = wildTint ? grass.mul(wildTint) : grass;
    const wild = mix(mix(turf, sample('forest_floor'), forest), sample('rock'), rock);
    return mix(mix(mix(wild, sample('dirt'), earth), sample('farm_soil'), soil), sample('mud'), paved);
  };
  // No meadow is one green: lush dark patches in the hollows of the noise, sere yellow ones on its crests,
  // and a scatter of flowering weeds a few metres across.
  const lush = smoothstep(0.42, 0.66, middling.a);
  const sere = smoothstep(0.52, 0.76, middling.g);
  const weeds = smoothstep(0.66, 0.78, small.a).mul(smoothstep(0.45, 0.6, coarse)).mul(float(1).sub(smoothstep(30, 120, positionWorld.sub(cameraPosition).length())));
  const grassTint = mix(mix(vec3(1), vec3(0.72, 0.9, 0.62), lush.mul(0.4)), vec3(1.22, 1.12, 0.7), sere.mul(float(1).sub(lush)).mul(0.12)).mul(mix(vec3(1), vec3(1.2, 1.16, 0.82), weeds.mul(0.08)));
  /** How much the grain of the scans adds to the colour of the land: all of it near, nothing from a height. */
  const detailShare = float(1).sub(smoothstep(DETAIL_NEAR_M * finer, DETAIL_FAR_M * finer, distanceM));
  const luminance = vec3(0.2126, 0.7152, 0.0722);
  /** One reading of a scan as a ratio round 1: the scan over its own average close by, so only blades and clumps are left. */
  const grainOf = (id: SurfaceId, uv: Node<'vec2'>): Node<'vec3'> => {
    const layer = int(layerOf(id));
    const mip = Math.log2((lib.detailed ? 1024 : 512) * (GRAIN_M / lib.sizeM[id]));
    return texture(lib.colour, uv).depth(layer).rgb.div(max(texture(lib.colour, uv).depth(layer).level(float(mip)).rgb, vec3(0.02)));
  };
  /** Very low: one grain, the meadow scan's light and shade, for every grass: without it the ground up close was a blur. */
  const cheapGrain = cheap ? vec3(grainOf('meadow', uvOf('meadow', 1)).dot(luminance)).clamp(0.45, 1.8) : vec3(1);
  /** The grain of a grass scan, read twice like the colours: mostly light and shade, a little colour. */
  const detailOf = (id: SurfaceId): Node<'vec3'> => {
    if (cheap) return cheapGrain;
    const w = which;
    const spread = w.mul(w).add(float(1).sub(w).mul(float(1).sub(w))).sqrt();
    const both = mix(grainOf(id, uvOf(id, 1)), grainOf(id, groundTurned.div(lib.sizeM[id] * 1.27).add(vec2(0.43, 0.29))), w).sub(1).div(spread).add(1);
    return mix(vec3(both.dot(luminance)), both, 0.25).clamp(0.35, 1.9);
  };
  // The grassland's colour comes from a photograph taken from a drone, 90 m across and read twice like
  // every scan: its own clumps, worn patches and greens. The ground scans only add the fine grain.
  const pastureTint = SEASON_TINT.pasture ?? [1, 1, 1];
  // A little of the photograph's contrast taken back: its bare spots are glaring under a strong sun.
  const pastureMean = averageOf('pasture');
  // Its clumps and worn spots only right by the camera: from a middling height they are pale blotches a
  // metre or three across, like spilt paint, so by 40 m they have faded into the photograph's average and
  // the meadow reads by the grain of the grass scan and the broad swathes below.
  // Very low goes without: read once, they lay on the grass like flat stones, in the same places every 90 m.
  const pastureMix = cheap ? pastureMean : mix(pastureMean, untiled('pasture', 1, 0.17), float(1).sub(smoothstep(12, 40, distanceM)).mul(0.5));
  // The photograph's bare, sun-burnt spots read as yellow blotches from a strategy camera: keep their
  // brightness, take their yellow (no more red than four fifths of the green, little blue).
  const pastureGreen = vec3(min(pastureMix.x, pastureMix.y.mul(0.78)), pastureMix.y, min(pastureMix.z, pastureMix.y.mul(0.55)));
  const pasture = pastureGreen.mul(vec3(pastureTint[0], pastureTint[1], pastureTint[2]));
  const scanned = blend((id) => {
    if (id === 'meadow') return pasture.mul(mix(vec3(1), detailOf('meadow'), detailShare));
    // Dry grass on the crests: the same land gone straw-coloured, with the dry scan's grain.
    if (id === 'dry_grass') return pasture.mul(vec3(DRY_TINT[0], DRY_TINT[1], DRY_TINT[2])).mul(mix(vec3(1), detailOf('dry_grass'), detailShare));
    // A track: the earth scan bleached by sun and wheels to a pale sandy brown, darker in the ruts, with the
    // meadow's grass along its crown.
    if (id === 'mud') {
      const earthScan = cheap ? untiled('dirt', 1, 0.23) : mix(untiled('dirt', 1, 0.23), untiled('dirt', FAR_SCALE, 0.41), far);
      // The scan's light and shade on the pale, dusty brown of a dry track (sRGB about 180, 152, 116).
      const shade = earthScan.dot(luminance).div(0.13).clamp(0.45, 1.6);
      const sandy = mix(vec3(0.43, 0.31, 0.19).mul(shade), earthScan, 0.2);
      const rutted = sandy.mul(float(1).sub(rutBand.mul(0.28))).mul(float(1).sub(trodden.mul(0.12)));
      const kerbStone = vec3(0.4, 0.38, 0.35).mul(shade.clamp(0.7, 1.3));
      return mix(mix(rutted, pasture.mul(0.85), crown.mul(0.25)), kerbStone, kerb.mul(0.16));
    }
    const near = untiled(id, 1, 0);
    const season = SEASON_TINT[id];
    if (cheap) return near.mul(season ? vec3(season[0], season[1], season[2]) : vec3(1));
    const wide = untiled(id, FAR_SCALE, 0.31);
    // From very far a repeat is a few pixels and reads as a grid of dots: there, the scan's average colour.
    const flat = averageOf(id);
    return mix(mix(near, wide, far), flat, veryFar).mul(season ? vec3(season[0], season[1], season[2]) : vec3(1));
  }, grassTint);
  // Corn on the ploughed strips: green shoots that thicken and turn gold as they ripen.
  const corn = made.b;
  const cornColour = mix(vec3(0.1, 0.2, 0.035), vec3(0.5, 0.36, 0.09), smoothstep(0.62, 0.95, corn)).mul(float(0.7).add(fine.mul(0.6)));
  // A sown strip is corn edge to edge (its growth only sets the colour): no patchy half-sown look.
  const colour = mix(scanned, cornColour, smoothstep(0.03, 0.09, corn).mul(soil));
  // A slow drift of tone, so one meadow is not one green.
  // The fine part of it (tufts, a few metres) only near the camera: from afar it too reads as freckles.
  const nearShare = float(1).sub(smoothstep(40, 150, distanceM));
  const tone = float(1.12).add(smoothstep(0.3, 0.7, fine).sub(0.5).mul(0.1).mul(nearShare)).add(coarse.mul(0.08).mul(nearShare.mul(0.6).add(0.4))).add(patch.mul(0.12));
  // Swathes tens of metres across, as a meadow seen from a hill: darker lush hollows, pale sunlit
  // rises going a little straw-coloured. Turf only (where the wild grass shows), and a touch less
  // saturated overall, so the land does not read as one coat of green paint.
  const swathe = broad.g;
  const wildShare = float(1).sub(forest).mul(float(1).sub(rock)).mul(float(1).sub(earth)).mul(float(1).sub(soil)).mul(float(1).sub(paved));
  const swatheTint = mix(vec3(0.86, 0.93, 0.8), vec3(1.2, 1.12, 0.88), smoothstep(0.2, 0.8, swathe));
  // And what a meadow is made of when no blade can be told apart: tufts, thin spots and seed heads from under a metre to
  // two or three across, light and straw-coloured against dark and green. From the noise, which has no repeat to show;
  // its mips level it out by themselves where a tuft is smaller than a pixel.
  const mottle = fine.mul(0.2).add(small.g.mul(0.3)).add(crumb.mul(0.5)).sub(0.5);
  const mottled = vec3(1).add(vec3(MOTTLE[0], MOTTLE[1], MOTTLE[2]).mul(mottle));
  const turf = colour.mul(tone).mul(mix(vec3(1), swatheTint.mul(mottled), wildShare));
  const grey = turf.dot(luminance);
  // Beyond the land that may be built on (the map's square; checkSite's edge) the ground is a shade darker
  // and greyer, so the player sees where building stops: a keep near a corner has little room behind it.
  const edgeM = max(positionWorld.x.abs(), positionWorld.z.abs());
  const beyond = smoothstep(MAP.halfM - TOWN.buildingRadiusM - 3, MAP.halfM - TOWN.buildingRadiusM - 1, edgeM);
  const land = mix(turf, vec3(grey), wildShare.mul(0.14));
  // The bank a hand's breadth over the water is wet and dark, and so is the bed under it.
  const wet = float(1).sub(smoothstep(WATER_LEVEL_M + 0.03, WATER_LEVEL_M + 0.22, positionWorld.y.add(ragged.mul(0.16)))).mul(smoothstep(0.02, 0.2, what.g));
  const damp = land.mul(float(1).sub(wet.mul(0.45)));
  // Rain darkens bare earth more than grass.
  const soaked = damp.mul(float(1).sub(wetness.mul(wildShare.mul(-0.16).add(0.3))));
  material.colorNode = mix(soaked, mix(soaked, vec3(grey), 0.45).mul(0.62), beyond);
  if (lib.detailed) {
    const bump = blend((id) => texture(lib.normal, uvOf(id, 1)).depth(int(layerOf(id))).rgb).mul(2).sub(1);
    // Fade the bumps out with distance: far away they only shimmer, and their repeat is a chequer.
    const lean = vec3(bump.x, 0, bump.y.negate()).mul(detailShare);
    material.normalNode = transformNormalToView(normalWorld.add(lean).normalize());
    const orm = blend((id) => texture(lib.orm, uvOf(id, 1)).depth(int(layerOf(id))).rgb);
    material.roughnessNode = orm.y.mul(float(1).sub(wetness.mul(0.3)));
    material.aoNode = mix(float(1), orm.x, detailShare);
  } else {
    material.roughness = 0.9;
  }
  const mesh = new Mesh(geometry, material);
  mesh.name = 'terrain';
  // What the grass field needs (grassView.ts): the mesh's own height grid (rows along +Z, x fastest; each
  // cell cut from (i+1, j) to (i, j+1), as PlaneGeometry splits it) and the cover map.
  const heights = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) heights[i] = position.getY(i);
  const grass: TerrainGrid = { heights, originX: -extentM / 2, originZ: -extentM / 2, cellM: extentM / cells, samples: cells + 1, cover, extentM };
  mesh.userData['grid'] = grass;
  mesh.receiveShadow = true;
  return mesh;
}
