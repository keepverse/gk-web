import { chance, ease, grainUrl, h } from '#kit';

const ROWS = 22, SLICES = 72;
/** Light comes from the upper left, as everywhere in the book. */
const LIGHT = { x: -0.56, z: 0.83 };

/** A page as the book holds it: a frame that can slide, and in it the place for a screen. */
export function sheetOfBook(): { page: HTMLElement; screen: HTMLElement } {
  const screen = h('div', { style: 'position:absolute;inset:0' });
  return { page: h('div', { style: 'position:absolute;inset:0;overflow:hidden' }, screen), screen };
}

/** Turns the page: the old screen is peeled from right to left and the new one lies under it.
 *  It works on any two elements, whatever draws them, because only their visible part changes.
 *  The leaf itself is a sheet rolled over a slanted cone: every slice of it is lit by the way it leans. */
export function turnPage(holder: HTMLElement, old: HTMLElement, length: number, calm: boolean, signal: AbortSignal): Promise<void> {
  const ms = calm ? 160 : length;
  if (calm) { old.style.transition = `opacity ${ms}ms`; old.style.opacity = '0'; return new Promise(done => setTimeout(done, ms)); }
  const frame = old, inner = old.firstElementChild as HTMLElement;
  for (const e of [frame, inner]) { e.style.transformOrigin = '0 0'; e.style.willChange = 'transform'; }
  // A page on its way out holds still.
  old.inert = true;
  const canvas = h('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3' });
  const wide = holder.clientWidth, high = holder.clientHeight, ratio = Math.min(devicePixelRatio, 1.5);
  canvas.width = wide * ratio; canvas.height = high * ratio;
  holder.append(canvas);
  const c = canvas.getContext('2d')!, grain = new Image(), next = chance(4);
  grain.src = grainUrl();
  // Writing that shows through from the other side.
  const marks = Array.from({ length: 24 }, (_, i) => ({ v: 0.12 + i * 0.032, from: 0.1 + (i % 8 === 0 ? 0.08 : 0), to: 0.62 + next() * 0.26 }));

  const draw = (t: number) => {
    const k = ease.inOut(t), swell = Math.sin(Math.PI * k);
    const thick = wide * (0.035 + 0.05 * swell), lead = high * 0.26 * swell, middle = wide * 1.02 - k * (wide * 1.3 + lead);
    /** The fold in one row: where it is, how round it is, how much of the sheet has come over. */
    const row = (v: number) => {
      const fold = middle + lead * (1 - 2 * v) * 0.5 - high * 0.05 * swell * Math.sin(Math.PI * v), round = thick * (1.3 - 0.6 * v);
      return { fold, round, over: Math.max(0, wide * 1.02 - fold) };
    };
    /** A point of the sheet, `d` along it from where it leaves the page. The loose end sags and lifts again. */
    const at = (v: number, d: number) => {
      const { fold, round, over } = row(v), angle = d / round;
      if (angle < Math.PI) return { x: fold + Math.sin(angle) * round, z: round * (1 - Math.cos(angle)), lean: Math.PI - angle };
      const rest = d - Math.PI * round, all = Math.max(1, over - Math.PI * round), q = rest / all, slope = (0.42 * Math.sin(q * Math.PI * 1.35) - 0.5 * q * q) * swell;
      return { x: fold - rest * (0.9 - 0.12 * q * swell), z: round * 2 + slope * round, lean: -slope };
    };
    const place = (v: number, d: number) => { const p = at(v, d), near = 1 + (p.z / wide) * 0.5; return [wide / 2 + (p.x - wide / 2) * near, high / 2 + (v - 0.5) * high * 1.16 * near] as const; };
    const path = (from: (v: number) => number, to: (v: number) => number, v1 = 0, v2 = 1) => {
      c.beginPath();
      for (let i = 0; i <= ROWS; i++) { const v = v1 + ((v2 - v1) * i) / ROWS, [x, y] = place(v, from(v)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      for (let i = ROWS; i >= 0; i--) { const v = v1 + ((v2 - v1) * i) / ROWS, [x, y] = place(v, to(v)); c.lineTo(x, y); }
      c.closePath();
    };
    const length = (v: number) => row(v).over, crest = (v: number) => Math.min(row(v).round * Math.PI * 0.5, length(v));

    // The old screen ends under the roll. It is not cut to a new shape in every frame, which would have it painted
    // again: a frame with a slanted edge slides over it, while the screen itself keeps still inside.
    const slide = Math.min(0, middle + lead * 0.5 + thick * 0.3 - wide), slant = Math.atan2(-lead, high);
    frame.style.transform = `translateX(${slide.toFixed(1)}px) skewX(${slant.toFixed(5)}rad)`;
    inner.style.transform = `skewX(${(-slant).toFixed(5)}rad) translateX(${(-slide).toFixed(1)}px)`;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, wide, high);

    // Shadows: under the roll on the new page, and below the loose end on the old one.
    const shade = (x: (v: number) => number, far: number, strong: number) => {
      const steps = 26;
      for (let s = 0; s < steps; s++) {
        const q = s / steps;
        c.beginPath();
        for (let i = 0; i <= ROWS; i++) c.lineTo(x(i / ROWS), (i / ROWS) * high);
        for (let i = ROWS; i >= 0; i--) c.lineTo(x(i / ROWS) + far * (1 - q), (i / ROWS) * high);
        c.closePath(); c.fillStyle = `rgba(12,7,24,${(strong / steps) * 1.5})`; c.fill();
      }
    };
    shade(v => row(v).fold, thick * 3.1, 0.62);
    if (length(0.5) > Math.PI * thick) shade(v => place(v, length(v))[0] + 2, -thick * 2.2, 0.5);

    // The sheet, slice by slice from the crest of the roll to its loose end.
    for (let s = 0; s < SLICES; s++) {
      const q1 = s / SLICES, q2 = (s + 1) / SLICES, along = (q: number) => (v: number) => crest(v) + (length(v) - crest(v)) * q ** 1.35;
      const middleOf = along((q1 + q2) / 2)(0.5), { lean } = at(0.5, middleOf), lit = Math.max(0, Math.sin(lean) * LIGHT.x + Math.cos(lean) * LIGHT.z), shine = Math.max(0, lit - 0.86) * 7;
      const mix = (dark: number, light: number, warm: number) => Math.min(255, dark + (light - dark) * Math.min(1, lit * 1.12) + warm * shine * 20).toFixed(1);
      // Each slice reaches under the next one, so no seam shows.
      path(along(q1), along(Math.min(1, q2 + 1 / SLICES)));
      c.fillStyle = `rgb(${mix(96, 246, 1)},${mix(68, 230, 0.95)},${mix(70, 196, 0.85)})`;
      c.fill();
    }
    c.save();
    path(crest, length); c.clip();
    c.fillStyle = 'rgba(74,51,80,.15)';
    for (const m of marks) { const part = (q: number) => (v: number) => Math.PI * row(v).round + Math.max(0, length(v) - Math.PI * row(v).round) * q; if (length(m.v) > Math.PI * row(m.v).round * 1.1) { path(part(1 - m.to), part(1 - m.from), m.v, m.v + 0.0085); c.fill(); } }
    if (grain.complete && grain.width) { c.fillStyle = c.createPattern(grain, 'repeat')!; c.fillRect(0, 0, wide, high); }
    const fall = c.createLinearGradient(0, 0, wide * 0.2, high);
    fall.addColorStop(0, 'rgba(255,236,190,.20)'); fall.addColorStop(0.45, 'rgba(255,236,190,0)'); fall.addColorStop(1, 'rgba(40,18,50,.26)');
    c.fillStyle = fall; c.fillRect(0, 0, wide, high);
    c.restore();

    // The cut edge: gilt, with the thickness of the paper under it.
    const edge = (ink: string, width: number, off: number) => { c.beginPath(); for (let i = 0; i <= ROWS; i++) { const [x, y] = place(i / ROWS, length(i / ROWS)); c.lineTo(x + off, y); } c.strokeStyle = ink; c.lineWidth = width; c.stroke(); };
    if (length(0.5) > crest(0.5) * 1.05) { edge('rgba(60,34,22,.55)', 3, -1); edge('#d9a63c', 2.2, 1); edge('#fff3c9', 1, 2.4); }
  };

  return new Promise(done => {
    let last = 0, spent = 0;
    const frame = (now: number) => {
      // A frame that came late slows the page down; it never skips.
      spent += last ? Math.min(45, now - last) : 0;
      last = now;
      const t = Math.min(1, spent / ms);
      if (signal.aborted) { canvas.remove(); done(); return; }
      draw(t);
      if (t < 1) requestAnimationFrame(frame); else { canvas.remove(); done(); }
    };
    requestAnimationFrame(frame);
  });
}
