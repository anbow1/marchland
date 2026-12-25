import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { dot, float, max, mix, mrt, output, pass, pow, screenUV, smoothstep, vec2, vec3, vec4, velocity } from 'three/tsl';
import { HalfFloatType, NeutralToneMapping, type Node, PerspectiveCamera, RenderPipeline, Scene, SRGBColorSpace, WebGPURenderer } from 'three/webgpu';
import { CAMERA } from '../config.ts';
import { FrameGovernor, FrameWatch, PassTimer } from './perf.ts';
import { isFull, type Quality } from './quality.ts';
import { installWebGpuCompat } from './webgpuCompat.ts';

// Renderer and post chain (rules §2). One code path: WebGPURenderer falls back
// to WebGL2 by itself. HDR scene pass with a velocity target; TRAA and a light
// sharpen on High, FXAA on Low; bloom from physical brightness; tone map and
// sRGB once, in the output stage. Lights arrive pre-exposed (lighting.ts), so
// the renderer's own exposure stays at 1.
//
// Tone map: ACES. This game has no fire or afterburner for ACES to bend, and
// its warm shift suits sunlit grass and thatch; AgX stays an option for later
// (rules §2.1 asks for the choice to be written down).

export type { Quality } from './quality.ts';

export interface StageSettings {
  quality: Quality;
  /** Ceiling on device pixels per CSS pixel before the governor's scale. */
  maxPixelRatio: number;
  /** And a floor: more pixels than an ordinary screen shows, brought down as it is drawn (Ultra). */
  minPixelRatio?: number;
}

interface GovernorStep {
  scale: number;
}

const GOVERNOR_STEPS: readonly GovernorStep[] = [{ scale: 1 }, { scale: 0.87 }, { scale: 0.76 }, { scale: 0.67 }, { scale: 0.58 }, { scale: 0.5 }, { scale: 0.42 }];

/** Near and far planes: the camera never comes closer than 20 m to what it looks at. */
const CAMERA_NEAR_M = 1;
const CAMERA_FAR_M = 6000;

/**
 * A grade before the tone curve: the scans are photographed under grey skies and read dull (grass,
 * plaster and tiles drift towards one beige), so colour is pushed back out from grey and the mid-tones are given a
 * little more contrast round middle grey. Linear HDR in, linear HDR out.
 */
const GRADE_SATURATION = 1.2;
const GRADE_CONTRAST = 1.08;
const MIDDLE_GREY = 0.18;
/**
 * Split toning, as a film grade does it: shade leans cool (the blue sky fills it), sunlit faces lean warm
 * (the low sun lights them). Each tint has a luminance of 1, so it moves hue, not brightness; the weight
 * runs from shade to light round middle grey.
 */
const SHADE_TINT = [0.97, 0.99, 1.08] as const;
const LIGHT_TINT = [1.03, 1.0, 0.95] as const;

/**
 * Occlusion (high, WebGPU): the light that does not reach under eaves, between barrels and into the corner of a wall
 * and the ground. Searched this far round a point (m), this many samples, at half the resolution (the temporal pass
 * smooths it); full strength in shade, none on what the sun lights brightly (its light is not the sky's), and faded
 * out where a pixel is wider than what it would show (m from the eye).
 */
const AO_RADIUS_M = 1.6;
const AO_SAMPLES = 8;
/** Ultra: at three quarters of the resolution, with more samples: finer shade under eaves and between cobbles. */
const AO_SCALE_ULTRA = 0.75;
const AO_SAMPLES_ULTRA = 12;
const AO_LIT = [0.35, 1.1] as const;
const AO_FADE_M = [140, 320] as const;

function grade(c: Node<'vec4'>): Node<'vec4'> {
  const rgb = max(c.rgb, vec3(0));
  const luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  const saturated = max(mix(vec3(luma), rgb, GRADE_SATURATION), vec3(0));
  const contrasted = pow(saturated.div(MIDDLE_GREY), vec3(GRADE_CONTRAST)).mul(MIDDLE_GREY);
  const toLight = luma.div(luma.add(MIDDLE_GREY));
  const tint = mix(vec3(...SHADE_TINT), vec3(...LIGHT_TINT), toLight);
  // A light lens vignette (about 8% at the corners) settles the eye on the middle of the view.
  const fromCentre = screenUV.sub(vec2(0.5));
  const vignette = float(1).sub(smoothstep(0.18, 0.56, dot(fromCentre, fromCentre)).mul(0.08));
  return vec4(contrasted.mul(tint).mul(vignette), c.a);
}

