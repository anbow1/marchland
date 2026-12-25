// The game's music (WebAudio, played live from the notes below; no recordings). Four short pieces of its own, in the old
// church modes over a drone of open fifths, as a few minstrels would play them: a lute (plucked strings, worked out by
// the Karplus–Strong rule), a wooden flute, a bowed drone, a frame drum. Two for the day, one for the night, one for a
// battle. After each piece the minstrels rest, so that the land is heard too; a battle breaks in at once.

export type Mood = 'day' | 'night' | 'battle';

/** Steps of the scale above its tonic, in semitones. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10] as const;
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10] as const;

interface Tune {
  /** One bar an entry: notes as degree:beats (0 the tonic, 7 its octave, "r" a rest), and the bar's chord by its root's degree. */
  bars: readonly (readonly [string, number])[];
}

interface Piece {
  name: string;
  moods: readonly Mood[];
  mode: readonly number[];
  /** The tonic of the melody, as a MIDI note. */
  tonic: number;
  beatS: number;
  beats: number;
  a: Tune;
  b: Tune;
  /** The order the two halves are played in, and what plays the melody each time. */
  form: readonly ['a' | 'b', 'lute' | 'flute' | 'both' | 'horn'][];
  /** Strokes of the drum in a bar: beat and weight. */
  drum: readonly (readonly [number, number])[];
  /** Beats of a bar on which the lute's accompaniment plucks the chord's notes, low to high. */
  pluck: readonly number[];
}

export const PIECES: readonly Piece[] = [
  {
    name: 'At the ford',
    moods: ['day'],
    mode: DORIAN,
    tonic: 62,
    beatS: 0.62,
    beats: 3,
    a: { bars: [['0:1 2:1 4:1', 0], ['4:1.5 5:.5 4:1', 0], ['3:1 2:1 1:1', 3], ['2:2 1:1', 2], ['0:1 2:1 4:1', 0], ['6:1.5 5:.5 4:1', 6], ['3:1 1:1 2:.5 1:.5', 6], ['0:3', 0]] },
    b: { bars: [['4:1 7:1 7:1', 0], ['8:1 7:.5 6:.5 4:1', 6], ['5:1 4:1 3:1', 3], ['4:3', 0], ['4:1 6:1 5:.5 4:.5', 4], ['3:1 2:.5 1:.5 2:1', 2], ['1:1 -1:1 1:1', 6], ['0:3', 0]] },
    form: [['a', 'lute'], ['a', 'flute'], ['b', 'lute'], ['b', 'flute'], ['a', 'both'], ['b', 'both']],
    drum: [],
    pluck: [0, 1, 2],
  },
  {
    name: 'Market dance',
    moods: ['day'],
    mode: DORIAN,
    tonic: 67,
    beatS: 0.2,
    beats: 6,
    a: { bars: [['0:2 0:1 2:2 3:1', 0], ['4:2 4:1 3:1 2:1 1:1', 0], ['2:2 3:1 1:2 2:1', 2], ['1:2 2:1 1:3', 4], ['0:2 0:1 2:2 3:1', 0], ['4:2 4:1 3:1 2:1 1:1', 0], ['2:1 3:1 2:1 1:2 -1:1', 6], ['0:6', 0]] },
    b: { bars: [['4:2 4:1 5:2 6:1', 4], ['7:2 6:1 5:1 4:1 5:1', 3], ['6:2 5:1 4:2 3:1', 6], ['4:6', 0], ['4:2 4:1 5:2 6:1', 4], ['7:2 8:1 7:1 6:1 5:1', 3], ['4:1 3:1 2:1 1:2 -1:1', 6], ['0:6', 0]] },
    form: [['a', 'lute'], ['a', 'both'], ['b', 'flute'], ['b', 'both'], ['a', 'flute'], ['a', 'both'], ['b', 'both'], ['a', 'both']],
    drum: [[0, 1], [2, 0.35], [3, 0.7], [5, 0.45]],
    pluck: [0, 3, 5],
  },
  {
    name: 'Watch fires',
    moods: ['night'],
    mode: AEOLIAN,
    tonic: 57,
    beatS: 0.78,
    beats: 4,
    a: { bars: [['4:2 2:1 3:1', 0], ['4:3 7:1', 0], ['6:1 5:1 4:1 3:1', 6], ['4:4', 2], ['3:2 4:1 3:1', 3], ['2:2 0:1 1:1', 5], ['2:1 1:1 0:1 -1:1', 6], ['0:4', 0]] },
    b: { bars: [['7:2 6:1 7:1', 0], ['8:2 7:1 6:1', 6], ['5:1 6:1 7:1 5:1', 5], ['6:4', 2], ['4:2 5:1 6:1', 2], ['7:1 6:1 4:2', 0], ['3:1 2:1 1:1 -1:1', 6], ['0:4', 0]] },
    form: [['a', 'lute'], ['b', 'flute'], ['a', 'flute'], ['b', 'both'], ['a', 'lute']],
    drum: [],
    pluck: [0, 1, 2, 3],
  },
  {
    name: 'The banners go forward',
    moods: ['battle'],
    mode: DORIAN,
    tonic: 62,
    beatS: 0.47,
    beats: 4,
    a: { bars: [['0:1.5 0:.5 4:2', 0], ['3:1 2:1 3:2', 3], ['2:1.5 1:.5 2:1 3:1', 2], ['4:4', 0], ['4:1.5 5:.5 6:2', 6], ['5:1 4:1 3:2', 3], ['2:1 1:1 -1:1 1:1', 6], ['0:4', 0]] },
    b: { bars: [['7:2 7:1 6:1', 0], ['4:3 r:1', 0], ['6:2 6:1 5:1', 6], ['3:3 r:1', 3], ['4:1 5:1 6:1 4:1', 4], ['5:2 3:2', 3], ['2:1 3:1 1:2', 6], ['0:4', 0]] },
    form: [['a', 'horn'], ['a', 'horn'], ['b', 'horn'], ['b', 'both'], ['a', 'horn']],
    drum: [[0, 1], [1, 0.5], [1.5, 0.35], [2, 0.8], [3, 0.6], [3.5, 0.4]],
    pluck: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
  },
];

