import { sound } from './tokens.ts';

/** Every sound is made here from noise and sine waves. Nothing is recorded or downloaded. */
type Voice = (kit: Synth, at: number, strength: number) => void;

interface Noise { length: number; from: number; to?: number; q?: number; gain: number; type?: BiquadFilterType; attack?: number; delay?: number; flutter?: number }
interface Tone { length: number; from: number; to?: number; gain: number; wave?: OscillatorType; delay?: number; attack?: number }

const cues = {
  hover: (k, t) => k.noise(t, { length: 0.03, from: 5200, q: 1.2, gain: 0.05 }),
  select: (k, t) => { k.noise(t, { length: 0.07, from: 2600, to: 4200, gain: 0.14 }); k.tone(t, { length: 0.16, from: 1180, gain: 0.05, wave: 'triangle' }); },
  denied: (k, t) => k.tone(t, { length: 0.14, from: 150, to: 110, gain: 0.16, wave: 'triangle' }),
  step: (k, t) => { k.noise(t, { length: 0.06, from: 900, to: 420, gain: 0.22 }); k.noise(t + 0.02, { length: 0.05, from: 3800, gain: 0.05 }); },
  rustle: (k, t) => k.noise(t, { length: 0.26, from: 2400, to: 5200, gain: 0.13, attack: 0.06, flutter: 31 }),
  /** Colour takes on paper: a soft tap. */
  dab: (k, t) => { k.noise(t, { length: 0.05, from: 2200, to: 900, q: 1.4, gain: 0.14 }); k.tone(t, { length: 0.08, from: 620, to: 900, gain: 0.045, wave: 'triangle' }); },
  /** Two blades close on cloth. */
  snip: (k, t) => { for (const at of [0, 0.16]) { k.noise(t + at, { length: 0.07, from: 5600, to: 2600, q: 3, gain: 0.22 }); k.tone(t + at + 0.06, { length: 0.07, from: 3100, gain: 0.05, wave: 'triangle' }); } },
  /** A load comes down on a back: wood, leather, and the ground under it. */
  load: (k, t, s) => { k.tone(t, { length: 0.3, from: 118, to: 44, gain: 0.62 * s }); k.noise(t, { length: 0.12, from: 620, to: 210, gain: 0.34 * s }); k.noise(t + 0.07, { length: 0.2, from: 1500, to: 800, q: 3, gain: 0.1 * s, flutter: 21 }); },
  lift: (k, t) => { k.noise(t, { length: 0.16, from: 900, to: 2600, gain: 0.15, attack: 0.05, flutter: 27 }); k.tone(t, { length: 0.12, from: 190, to: 260, gain: 0.06, wave: 'triangle' }); },
  /** A weight on a brass pan, and the chain it hangs on. */
  pan: (k, t, s) => { k.tone(t, { length: 0.5, from: 1480, gain: 0.05 * s }); k.tone(t, { length: 0.7, from: 2230, gain: 0.028 * s }); k.tone(t, { length: 0.14, from: 210, to: 150, gain: 0.16 * s, wave: 'triangle' }); for (let i = 0; i < 4; i++) k.noise(t + 0.05 + i * 0.05, { length: 0.03, from: 4200 + i * 500, q: 4, gain: 0.05 }); },
  deal: (k, t) => { k.noise(t, { length: 0.1, from: 1400, to: 700, gain: 0.3 }); k.noise(t + 0.16, { length: 0.1, from: 1500, to: 700, gain: 0.26 }); [523, 659, 784].forEach((f, i) => k.tone(t + 0.24 + i * 0.07, { length: 0.8, from: f, gain: 0.09, attack: 0.01, wave: 'triangle' })); },
  unfold: (k, t) => { k.noise(t, { length: 0.42, from: 900, to: 4600, gain: 0.2, attack: 0.1, flutter: 24 }); k.noise(t + 0.34, { length: 0.06, from: 620, gain: 0.3 }); },
  swing: (k, t, s) => k.noise(t, { length: 0.24, from: 500, to: 2600, q: 1.6, gain: 0.3 * s, attack: 0.12 }),
  hit: (k, t, s) => {
    k.tone(t, { length: 0.28, from: 170, to: 42, gain: 0.85 * s });
    k.noise(t, { length: 0.09, from: 2200, to: 500, gain: 0.55 * s });
    k.noise(t + 0.03, { length: 0.2, from: 4200, to: 2600, gain: 0.16 * s, flutter: 48 });
  },
  tear: (k, t) => { k.noise(t, { length: 0.55, from: 1900, to: 6200, gain: 0.34, flutter: 62 }); k.noise(t + 0.1, { length: 0.4, from: 900, to: 2600, gain: 0.16, flutter: 37 }); },
  arrow: (k, t) => { k.tone(t, { length: 0.1, from: 340, to: 190, gain: 0.2, wave: 'triangle' }); k.noise(t, { length: 0.28, from: 2600, to: 1200, q: 3, gain: 0.2 }); },
  Fire: (k, t, s) => {
    k.noise(t, { length: 1.1, from: 260, to: 1500, gain: 0.6 * s, type: 'lowpass', attack: 0.09 });
    k.tone(t, { length: 0.5, from: 96, to: 48, gain: 0.4 * s });
    for (let i = 0; i < 12; i++) k.noise(t + 0.15 + i * 0.07 + Math.random() * 0.05, { length: 0.02, from: 3000 + Math.random() * 3000, gain: 0.2 });
  },
  Frost: (k, t, s) => [2093, 2794, 3520, 4699].forEach((f, i) => k.tone(t + i * 0.035, { length: 0.5, from: f, gain: 0.07 * s, wave: 'triangle' })),
  Storm: (k, t, s) => { k.noise(t, { length: 0.16, from: 5200, to: 700, gain: 0.7 * s, flutter: 90 }); k.tone(t, { length: 0.7, from: 70, to: 34, gain: 0.5 * s }); },
  stone: (k, t) => { k.tone(t, { length: 0.3, from: 110, to: 38, gain: 0.9 }); for (let i = 0; i < 7; i++) k.noise(t + i * 0.045, { length: 0.06, from: 700 + Math.random() * 900, gain: 0.34 - i * 0.03 }); },
  ward: (k, t) => [523, 784, 1046].forEach((f, i) => k.tone(t + i * 0.06, { length: 0.7, from: f, gain: 0.12, attack: 0.03 })),
  heal: (k, t) => [392, 494, 587, 784].forEach((f, i) => k.tone(t + i * 0.08, { length: 0.6, from: f, gain: 0.1, attack: 0.04, wave: 'triangle' })),
  /** An oak screw takes one more notch: the deeper, the more it carries. */
  creak: (k, t, s) => { k.tone(t, { length: 0.16 + 0.1 * s, from: 250 - 120 * s, to: 190 - 110 * s, gain: 0.1 + 0.1 * s, wave: 'sawtooth' }); k.noise(t, { length: 0.07, from: 1300 - 500 * s, to: 500, gain: 0.1 + 0.16 * s }); k.noise(t + 0.06, { length: 0.05, from: 2600, gain: 0.05 * s }); },
  /** The plates meet. */
  press: (k, t) => { k.tone(t, { length: 1.1, from: 92, to: 26, gain: 1 }); k.noise(t, { length: 0.16, from: 420, to: 120, gain: 0.7 }); k.tone(t + 0.1, { length: 1.5, from: 41, gain: 0.34, attack: 0.05 }); k.noise(t + 0.2, { length: 0.7, from: 240, to: 90, gain: 0.16, attack: 0.1 }); },
  /** One stroke of an old bell, and its long hum. */
  toll: (k, t) => { [[110, 3.6, 0.2], [220, 2.8, 0.16], [262, 2.2, 0.1], [330, 1.7, 0.07], [440, 1.3, 0.06], [603, 0.9, 0.04]].forEach(([f, long, gain]) => k.tone(t, { length: long!, from: f!, gain: gain!, attack: 0.004 })); k.noise(t, { length: 0.05, from: 2600, gain: 0.12 }); },
  turn: (k, t) => { k.tone(t, { length: 0.5, from: 587, gain: 0.09, wave: 'triangle' }); k.tone(t + 0.09, { length: 0.7, from: 880, gain: 0.09, wave: 'triangle' }); },
  page: (k, t) => { k.noise(t, { length: 0.9, from: 700, to: 3800, gain: 0.34, attack: 0.35, flutter: 19 }); k.noise(t + 0.86, { length: 0.14, from: 480, gain: 0.5, type: 'lowpass' }); },
  sap: (k, t) => { k.tone(t, { length: 0.55, from: 196, to: 523, gain: 0.07, attack: 0.1, wave: 'triangle' }); k.noise(t, { length: 0.5, from: 500, to: 2400, gain: 0.09, attack: 0.2, flutter: 27 }); },
  bloom: (k, t) => [392, 494, 587, 784, 988].forEach((f, i) => { k.tone(t + i * 0.055, { length: 1.1, from: f, gain: 0.1, attack: 0.008, wave: 'triangle' }); k.tone(t + i * 0.055, { length: 0.4, from: f * 2.01, gain: 0.03 }); }),
  crown: (k, t) => { k.tone(t, { length: 1.8, from: 98, gain: 0.28, attack: 0.02 }); [392, 494, 587, 784, 988, 1175, 1568].forEach((f, i) => { k.tone(t + i * 0.075, { length: 2, from: f, gain: 0.11, attack: 0.008, wave: 'triangle' }); k.tone(t + i * 0.075, { length: 1.1, from: f / 2, gain: 0.07 }); }); },
  wake: (k, t) => [1175, 1568].forEach((f, i) => k.tone(t + i * 0.09, { length: 0.5, from: f, gain: 0.045, attack: 0.01 })),
  thread: (k, t) => { k.noise(t, { length: 0.14, from: 3200, to: 5400, gain: 0.08, attack: 0.05 }); [587, 740, 880].forEach((f, i) => k.tone(t + i * 0.07, { length: 0.45, from: f, gain: 0.06, attack: 0.006, wave: 'triangle' })); },
  fall: (k, t) => { [784, 587, 494, 392, 294].forEach((f, i) => k.tone(t + i * 0.12, { length: 0.7, from: f, gain: 0.06, attack: 0.02, wave: 'triangle' })); for (let i = 0; i < 7; i++) k.noise(t + i * 0.13, { length: 0.3, from: 3600 - i * 260, to: 1700, gain: 0.08, attack: 0.1, flutter: 23 + i * 3 }); },
  won: (k, t) => [392, 494, 587, 784, 988].forEach((f, i) => { k.tone(t + i * 0.13, { length: 1.5, from: f, gain: 0.15, attack: 0.02, wave: 'triangle' }); k.tone(t + i * 0.13, { length: 1.2, from: f / 2, gain: 0.1 }); }),
  lost: (k, t) => [294, 262, 233, 175].forEach((f, i) => k.tone(t + i * 0.26, { length: 1.3, from: f, gain: 0.16, attack: 0.05, wave: 'triangle' })),
} satisfies Record<string, Voice>;
export type Cue = keyof typeof cues;
export const isCue = (name: string): name is Cue => name in cues;

