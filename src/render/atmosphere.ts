import { cameraPosition, float, mix, positionWorld, renderGroup, smoothstep, texture, uniform, varying } from 'three/tsl';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, type Node, NoColorSpace, RedFormat, RepeatWrapping, UnsignedByteType, Vector2 } from 'three/webgpu';
import { tileFbm } from '../core/noise.ts';
import { gale, WIND_X, WIND_Z } from './wind.ts';

// Broken cloud drifting over the land. One field of cloud, read twice: the sky draws it on a deck high over
// the map, and the sun's light on the ground is read through the same field along the sun's direction, so a
// shadow crossing the meadow belongs to a cloud you can see. After Żelazna Kurtyna's sky (src/rts/render/
// atmosphere.ts there), written again for the node materials. The ground's share is worked out per vertex,
// one texture read each, so it costs next to nothing even on Very low.

/** Height of the cloud deck over the water (m). */
const DECK_M = 900;
/** The noise repeats after this much deck (m); its largest clouds are an eighth of it. */
const PERIOD_M = 2600;
const NOISE_PX = 256;
/** Cloud starts at this value of the noise (0–1) and is whole at this one. */
const COVER_FROM = 0.54;
const COVER_FULL = 0.68;
/** The share of the sun a cloud keeps off the ground, and how much brighter the sun is between clouds, so the land as a whole is lit as under the clear sky the light was tuned for. */
const SHADE = 0.36;
const BETWEEN = 1.1;
/** Added to the noise under a closed sky: nearly all of it is cloud then. */
const CLOSED = 0.36;
/** The sine of the lowest sun the clouds' shadows are laid out by. */
const LOWEST_SLANT = 0.5;
/** How fast the clouds go (m/s), with the wind the smoke and the flags show. */
const DRIFT_MS = 6;
/** Towards the horizon the deck thins into the haze: none below this height of the eye's ray, whole above that one. */
const SKY_FROM = 0.02;
const SKY_FULL = 0.16;

/** The haze per metre of air (Lighting sets it: less of it the higher the camera). */
export const haze = uniform(0).setGroup(renderGroup);
/** What is left of a thing's own light through the haze: for what is laid over the ground without the fog's own colour (painted shadows). */
export const throughHaze = (): Node<'float'> => positionWorld.sub(cameraPosition).length().mul(haze).negate().exp();

/** How bright windows, ovens and forges stand out against the hour's light: 1 by day (Lighting sets it, surfaces.ts reads it). */
export const lamps = uniform(1).setGroup(renderGroup);

