import type { Synth } from './audio.ts';
import { chance } from './motion.ts';

/** A short, quiet bed of music per place. It is written here as rules for a few plucked strings, not recorded:
 *  a phrase, then a rest at least as long, never twice quite the same. */
export type Bed = 'title' | 'camp' | 'battle';

interface Note { beat: number; key: number; long: number; gain: number; voice: 'string' | 'breath' | 'drum' | 'bell' }
interface Score { /** Seconds. */ beat: number; /** Beats in one bar. */ bar: number; /** The notes of a bar; an empty one is a rest. */ write: (bar: number, dice: () => number) => Note[] }

const phrase = (keys: readonly (number | null)[], step: number, long: number, gain: number, dice: () => number, drop = 0): Note[] =>
  keys.flatMap((key, i) => key === null || dice() < drop ? [] : [{ beat: i * step, key, long, gain: gain * (0.75 + dice() * 0.4), voice: 'string' as const }]);

const scores: Record<Bed, Score> = {
  // An old book opens: a slow line in D, answered lower.
  title: {
    beat: 0.84, bar: 8,
    write: (bar, dice) => {
      const turn = bar % 6;
      if (turn > 3) return turn === 4 ? [{ beat: 1, key: 74, long: 5, gain: 0.018, voice: 'bell' }] : [];
      const lines = [[62, null, 69, 67, 65, null, 64, 62], [57, null, 60, 62, null, 65, 64, null], [62, null, 69, 72, 71, null, 69, 67], [65, 64, null, 60, 62, null, null, null]] as const;
      return [{ beat: 0, key: turn % 2 ? 45 : 50, long: 7.5, gain: 0.05, voice: 'breath' }, ...phrase(lines[turn]!, 1, 3.4, 0.06, dice, 0.06)];
    },
  },
  // A lute by the fire, in G. It also goes along over the land, for hours: so it is soft, and rests longer than it plays.
  camp: {
    beat: 0.36, bar: 12,
    write: (bar, dice) => {
      const turn = bar % 12;
      if (turn > 4) return [];
      const chords = [[43, 55, 59, 62, 67], [48, 55, 60, 64, 67], [40, 55, 59, 64, 67], [45, 57, 60, 64, 69], [43, 55, 59, 62, 71]] as const, [low, a, b, c, top] = chords[turn]!;
      const over = [[74, null, 71, null], [null, 72, 71, 67], [71, null, null, 69], [72, null, 69, null], [67, null, null, null]][turn]!;
      return [...phrase([low, a, b, c, b, a, low + 12, b, c, top, c, b], 1, 1.5, 0.028, dice, 0.24), ...over.flatMap((key, i) => key === null ? [] : [{ beat: i * 3, key, long: 2.6, gain: 0.036, voice: 'string' as const }])];
    },
  },
  // Under a fight, mostly space: a hand on a drum and low strings.
  battle: {
    beat: 0.46, bar: 8,
    write: (bar, dice) => {
      const turn = bar % 10;
      if (turn > 6) return turn === 8 ? [{ beat: 0, key: 38, long: 7, gain: 0.04, voice: 'breath' }] : [];
      const drum: Note[] = [0, 3, 4, ...(turn % 2 ? [6.5] : [])].map((beat, i) => ({ beat, key: 38, long: 0.5, gain: i ? 0.07 : 0.11, voice: 'drum' }));
      const low = turn < 1 ? [] : phrase(turn % 4 === 3 ? [38, null, 45, 46, null, 45, 41, 40] : [38, null, 38, 45, null, 41, null, 40], 1, 1.1, 0.055, dice, 0.1);
      return [...drum, ...low, ...(turn === 3 || turn === 6 ? [{ beat: 2, key: turn === 3 ? 62 : 65, long: 5, gain: 0.022, voice: 'breath' as const }] : [])];
    },
  },
};

/** Plays one bed at a time through a synth and fades between them. It sleeps while the page is hidden. */
export class Music {
  readonly #synth: Synth;
  readonly #dice = chance(61);
  #level: number;
  #bed: Bed | null = null;
  #line: GainNode | null = null;
  #bar = 0;
  #next = 0;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(synth: Synth, level: number) { this.#synth = synth; this.#level = level; }

