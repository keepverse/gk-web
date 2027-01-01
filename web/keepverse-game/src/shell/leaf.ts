import { chance, ease, grainUrl, h, motion } from '#kit';

/** Turns the page: the old screen is peeled from right to left and the new one lies under it.
 *  It works on any two elements, whatever draws them, because only their visible part changes. */
export function turnPage(holder: HTMLElement, old: HTMLElement, calm: boolean, signal: AbortSignal): Promise<void> {
  const ms = calm ? 160 : motion.pageTurn;
  if (calm) { old.style.transition = `opacity ${ms}ms`; old.style.opacity = '0'; return new Promise(done => setTimeout(done, ms)); }
  const canvas = h('canvas', { style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3' });
  const wide = holder.clientWidth, high = holder.clientHeight, ratio = Math.min(devicePixelRatio, 1.5);
  canvas.width = wide * ratio; canvas.height = high * ratio;
  holder.append(canvas);
  const c = canvas.getContext('2d')!, grain = new Image(), next = chance(4);
  grain.src = grainUrl();
  const marks = Array.from({ length: 26 }, (_, i) => ({ y: 0.1 + i * 0.031, wide: 0.5 + next() * 0.4 }));
  return new Promise(done => {
    let last = 0, spent = 0;
    const draw = (now: number) => {
      // A frame that came late slows the page down; it never skips.
      spent += last ? Math.min(45, now - last) : 0;
      last = now;
      const t = Math.min(1, spent / ms), k = ease.inOut(t);
      if (signal.aborted) { canvas.remove(); done(); return; }
      // The fold runs a little slanted, so the corner comes first. `x` is where it crosses the top and the bottom.
      const roll = wide * 0.11, slant = high * 0.2 * Math.sin(Math.PI * k), middle = wide + roll - k * (wide + roll * 2 + high * 0.1);
      const top = middle + slant, bottom = middle - slant, flap = Math.min(wide * 0.62, (wide + roll - middle) * 0.72);
      old.style.clipPath = `polygon(0 0, ${top}px 0, ${bottom}px 100%, 0 100%)`;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, wide, high);
      const angle = Math.atan2(top - bottom, high);
      c.translate((top + bottom) / 2, high / 2); c.rotate(angle);
      const tall = high * 1.3;
      const band = (x1: number, x2: number, stops: [number, string][]) => { const g = c.createLinearGradient(x1, 0, x2, 0); for (const [at, ink] of stops) g.addColorStop(at, ink); c.fillStyle = g; c.fillRect(Math.min(x1, x2), -tall / 2, Math.abs(x2 - x1), tall); };
      band(0, roll * 1.5, [[0, 'rgba(10,5,18,.62)'], [1, 'rgba(10,5,18,0)']]);                       // shadow on the new page
      band(-flap - roll * 0.9, -flap, [[0, 'rgba(10,5,18,0)'], [1, 'rgba(10,5,18,.5)']]);            // shadow of the flap on the old one
      band(-flap, roll * 0.16, [[0, '#f8ecd0'], [0.45, '#efdfb8'], [0.72, '#fff6de'], [0.86, '#e2cb98'], [1, '#8d7145']]); // back of the leaf, rolled at the fold
      c.save();
      c.beginPath(); c.rect(-flap, -tall / 2, flap, tall); c.clip();
      c.globalAlpha = 0.16; c.fillStyle = '#4a3350';
      for (const m of marks) c.fillRect(-flap + wide * 0.05, (m.y - 0.5) * high, flap * m.wide, 5);      // ink showing through
      c.globalAlpha = 1;
      if (grain.complete) { c.fillStyle = c.createPattern(grain, 'repeat')!; c.fillRect(-flap, -tall / 2, flap, tall); }
      c.restore();
      if (t < 1) requestAnimationFrame(draw); else { canvas.remove(); done(); }
    };
    requestAnimationFrame(draw);
  });
}