function cloudTexture(): DataTexture {
  const data = new Uint8Array(NOISE_PX * NOISE_PX);
  for (let y = 0; y < NOISE_PX; y++) {
    for (let x = 0; x < NOISE_PX; x++) {
      const n = tileFbm((x / NOISE_PX) * 8, (y / NOISE_PX) * 8, 8, 5, 71);
      data[y * NOISE_PX + x] = Math.min(255, Math.max(0, Math.round((n * 0.5 + 0.5) * 255)));
    }
  }
  const tex = new DataTexture(data, NOISE_PX, NOISE_PX, RedFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class Clouds {
  private readonly noise = cloudTexture();
  /** In the render group: as an object's own it would stand still on meshes that never change (see Lighting's hazeShare). */
  private readonly drift = uniform(new Vector2()).setGroup(renderGroup);

  /** How much less noise it takes to make cloud: 0 broken cloud, up to a closed deck. */
  private readonly closed = uniform(0).setGroup(renderGroup);
  /** Which way the shadows of the clouds are off from them. */
  private readonly slant: Node<'vec2'>;
  private readonly sunward: Node<'vec2'>;

  /** How far they have gone, in repeats, and when they were last moved on. */
  private gone = 0;
  private lastS = 0;

  /** `sunDir`: towards the sun (unit). */
  constructor(sunDir: Node<'vec3'>) {
    // Never as far off as a low sun throws them: kilometres away, they would leap a field's length with each step of the sun.
    this.slant = sunDir.xz.div(sunDir.y.max(LOWEST_SLANT));
    this.sunward = sunDir.xz.normalize();
  }

  /** `overcast` 0–1: from broken cloud to a closed deck. */
  setCover(overcast: number): void {
    this.closed.value = overcast * CLOSED;
  }

  /** Moves the clouds on: `timeS` is the picture's own clock. */
  update(timeS: number): void {
    // Kept within one repeat: a large offset would lose the texture's fine steps. In a gale they race.
    this.gone = (this.gone + (Math.max(0, timeS - this.lastS) * DRIFT_MS * (1 + 2.5 * gale.value)) / PERIOD_M) % 1000;
    this.lastS = timeS;
    this.drift.value.set((this.gone * WIND_X) % 1, (this.gone * WIND_Z) % 1);
  }

  /** Up to BETWEEN: the share of the sun that reaches the ground here, worked out at each vertex of what is lit. */
  sunShare(): Node<'float'> {
    const deck = positionWorld.xz.add(this.slant.mul(float(DECK_M).sub(positionWorld.y)));
    const n = texture(this.noise, deck.div(PERIOD_M).sub(this.drift)).level(float(0)).r;
    return varying(float(1).sub(smoothstep(COVER_FROM, COVER_FULL, n.add(this.closed)).mul(SHADE)).mul(BETWEEN), 'vSunShare');
  }

  /** The sky with its clouds: `clear` is its colour without them, `direction` the way the eye looks (unit), `lit` and `dark` a cloud's sunny and shaded side. */
  over(clear: Node<'vec3'>, direction: Node<'vec3'>, lit: Node<'vec3'>, dark: Node<'vec3'>): Node<'vec3'> {
    const up = direction.y.max(SKY_FROM);
    const deck = cameraPosition.xz.add(direction.xz.mul(float(DECK_M).sub(cameraPosition.y).div(up)));
    const at = deck.div(PERIOD_M).sub(this.drift);
    // The same field as the ground's, with a finer reading over it that frays the edges.
    const field = (p: Node<'vec2'>): Node<'float'> => texture(this.noise, p).r.add(texture(this.noise, p.mul(4.3)).r.sub(0.5).mul(0.22));
    const here = smoothstep(COVER_FROM, COVER_FULL, field(at).add(this.closed));
    // More cloud on the sun's side of this spot: it is in the cloud's own shade.
    const sunward = smoothstep(COVER_FROM, COVER_FULL + 0.1, field(at.add(this.sunward.mul(110 / PERIOD_M))));
    const colour = mix(lit, dark, sunward.mul(0.75).mul(here));
    return mix(clear, colour, here.mul(smoothstep(SKY_FROM, SKY_FULL, direction.y)).mul(0.92));
  }
}

/** The sun's light scattered into the haze on the eye's way: added to the sky by the horizon and to the land's haze alike, so they meet. */
export function sunHaze(direction: Node<'vec3'>, sunDir: Node<'vec3'>, glow: Node<'vec3'>): Node<'vec3'> {
  return glow.mul(direction.dot(sunDir).max(0).pow(6).mul(HAZE_GLOW));
}

/** 0–1: thins smoke and dust that come up to the camera, which would else fill the picture with one flat puff. */
export function nearFade(): Node<'float'> {
  return smoothstep(NEAR_GONE_M, NEAR_WHOLE_M, positionWorld.sub(cameraPosition).length());
}

/** A puff is gone this close to the camera (m) and whole from this far. */
const NEAR_GONE_M = 5;
const NEAR_WHOLE_M = 16;

/** How strongly the haze towards the sun takes its colour, as a share of the glow round the sun. */
const HAZE_GLOW = 0.09;

/**
 * How far a surface is moved in the shadow test so it does not shade itself, for a shadow map with texels
 * of `texelM`: along the light in shares of the map's depth (`rangeM`), and along the surface's normal in
 * metres. Both grow with the texel. One fixed pair that is enough from afar pushed close shadows 30 cm
 * off the feet that cast them.
 */
export function shadowBias(texelM: number, rangeM: number): { bias: number; normalBias: number } {
  return { bias: -(0.02 + texelM * 0.5) / rangeM, normalBias: 0.02 + texelM * 0.9 };
}
