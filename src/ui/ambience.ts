// What is heard round the camera (WebAudio, all made in code): the wind, louder from high up and in a gale; rain; water
// lapping at a bank; birds by day, more of them by a wood, and none in the rain; crickets and now and then an owl after
// dark; a hammer on an anvil and a mallet on wood where the town is at work; the crackle of a fire. The noises that go
// on are loops whose loudness is led slowly to what the place asks for; the rest are single calls thrown in by chance.

/** The place the camera looks at, each 0–1 but the hour. */
export interface Surroundings {
  /** 1 down among the houses, 0 over the whole map. */
  near: number;
  hour: number;
  rain: number;
  gale: number;
  water: number;
  wood: number;
  /** People at work about. */
  town: number;
  fire: number;
}

/** Hours of birdsong, and of the night's crickets. */
const BIRDS_FROM_H = 5;
const BIRDS_TO_H = 20;
/** The loops' noise: long enough that nobody hears it come round. */
const NOISE_S = 7;

interface Loop {
  gain: GainNode;
  filter: BiquadFilterNode;
}

export class Ambience {
  private readonly noise: AudioBuffer;
  private readonly wind: Loop;
  private readonly whistle: Loop;
  private readonly rainHigh: Loop;
  private readonly rainLow: Loop;
  private readonly water: Loop;
  private readonly blaze: Loop;
  private place: Surroundings = { near: 0, hour: 12, rain: 0, gale: 0, water: 0, wood: 0, town: 0, fire: 0 };
  /** Where each loop's loudness was last sent. */
  private readonly led = new Map<AudioParam, number>();
  /** Audio seconds at which each kind of call is next heard. */
  private readonly next = { gust: 0, bird: 0, cricket: 0, owl: 0, work: 0, pop: 0 };

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly random: () => number = Math.random,
  ) {
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_S), ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    this.wind = this.loop('lowpass', 380, 0.4, 0.8);
    this.whistle = this.loop('bandpass', 760, 7, 1);
    this.rainHigh = this.loop('highpass', 2600, 0.5, 1);
    this.rainLow = this.loop('bandpass', 520, 0.5, 0.7);
    this.water = this.loop('bandpass', 640, 0.8, 0.55);
    this.blaze = this.loop('lowpass', 210, 0.7, 0.6);
  }

  private loop(type: BiquadFilterType, hz: number, q: number, rate: number): Loop {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = rate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.out);
    src.start(0, this.random() * NOISE_S);
    return { gain, filter };
  }

  /** Several times a second: what the place is like now. Leads the loops there and throws in the calls due before the next. */
  update(place: Surroundings): void {
    this.place = place;
    const now = this.ctx.currentTime;
    const lead = (p: AudioParam, to: number, s: number): void => {
      // Only when it is somewhere else: a list of the same orders four times a second would grow all game.
      if (Math.abs((this.led.get(p) ?? 0) - to) <= to * 0.02) return;
      this.led.set(p, to);
      p.setTargetAtTime(to, now, s);
    };
    if (now >= this.next.gust) {
      // A gust: the wind's loudness and pitch wander.
      const gust = this.random();
      const high = 1 - place.near;
      lead(this.wind.gain.gain, (0.045 + 0.07 * high + 0.2 * place.gale) * (0.55 + 0.75 * gust), 0.9);
      lead(this.wind.filter.frequency, 260 + 260 * gust + 260 * place.gale, 1.1);
      lead(this.whistle.gain.gain, 0.09 * place.gale * gust * gust, 0.7);
      lead(this.whistle.filter.frequency, 560 + 520 * gust, 0.9);
      lead(this.water.gain.gain, 0.16 * place.water * place.near * (0.6 + 0.6 * this.random()), 0.5);
      this.next.gust = now + 0.8 + 2.2 * this.random();
    }
    lead(this.rainHigh.gain.gain, place.rain * (0.03 + 0.045 * place.near), 1.5);
    lead(this.rainLow.gain.gain, place.rain * 0.075, 1.5);
    lead(this.blaze.gain.gain, 0.3 * place.fire * place.near, 0.6);
    this.calls(now);
  }

  private calls(now: number): void {
    const { near, hour, rain, gale, wood, town, fire } = this.place;
    const day = hour >= BIRDS_FROM_H && hour < BIRDS_TO_H;
    const rnd = this.random;
    const due = (kind: keyof Ambience['next'], meanS: number): boolean => {
      if (now < this.next[kind]) return false;
      const first = this.next[kind] === 0;
      this.next[kind] = now + meanS * (0.35 + 1.3 * rnd());
      return !first;
    };
    if (day && rain < 0.2 && gale < 0.6 && due('bird', 5.5 - 3.6 * wood)) this.bird(now + 0.05, (0.25 + 0.75 * near) * (0.4 + 0.6 * wood) * 0.11);
    if (!day && rain < 0.2 && due('cricket', 0.75)) this.cricket(now + 0.05, near * 0.03);
    if (!day && wood > 0.1 && due('owl', 24)) this.owl(now + 0.05, near * 0.09);
    if (day && town > 0.05 && due('work', 3.4 - 2.2 * town)) this.work(now + 0.05, near * 0.2);
    if (fire > 0.02 && due('pop', 0.16)) for (let k = 0; k < 3; k++) this.pop(now + 0.02 + rnd() * 0.25, near * fire * (0.05 + 0.2 * rnd() * rnd()));
  }

  /** Where one caller sits: somewhere from the left of the listener to the right. */
  private spot(): AudioNode {
    const side = this.ctx.createStereoPanner();
    side.pan.value = this.random() * 1.6 - 0.8;
    side.connect(this.out);
    return side;
  }

  /** One sung note gliding from one pitch to another. */
  private note(g: AudioNode, at: number, seconds: number, fromHz: number, toHz: number, level: number, type: OscillatorType = 'sine'): void {
    if (level < 0.0004) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, at);
    osc.frequency.exponentialRampToValueAtTime(toHz, at + seconds);
    const shape = this.ctx.createGain();
    shape.gain.value = 0;
    shape.gain.setValueAtTime(0.0001, at);
    shape.gain.linearRampToValueAtTime(level, at + Math.min(0.02, seconds * 0.3));
    shape.gain.setValueAtTime(level * 0.8, at + seconds * 0.6);
    shape.gain.linearRampToValueAtTime(0.0001, at + seconds);
    osc.connect(shape).connect(g);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }

  private bird(at: number, level: number): void {
    const rnd = this.random;
    const g = this.spot();
    const kind = rnd();
    if (kind < 0.38) {
      // A tit: two notes by turns, high then low.
      const hz = 4300 + rnd() * 900;
      const times = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < times; k++) {
        this.note(g, at + k * 0.3, 0.1, hz * 1.02, hz, level * 0.8);
        this.note(g, at + k * 0.3 + 0.13, 0.12, hz * 0.79, hz * 0.76, level * 0.7);
      }
    } else if (kind < 0.75) {
      // A blackbird: a slow, fluty phrase that ends in a scratch of high notes.
      let t = at;
      const notes = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < notes; k++) {
        const hz = 1700 + rnd() * 1100;
        const s = 0.13 + rnd() * 0.2;
        this.note(g, t, s, hz, hz * (0.86 + rnd() * 0.3), level);
        t += s + 0.03 + rnd() * 0.06;
      }
      for (let k = 0; k < 4; k++) this.note(g, t + k * 0.055, 0.045, 4200 + rnd() * 1800, 3600 + rnd() * 1500, level * 0.35);
    } else if (kind < 0.94) {
      // A finch: a trill that falls.
      const n = 7 + Math.floor(rnd() * 6);
      const hz = 4600 + rnd() * 600;
      for (let k = 0; k < n; k++) this.note(g, at + k * 0.075, 0.055, hz * (1 - 0.025 * k) * 1.07, hz * (1 - 0.025 * k) * 0.92, level * 0.55);
    } else {
      // A cuckoo, far off.
      for (let k = 0; k < 3; k++) {
        this.note(g, at + k * 1.1, 0.2, 690, 680, level * 0.8);
        this.note(g, at + k * 1.1 + 0.32, 0.3, 555, 545, level * 0.8);
      }
    }
  }

  private cricket(at: number, level: number): void {
    const g = this.spot();
    const hz = 4100 + this.random() * 700;
    for (let k = 0; k < 3; k++) this.note(g, at + k * 0.042, 0.03, hz, hz, level);
  }

  private owl(at: number, level: number): void {
    const g = this.spot();
    this.note(g, at, 0.5, 372, 350, level);
    this.note(g, at + 1.1, 0.16, 360, 366, level * 0.7);
    this.note(g, at + 1.4, 0.9, 378, 338, level);
  }

  /** Two or three strokes: a smith's hammer, or a mallet on wood. */
  private work(at: number, level: number): void {
    const g = this.spot();
    const smith = this.random() < 0.45;
    const strokes = 2 + Math.floor(this.random() * 3);
    const beat = smith ? 0.42 : 0.34;
    for (let k = 0; k < strokes; k++) {
      const t = at + k * beat;
      if (smith) {
        // An anvil rings on partials that are no chord.
        [1, 1.52, 2.76, 4.1].forEach((share, i) => this.ring(g, t, 0.5 / (1 + i * 0.6), 1240 * share, (level * 0.32) / (1 + i)));
      } else this.tick(g, t, 0.05, 700 + this.random() * 250, level);
    }
  }

  private pop(at: number, level: number): void {
    const g = this.spot();
    this.tick(g, at, 0.012 + this.random() * 0.02, 900 + this.random() * 2600, level);
  }

  private ring(g: AudioNode, at: number, seconds: number, hz: number, level: number): void {
    const osc = this.ctx.createOscillator();
    osc.frequency.value = hz;
    const shape = this.ctx.createGain();
    shape.gain.value = 0;
    shape.gain.setValueAtTime(level, at);
    shape.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(shape).connect(g);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }

  /** A short knock of noise about a pitch. */
  private tick(g: AudioNode, at: number, seconds: number, hz: number, level: number): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = 2.2;
    const shape = this.ctx.createGain();
    shape.gain.value = 0;
    shape.gain.setValueAtTime(level * 2.4, at);
    shape.gain.exponentialRampToValueAtTime(0.0004, at + seconds);
    src.connect(filter).connect(shape).connect(g);
    src.start(at, this.random() * (NOISE_S - 0.2), seconds + 0.02);
  }
}
