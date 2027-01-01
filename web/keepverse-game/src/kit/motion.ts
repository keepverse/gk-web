/** Time and movement. One clock drives a whole scene, so a hit can stop everything at once. */

export type Ease = (t: number) => number;
export const ease = {
  linear: (t => t) as Ease,
  in: (t => t * t * t) as Ease,
  out: (t => 1 - (1 - t) ** 3) as Ease,
  inOut: (t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)) as Ease,
  /** Paper that unfolds past its rest and settles. */
  spring: (t => 1 - Math.cos(t * Math.PI * 3.2) * Math.exp(-t * 5.2) * (1 - t)) as Ease,
  back: (t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2) as Ease,
  /** Up and back to zero. */
  arc: (t => Math.sin(Math.PI * t)) as Ease,
};

interface Running { at: number; ms: number; ease: Ease; run: (k: number) => void; done: () => void }

export class Clock {
  now = 0;
  /** 1 is normal speed. */
  rate = 1;
  /** Extra speed for a part that would take too long. Words that must be read use `lasting` to keep their time. */
  hurry = 1;
  #stop = 0;
  #running = new Set<Running>();
  #always = new Set<(dt: number, now: number) => void>();
  readonly calm: boolean;

  constructor(calm = false) { this.calm = calm; }

  /** Something is on its way to an end. What only repeats does not count. */
  get busy(): boolean { return this.#running.size > 0; }

  /** Runs `run` from 0 to 1 over `ms`; resolves at the end. */
  tween(ms: number, run: (k: number) => void, curve: Ease = ease.inOut): Promise<void> {
    const length = this.calm ? Math.min(ms, 120) : ms;
    run(curve(0));
    return new Promise(done => this.#running.add({ at: this.now, ms: Math.max(1, length), ease: curve, run, done }));
  }

  wait(ms: number): Promise<void> { return this.tween(ms, () => {}, ease.linear); }

  /** A length that is not shortened by `hurry`. */
  lasting(ms: number): number { return ms * this.hurry; }

  /** Called on every frame until the returned function is called. */
  every(step: (dt: number, now: number) => void): () => void {
    this.#always.add(step);
    return () => this.#always.delete(step);
  }

  /** Freezes the scene for a moment: the weight of a hit. */
  hitStop(ms: number): void { if (!this.calm) this.#stop = Math.max(this.#stop, ms); }

  tick(elapsed: number): void {
    let ms = Math.min(elapsed, 50);
    if (this.#stop > 0) {
      const held = Math.min(ms, this.#stop);
      this.#stop -= held;
      ms -= held;
      if (ms <= 0) return;
    }
    ms *= this.rate * this.hurry;
    this.now += ms;
    for (const t of [...this.#running]) {
      const k = Math.min(1, (this.now - t.at) / t.ms);
      t.run(t.ease(k));
      if (k >= 1) { this.#running.delete(t); t.done(); }
    }
    for (const step of this.#always) step(ms / 1000, this.now / 1000);
  }
}

/** A value that follows its target with weight. */
export class Spring {
  value: number; target: number; speed = 0;
  readonly #stiff: number; readonly #damp: number;
  constructor(value: number, stiffness = 120, damping = 16) {
    this.value = this.target = value; this.#stiff = stiffness; this.#damp = damping;
  }
  step(dt: number): number {
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.speed += ((this.target - this.value) * this.#stiff - this.speed * this.#damp) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
}

/** Small repeatable randomness for looks only, never for rules. */
export function chance(seed: number): () => number {
  let a = (seed * 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