/** Seconds the minstrels rest between two pieces: from, to. */
const REST_S = [25, 60] as const;
/** Bars are written out this far ahead (s). */
const AHEAD_S = 1.2;
/** How long one mood takes to give way to a battle, or a battle to fall silent. */
const FADE_S = 1.6;

/** One bar's notes: degree (NaN a rest), and beats. */
export function notesOf(bar: string): [number, number][] {
  return bar.split(' ').map((n) => {
    const [degree, beats] = n.split(':');
    return [degree === 'r' ? Number.NaN : Number(degree), Number(beats)];
  });
}

const hzOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** A degree of a piece's scale as a MIDI note. */
function pitchOf(p: Piece, degree: number): number {
  const octave = Math.floor(degree / 7);
  return p.tonic + 12 * octave + (p.mode[degree - 7 * octave] as number);
}

/** The lute's notes under a bar: root, fifth, octave, and the third only high up, where it is sweet. */
function chordOf(p: Piece, root: number): number[] {
  const base = pitchOf(p, root);
  const low = base - (base - 24 >= 38 ? 24 : 12);
  const third = pitchOf(p, root + 2) - base;
  return [low, low + 7, low + 12, low + 12 + third, low + 19, low + 12 + third, low + 12, low + 7];
}

/** Every string a piece plucks. */
export function stringsOf(p: Piece): number[] {
  const all = new Set<number>([p.tonic, p.tonic - 5, p.tonic - 12]);
  for (const tune of [p.a, p.b]) {
    for (const [bar, root] of tune.bars) {
      for (const [degree] of notesOf(bar)) if (!Number.isNaN(degree)) all.add(pitchOf(p, degree));
      const chord = chordOf(p, root);
      p.pluck.forEach((_, i) => all.add(chord[i % chord.length] as number));
    }
  }
  return [...all];
}