/** Told when a player changes the volume on any screen, so that the whole book follows. */
const loudness = new Set<(volume: number) => void>();
export const onVolume = (heard: (volume: number) => void): (() => void) => { loudness.add(heard); return () => loudness.delete(heard); };

export class Synth {
  #context: AudioContext | null = null;
  #out: GainNode | null = null;
  #hush: AudioBuffer | null = null;
  #volume: number;

  constructor(volume: number) { this.#volume = volume; }

  /** Browsers allow sound only after a gesture, so a screen calls this from its first one. */
  wake(): void {
    if (this.#context || typeof AudioContext === 'undefined') return;
    const c = (this.#context = new AudioContext());
    this.#out = c.createGain();
    this.#out.gain.value = this.#volume * sound.master;
    const squash = c.createDynamicsCompressor();
    const room = c.createConvolver();
    const wet = c.createGain();
    wet.gain.value = 0.16;
    room.buffer = this.#room(c);
    this.#out.connect(squash);
    this.#out.connect(room).connect(wet).connect(squash);
    squash.connect(c.destination);
    this.#hush = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.#hush.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.#ambience(c);
  }

  /** A way in for longer sound such as music; it follows the same volume. */
  get context(): AudioContext | null { return this.#context; }
  line(): GainNode | null { const line = this.#context?.createGain() ?? null; line?.connect(this.#out!); return line; }

  set volume(value: number) {
    this.#volume = value;
    for (const heard of loudness) heard(value);
    if (this.#out && this.#context) this.#out.gain.setTargetAtTime(value * sound.master, this.#context.currentTime, 0.05);
  }
  get volume(): number { return this.#volume; }

  play(cue: Cue, strength = 1): void {
    if (this.#context && this.#volume > 0) (cues[cue] as Voice)(this, this.#context.currentTime + 0.005, strength * sound.effects);
  }

  sleep(): void { void this.#context?.close(); this.#context = this.#out = this.#hush = null; }

  noise(at: number, n: Noise): void {
    const c = this.#context!;
    const source = c.createBufferSource();
    source.buffer = this.#hush;
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = n.type ?? 'bandpass';
    filter.Q.value = n.q ?? 0.7;
    filter.frequency.setValueAtTime(n.from, at);
    if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, at + n.length);
    let tail: AudioNode = source.connect(filter);
    if (n.flutter) {
      // Paper does not hiss evenly: it catches and slips.
      const gate = c.createGain();
      gate.gain.value = 0.5;
      const wobble = c.createOscillator();
      wobble.type = 'sawtooth';
      wobble.frequency.setValueAtTime(n.flutter, at);
      wobble.frequency.linearRampToValueAtTime(n.flutter * 1.7, at + n.length);
      const amount = c.createGain();
      amount.gain.value = 0.5;
      wobble.connect(amount).connect(gate.gain);
      wobble.start(at); wobble.stop(at + n.length);
      tail = tail.connect(gate);
    }
    tail.connect(this.#shape(at, n.length, n.gain, n.attack)).connect(this.#out!);
    source.start(at, Math.random()); source.stop(at + n.length + 0.05);
  }

  tone(at: number, n: Tone): void {
    const voice = this.#context!.createOscillator();
    voice.type = n.wave ?? 'sine';
    voice.frequency.setValueAtTime(n.from, at);
    if (n.to) voice.frequency.exponentialRampToValueAtTime(n.to, at + n.length);
    voice.connect(this.#shape(at, n.length, n.gain, n.attack)).connect(this.#out!);
    voice.start(at); voice.stop(at + n.length + 0.05);
  }

  #shape(at: number, length: number, gain: number, attack = 0.004): GainNode {
    const g = this.#context!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(length, attack + 0.01));
    return g;
  }

  #room(c: AudioContext): AudioBuffer {
    const buffer = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
    }
    return buffer;
  }

  /** A candle in a quiet room. */
  #ambience(c: AudioContext): void {
    const air = c.createBufferSource();
    air.buffer = this.#hush; air.loop = true;
    const low = c.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 260;
    const level = c.createGain();
    level.gain.value = 0.05 * sound.ambience;
    air.connect(low).connect(level).connect(this.#out!);
    air.start();
  }
}