  get on(): boolean { return this.#level > 0; }
  /** 0 switches it off. */
  set level(value: number) { this.#level = value; if (value > 0) this.#begin(); else this.#end(0.5); }

  play(bed: Bed | null): void { if (bed === this.#bed) return; this.#end(1.6); this.#bed = bed; this.#begin(); }
  /** Call after the synth woke: browsers allow sound only after a gesture. */
  wake(): void { this.#begin(); }
  stop(): void { this.#end(0.2); this.#bed = null; }

  #begin(): void {
    const c = this.#synth.context;
    if (!c || !this.#bed || this.#level <= 0 || this.#timer !== null) return;
    this.#line = this.#synth.line()!;
    this.#line.gain.setValueAtTime(0.0001, c.currentTime);
    this.#line.gain.exponentialRampToValueAtTime(this.#level, c.currentTime + 3.5);
    this.#bar = 0; this.#next = c.currentTime + 0.9;
    this.#timer = setInterval(() => this.#ahead(), 350);
  }

  #end(seconds: number): void {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
    const line = this.#line, c = this.#synth.context;
    this.#line = null;
    if (!line || !c) return;
    line.gain.cancelScheduledValues(c.currentTime);
    line.gain.setTargetAtTime(0, c.currentTime, seconds / 4);
    setTimeout(() => line.disconnect(), seconds * 1000 + 200);
  }

  #ahead(): void {
    const c = this.#synth.context, line = this.#line;
    if (!c || !line || !this.#bed || globalThis.document?.hidden) return;
    const score = scores[this.#bed];
    // After a hidden page or a slow moment the music goes on from now; it never hurries to catch up.
    if (this.#next < c.currentTime) this.#next = c.currentTime + 0.1;
    if (this.#next > c.currentTime + 1) return;
    for (const n of score.write(this.#bar, this.#dice)) sing(c, line, this.#next + n.beat * score.beat + this.#dice() * 0.018, n, n.long * score.beat);
    this.#bar++;
    this.#next += score.bar * score.beat;
  }
}

/** One note of one voice. */
function sing(c: BaseAudioContext, out: AudioNode, at: number, { key, gain, voice }: Note, long: number): void {
  const pitch = 440 * 2 ** ((key - 69) / 12), body = c.createGain(), tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.connect(body).connect(out);
  const add = (type: OscillatorType, ratio: number, level: number) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = pitch * ratio; g.gain.value = level;
    o.connect(g).connect(tone); o.start(at); o.stop(at + long + 0.1);
    return o;
  };
  const swell = (attack: number) => { body.gain.setValueAtTime(0.0001, at); body.gain.exponentialRampToValueAtTime(gain, at + attack); };
  if (voice === 'breath') {
    swell(long * 0.35); body.gain.setTargetAtTime(0.0001, at + long * 0.5, long * 0.14);
    tone.frequency.value = pitch * 3.2;
    add('sine', 1, 0.8); add('triangle', 1.498, 0.24); add('sine', 2.003, 0.2);
  } else if (voice === 'drum') {
    swell(0.004); body.gain.exponentialRampToValueAtTime(0.0001, at + long);
    tone.frequency.value = 420;
    const skin = add('sine', 1, 1);
    skin.frequency.setValueAtTime(pitch * 1.5, at); skin.frequency.exponentialRampToValueAtTime(pitch * 0.8, at + 0.14);
  } else {
    // A string is bright when plucked and dark at once.
    const bell = voice === 'bell';
    swell(0.006); body.gain.exponentialRampToValueAtTime(0.0001, at + long);
    tone.frequency.setValueAtTime(pitch * (bell ? 7 : 5.5), at); tone.frequency.exponentialRampToValueAtTime(pitch * 1.4, at + Math.min(0.7, long));
    add(bell ? 'sine' : 'triangle', 1, 0.8); add(bell ? 'sine' : 'sawtooth', bell ? 2.76 : 1.002, bell ? 0.2 : 0.13);
  }
}