export class Music {
  private readonly bus: GainNode;
  private readonly hall: ConvolverNode;
  private readonly strings = new Map<number, AudioBuffer>();
  private readonly noise: AudioBuffer;
  private piece: Piece | null = null;
  private last: Piece | null = null;
  /** The piece they are tuning up for. */
  private waiting: Piece | null = null;
  /** What is played now goes through its own gain, so that it can be faded and the next begin. */
  private stage: GainNode | null = null;
  private part = 0;
  private bar = 0;
  private nextAt = 0;
  private restUntil: number;
  mood: Mood = 'day';

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
    private readonly random: () => number = Math.random,
    firstRestS = 6,
  ) {
    this.bus = ctx.createGain();
    this.bus.connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    // A stone room: two seconds of noise dying away, darker as it goes.
    const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      let low = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length;
        low += (random() * 2 - 1 - low) * (0.55 - 0.45 * t);
        d[i] = low * (1 - t) ** 3.2;
      }
    }
    this.hall = ctx.createConvolver();
    this.hall.buffer = room;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.hall.connect(wet).connect(this.bus);
    this.restUntil = ctx.currentTime + firstRestS;
  }

  /** The name of what is being played, or null while they rest. */
  get playing(): string | null {
    return this.piece?.name ?? null;
  }

  /** Several times a second: writes out the bars that are due. */
  update(mood: Mood): void {
    const now = this.ctx.currentTime;
    const turned = mood !== this.mood && (mood === 'battle' || this.mood === 'battle');
    this.mood = mood;
    if (turned) {
      this.hush(now);
      this.waiting = null;
      this.restUntil = now + (mood === 'battle' ? FADE_S * 0.6 : 12);
    }
    if (!this.piece) {
      if (now < this.restUntil) {
        if (!this.waiting) this.waiting = this.choose();
        this.tuneUp();
        return;
      }
      this.begin(now);
    }
    // Left behind (the page slept): go on from here, not all the missed bars at once.
    if (this.nextAt < now - 0.2) this.nextAt = now + 0.1;
    while (this.piece && this.nextAt < now + AHEAD_S) this.writeBar();
    this.tuneUp();
  }

  /**
   * Works out one string not worked out yet (a millisecond or so each: all at once would be felt): first those of the
   * piece to come, then the battle's, which gives no warning.
   */
  private tuneUp(): void {
    for (const p of [this.waiting, ...PIECES.filter((q) => q.moods.includes('battle'))]) {
      const wanted = p ? stringsOf(p).find((midi) => !this.strings.has(midi)) : undefined;
      if (wanted === undefined) continue;
      this.stringOf(wanted);
      return;
    }
  }

  /** Lets what is being played die away. */
  private hush(now: number): void {
    if (this.stage) {
      this.stage.gain.cancelScheduledValues(now);
      this.stage.gain.setTargetAtTime(0, now, FADE_S / 3);
    }
    this.piece = null;
    this.stage = null;
  }

  /** A piece for the mood, another than the last if there is one. */
  private choose(): Piece {
    const fit = PIECES.filter((p) => p.moods.includes(this.mood));
    const fresh = fit.filter((p) => p !== this.last);
    const from = fresh.length > 0 ? fresh : fit;
    return from[Math.floor(this.random() * from.length)] as Piece;
  }

  private begin(now: number): void {
    this.piece = this.waiting?.moods.includes(this.mood) ? this.waiting : this.choose();
    this.waiting = null;
    this.last = this.piece;
    this.stage = this.ctx.createGain();
    this.stage.connect(this.bus);
    this.stage.connect(this.hall);
    this.part = 0;
    this.bar = 0;
    this.nextAt = now + 0.15;
  }

  private writeBar(): void {
    const p = this.piece as Piece;
    const [half, who] = p.form[this.part] as (typeof p.form)[number];
    const tune = p[half];
    const [melody, root] = tune.bars[this.bar] as (typeof tune.bars)[number];
    const barS = p.beats * p.beatS;
    const at = this.nextAt;
    // The melody. People do not play like clocks: each note a hair early or late, the first of the bar a little stronger.
    let beat = 0;
    for (const [degree, beats] of notesOf(melody)) {
      const t = at + beat * p.beatS + (this.random() - 0.5) * 0.014;
      const s = beats * p.beatS;
      const strong = beat === 0 ? 1 : 0.82;
      if (!Number.isNaN(degree)) {
        const midi = pitchOf(p, degree);
        if (who === 'lute' || who === 'both') this.lute(t, midi, 0.3 * strong);
        if (who === 'flute' || who === 'both') this.flute(t, s, midi + 12, (who === 'both' ? 0.05 : 0.065) * strong);
        if (who === 'horn' || (who === 'both' && p.moods.includes('battle'))) this.horn(t, s, midi - 12, 0.075 * strong);
      }
      beat += beats;
    }
    const chord = chordOf(p, root);
    p.pluck.forEach((b, i) => this.lute(at + b * p.beatS + (this.random() - 0.5) * 0.012, chord[i % chord.length] as number, i === 0 ? 0.24 : 0.13));
    // The drone holds the tonic and its fifth through a half; it breathes at every other bar.
    if (this.bar % 2 === 0) for (const step of [-24, -17]) this.drone(at, barS * 2 + 0.25, p.tonic + step + (p.tonic + step < 36 ? 12 : 0), who === 'lute' ? 0.018 : 0.026);
    for (const [b, weight] of p.drum) this.drum(at + b * p.beatS, weight * (who === 'lute' ? 0.12 : 0.2));

    this.nextAt = at + barS;
    this.bar += 1;
    if (this.bar < tune.bars.length) return;
    this.bar = 0;
    this.part += 1;
    if (this.part < p.form.length) return;
    // The end: the last chord rings, and they rest. In a battle they go on at once with the next.
    this.lute(this.nextAt, p.tonic, 0.28);
    this.lute(this.nextAt + 0.03, p.tonic - 5, 0.2);
    this.lute(this.nextAt + 0.06, p.tonic - 12, 0.22);
    this.piece = null;
    this.stage = null;
    this.restUntil = this.nextAt + (this.mood === 'battle' ? 2.5 : REST_S[0] + this.random() * (REST_S[1] - REST_S[0]));
  }

  /** A plucked string of this pitch, worked out once: noise running round a loop as long as its wave, a little duller every time. */
  private stringOf(midi: number): AudioBuffer {
    let buffer = this.strings.get(midi);
    if (buffer) return buffer;
    const rate = this.ctx.sampleRate;
    const period = rate / hzOf(midi);
    const whole = Math.floor(period - 0.5);
    // The loop's length in whole samples, and the rest of it as an all-pass: in tune also high up.
    const part = period - 0.5 - whole;
    const c = (1 - part) / (1 + part);
    const n = Math.floor(rate * 2.4);
    buffer = this.ctx.createBuffer(1, n, rate);
    const out = buffer.getChannelData(0);
    const line = new Float32Array(whole);
    let soft = 0;
    for (let i = 0; i < whole; i++) {
      // Plucked with the flesh of a finger, a sixth of the way along: no harsh top, and a hollow in it.
      soft += (this.random() * 2 - 1 - soft) * 0.55;
      line[i] = soft;
    }
    const nut = Math.max(1, Math.floor(whole / 6));
    const start = Float32Array.from(line, (v, i) => v - (line[(i + whole - nut) % whole] as number) * 0.7);
    // Nothing that pushes one way only: it would thump.
    const lean = start.reduce((n, v) => n + v, 0) / whole;
    for (let i = 0; i < whole; i++) line[i] = (start[i] as number) - lean;
    const keep = 0.9985 - 0.00006 * Math.max(0, midi - 50);
    let before = 0;
    let lastIn = 0;
    let lastOut = 0;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const k = i % whole;
      const v = line[k] as number;
      out[i] = v;
      peak = Math.max(peak, Math.abs(v));
      const mean = keep * 0.5 * (v + before);
      before = v;
      const passed = c * mean + lastIn - c * lastOut;
      lastIn = mean;
      lastOut = passed;
      line[k] = passed;
    }
    // To one loudness, faded in over a hair and out at the end.
    for (let i = 0; i < n; i++) out[i] = ((out[i] as number) / peak) * Math.min(1, i / 40) * Math.min(1, (n - i) / (rate * 0.4));
    this.strings.set(midi, buffer);
    return buffer;
  }

  private lute(at: number, midi: number, level: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.stringOf(midi);
    // The belly of the lute: warm about 220 Hz, nothing much over 4 kHz.
    const body = this.ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 220;
    body.gain.value = 5;
    const top = this.ctx.createBiquadFilter();
    top.type = 'lowpass';
    top.frequency.value = 3800;
    const g = this.ctx.createGain();
    g.gain.value = level;
    src.connect(body).connect(top).connect(g).connect(this.stage as GainNode);
    src.start(Math.max(at, this.ctx.currentTime));
  }

  /** A wooden flute: nearly a sine, a breath of noise at its start and through it, a vibrato that comes late. */
  private flute(at: number, seconds: number, midi: number, level: number): void {
    const ctx = this.ctx;
    const hz = hzOf(midi);
    const end = at + seconds * 0.94;
    const g = this.swell(at, end, 0.055, 0.09, level);
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 4.8;
    const depth = ctx.createGain();
    depth.gain.value = 0;
    depth.gain.setValueAtTime(0, at + 0.22);
    depth.gain.linearRampToValueAtTime(hz * 0.005, at + 0.6);
    vibrato.connect(depth);
    for (const [share, part] of [[1, 1], [2, 0.16], [3, 0.05]] as const) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz * share;
      depth.connect(osc.frequency);
      const mix = ctx.createGain();
      mix.gain.value = part;
      osc.connect(mix).connect(g);
      osc.start(at);
      osc.stop(end + 0.15);
    }
    const breath = ctx.createBufferSource();
    breath.buffer = this.noise;
    breath.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = hz * 1.5;
    band.Q.value = 1.4;
    const air = ctx.createGain();
    air.gain.value = 0.1;
    breath.connect(band).connect(air).connect(g);
    breath.start(at, this.random() * 0.5);
    breath.stop(end + 0.15);
    vibrato.start(at);
    vibrato.stop(end + 0.15);
  }

  /** A bowed drone, a hurdy-gurdy's: two saws a hair apart, only their dark part let through. */
  private drone(at: number, seconds: number, midi: number, level: number): void {
    const g = this.swell(at, at + seconds, 0.5, 0.7, level);
    const dark = this.ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 520;
    dark.connect(g);
    for (const cents of [-5, 4]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hzOf(midi);
      osc.detune.value = cents;
      osc.connect(dark);
      osc.start(at);
      osc.stop(at + seconds + 0.9);
    }
  }

  /** A war horn, low and round. */
  private horn(at: number, seconds: number, midi: number, level: number): void {
    const hz = hzOf(midi);
    const end = at + seconds * 0.92;
    const g = this.swell(at, end, 0.07, 0.12, level);
    const bell = this.ctx.createBiquadFilter();
    bell.type = 'lowpass';
    bell.frequency.setValueAtTime(hz * 1.6, at);
    bell.frequency.linearRampToValueAtTime(hz * 5, at + 0.1);
    bell.frequency.linearRampToValueAtTime(hz * 2.6, end);
    bell.connect(g);
    for (const cents of [-7, 6]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.detune.value = cents;
      osc.connect(bell);
      osc.start(at);
      osc.stop(end + 0.2);
    }
  }

  /** A frame drum: the skin's falling thump and the hand on it. */
  private drum(at: number, level: number): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(128, at);
    osc.frequency.exponentialRampToValueAtTime(62, at + 0.12);
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0006, at + 0.34);
    osc.connect(g).connect(this.stage as GainNode);
    osc.start(at);
    osc.stop(at + 0.36);
    const hand = this.ctx.createBufferSource();
    hand.buffer = this.noise;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    const slap = this.ctx.createGain();
    slap.gain.value = 0;
    slap.gain.setValueAtTime(level * 0.35, at);
    slap.gain.exponentialRampToValueAtTime(0.0006, at + 0.05);
    hand.connect(band).connect(slap).connect(this.stage as GainNode);
    hand.start(at, this.random() * 0.8, 0.07);
  }

  /** A blown or bowed note's loudness: up in `rise`, held, and gone `fall` after its end. */
  private swell(at: number, end: number, rise: number, fall: number, level: number): GainNode {
    const g = this.ctx.createGain();
    const top = Math.min(at + rise, (at + end) / 2);
    g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, top);
    g.gain.setValueAtTime(level * 0.9, Math.max(top, end - fall * 0.4));
    g.gain.linearRampToValueAtTime(0.0001, end + fall * 0.6);
    g.connect(this.stage as GainNode);
    return g;
  }
}