export class Stage {
  readonly renderer: WebGPURenderer;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly passTimer = new PassTimer();
  readonly governor: FrameGovernor<GovernorStep>;
  private dynamicScale = 1;
  private resizePending = false;
  /** The canvas size (CSS pixels) the drawing buffer was last made for. */
  private sizedW = 0;
  private sizedH = 0;
  private pipeline: RenderPipeline | null = null;
  /** Occlusion in corners and under eaves: on the temporal path until the device proves too slow for it. `?ao` keeps it whatever the frame time (captures). */
  private occlusion = true;
  private readonly keepOcclusion = new URLSearchParams(location.search).has('ao');
  private readonly watch = new FrameWatch();
  /** True once the GPU's context or device is gone: nothing more is drawn (the page has to be loaded again). */
  lost = false;
  /** Called once when that happens, with the reason the browser gives. */
  onLost: ((reason: string) => void) | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly settings: StageSettings,
  ) {
    installWebGpuCompat();
    // `?gl` forces the WebGL2 path (a device whose WebGPU starts but draws nothing).
    // Also once WebGPU has failed on this device before (src/ui/gfxReport.ts keeps that).
    let forceWebGL = new URLSearchParams(location.search).has('gl');
    try {
      forceWebGL ||= localStorage.getItem('marchland.forceWebGL') === '1';
    } catch {
      // No storage: the address alone decides.
    }
    // Very low is for weak tablet GPUs (an Adreno 510): their WebGPU (Dawn over OpenGL ES) lost the device and fell
    // back after a failed start, so they go to WebGL2 at once, and without GPU timer queries (WebGL's gave nothing there).
    const minimal = settings.quality === 'minimal';
    forceWebGL ||= minimal;
    this.renderer = new WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', trackTimestamp: !minimal, forceWebGL });
    this.renderer.inspector = this.passTimer;
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Khronos PBR Neutral: keeps hue and saturation through the curve, where ACES greyed the scans.
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = settings.quality !== 'minimal';
    this.camera = new PerspectiveCamera(CAMERA.fovDeg, 16 / 9, CAMERA_NEAR_M, CAMERA_FAR_M);
    this.scene.add(this.camera);
    this.passTimer.mainScene = this.scene;
    this.passTimer.mainCamera = this.camera;
    // Low starts sharper (more pixels) but may give fewer back: never below two thirds, which on a tablet
    // is a pixel per CSS pixel; under that the picture went soft as a photo out of focus.
    const steps = settings.quality === 'low' ? GOVERNOR_STEPS.filter((s) => s.scale >= 0.66) : settings.quality === 'minimal' ? GOVERNOR_STEPS.filter((s) => s.scale >= 0.75) : GOVERNOR_STEPS;
    this.governor = new FrameGovernor(steps, (step) => {
      if (step.scale !== this.dynamicScale) {
        this.dynamicScale = step.scale;
        this.requestResize();
      }
    });
  }

  async init(): Promise<void> {
    // three calls it for a lost WebGL context and a lost WebGPU device alike; its own handler stops the drawing.
    const report = this.renderer.onDeviceLost.bind(this.renderer);
    this.renderer.onDeviceLost = (info): void => {
      report(info);
      if (this.lost) return;
      this.lost = true;
      this.onLost?.(info.message || 'the graphics context was lost');
    };
    await this.renderer.init();
    this.buildPipeline();
    this.resize();
  }

  get backendName(): string {
    const backend: unknown = this.renderer.backend;
    return typeof backend === 'object' && backend !== null && 'isWebGPUBackend' in backend ? 'WebGPU' : 'WebGL2 (fallback)';
  }

  /** The lowest share of the resolution the governor may draw at, for this quality. */
  get governorFloor(): number {
    return this.governor.lowestScale;
  }

  get governorLabel(): string {
    return `${Math.round(this.governor.step.scale * 100)} %`;
  }

  private buildPipeline(): void {
    // Temporal anti-aliasing wants a velocity target, and for an instanced mesh that means last frame's
    // instance matrix too: four more vertex attributes, past the 16 WebGL2 allows (iPad Safari refused the
    // skinned figures at 19). On WebGL2, and on Low, FXAA without velocity.
    const temporal = isFull(this.settings.quality) && this.backendName === 'WebGPU';
    const ultra = this.settings.quality === 'ultra';
    const scenePass = pass(this.scene, this.camera, { type: HalfFloatType });
    if (temporal) scenePass.setMRT(mrt({ output, velocity }));
    const colour = scenePass.getTextureNode('output');
    const pipeline = new RenderPipeline(this.renderer);
    if (temporal) {
      const depth = scenePass.getTextureNode('depth');
      const motion = scenePass.getTextureNode('velocity');
      let shaded = colour as unknown as Node<'vec4'>;
      if (this.occlusion) {
        const shade = ao(depth, null as unknown as Node<'vec3'>, this.camera);
        shade.resolutionScale = ultra ? AO_SCALE_ULTRA : 0.5;
        shade.useTemporalFiltering = true;
        shade.radius.value = AO_RADIUS_M;
        shade.samples.value = ultra ? AO_SAMPLES_ULTRA : AO_SAMPLES;
        const eyeM = scenePass.getViewZNode().negate();
        const lit = smoothstep(AO_LIT[0], AO_LIT[1], dot(colour.rgb, vec3(0.2126, 0.7152, 0.0722)));
        const open = max(lit, smoothstep(AO_FADE_M[0], AO_FADE_M[1], eyeM));
        shaded = vec4(colour.rgb.mul(mix(shade.getTextureNode().r, float(1), open)), colour.a) as unknown as Node<'vec4'>;
      }
      const aa = traa(shaded, depth, motion, this.camera);
      // Sun on helmets and blades is the only thing bright enough to bloom.
      const lit = aa.add(bloom(aa, 0.04, 0.3, 0));
      pipeline.outputNode = grade(sharpen(lit, 0.3));
    } else if (this.settings.quality === 'minimal') {
      // No anti-aliasing pass: the colour as drawn, graded.
      pipeline.outputNode = grade(colour as unknown as Node<'vec4'>);
    } else {
      pipeline.outputNode = grade(fxaa(colour) as unknown as Node<'vec4'>);
    }
    this.pipeline?.dispose();
    this.pipeline = pipeline;
  }

  /** A frame of play took this long (s): once they are too slow on average, the occlusion goes for good (the governor's
   * lower resolutions come sooner and are taken back; this is the last thing left to give up). */
  watchFrames(frameSeconds: number): void {
    if (!this.occlusion || this.keepOcclusion || !this.governor.enabled || !isFull(this.settings.quality) || this.backendName !== 'WebGPU') return;
    if (!this.watch.add(frameSeconds * 1000)) return;
    this.occlusion = false;
    this.buildPipeline();
    console.log('[graphics] occlusion dropped: the frames are too slow for it');
  }

  /** Draws at this share of the resolution until set back to 1 (the benchmark's lower-resolution row); the governor is off meanwhile. */
  setScale(scale: number): void {
    this.dynamicScale = scale;
    this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.sizedW = w;
    this.sizedH = h;
    const { maxPixelRatio, minPixelRatio = 0 } = this.settings;
    this.renderer.setPixelRatio(Math.max(minPixelRatio, Math.min(window.devicePixelRatio, maxPixelRatio)) * this.dynamicScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * A new size for the drawing buffer, taken at the start of the next render. Resizing the canvas clears it: done
   * after a frame was drawn (the governor decides after drawing, the window's resize event at any time), the page
   * showed the cleared, black canvas for a frame — a black flash on the iPad while zooming, when the governor
   * changes the resolution.
   */
  requestResize(): void {
    this.resizePending = true;
  }

  render(): void {
    if (!this.pipeline) throw new Error('stage.render() before init()');
    // The canvas may change size without a resize event reaching us (an iPad turned round while the page slept).
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.resizePending || (w > 0 && h > 0 && (w !== this.sizedW || h !== this.sizedH))) {
      this.resizePending = false;
      this.resize();
    }
    // Very low: the scene straight to the screen, tone-mapped by the renderer. The scene pass and its full-screen
    // grade cost a half-float target and a second pass over every pixel; on the Tab S2 (Adreno 510) the frame was
    // 50-80 ms of waiting for the GPU at under 100 draw calls.
    if (this.settings.quality === 'minimal') this.renderer.render(this.scene, this.camera);
    else this.pipeline.render();
    this.passTimer.poll(this.renderer);
  }
}
