import { takenSeal } from '#art';
import { chance, h, svg, type Synth } from '#kit';

const wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms));
const over = (a: Animation) => a.finished.catch(() => undefined);

/** Takes a notice from the board: torn at the nail, sealed, folded, pocketed. */
export async function takeDown(room: HTMLElement, notice: HTMLElement, seal: readonly [string, string], sound: Synth, calm: boolean): Promise<void> {
  const box = room.getBoundingClientRect(), b = notice.getBoundingClientRect(), wide = notice.offsetWidth, high = notice.offsetHeight;
  const copy = () => { const c = notice.cloneNode(true) as HTMLElement; c.querySelector('.pin')?.remove(); c.className = `${notice.className} held`; c.setAttribute('aria-hidden', 'true'); return c; };
  // The same ragged line cuts both pieces.
  const next = chance(wide), line = Array.from({ length: 23 }, (_, i) => [(i / 22) * 104 - 2, 15 + Math.sin(i * 0.9) * 3 + next() * 9] as const);
  const edge = (from: typeof line) => from.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}px`).join(',');
  const half = (part: string) => h('div', { class: `half ${part}` }, copy());
  const top = half('upper'), low = half('lower'), back = h('i', { class: 'back' });
  low.append(back);
  const wax = h('div', { class: 'wax' }, svg(takenSeal(seal[0], seal[1]))), sheet = h('div', { class: 'loose', style: `left:${(b.left + b.width / 2 - box.left - wide / 2).toFixed(1)}px;top:${(b.top + b.height / 2 - box.top - high / 2).toFixed(1)}px;width:${wide}px;height:${high}px` }, top, low, wax);
  (top.firstElementChild as HTMLElement).style.clipPath = `polygon(${edge(line)}, 110% 110%, -10% 110%)`;
  room.append(sheet);
  notice.style.clipPath = `polygon(-10% -20%, 110% -20%, ${edge([...line].reverse())})`;
  delete room.dataset.look; room.classList.add('taking'); notice.classList.add('taken');
  const middle = box.width / 2 - (b.left + b.width / 2 - box.left), rise = box.height / 2 - (b.top + b.height / 2 - box.top);
  if (calm) { wax.style.opacity = '1'; sound.play('hit', 0.5); await wait(420); return; }

  sound.play('tear');
  await over(sheet.animate([{ transform: 'none' }, { transform: 'translate(-5px, 9px) rotate(-2.2deg)', offset: 0.35 }, { transform: 'translate(7px, 26px) rotate(3.4deg)' }], { duration: 290, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' }));
  await over(sheet.animate([{ transform: 'translate(7px, 26px) rotate(3.4deg)' }, { transform: `translate(${middle}px, ${rise}px) rotate(-1.5deg) scale(1.06)` }], { duration: 330, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'forwards' }));
  // The seal comes down and the board feels it.
  void wait(95).then(() => { sound.play('hit', 0.9); room.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(9px) scale(1.006)' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], { duration: 260 }); });
  await over(wax.animate([{ opacity: 0, transform: 'scale(3.4) rotate(-40deg)' }, { opacity: 1, transform: 'scale(.9) rotate(-12deg)', offset: 0.5 }, { opacity: 1, transform: 'scale(1.06) rotate(-12deg)', offset: 0.7 }, { opacity: 1, transform: 'scale(1) rotate(-12deg)' }], { duration: 240, fill: 'forwards' }));
  await wait(170);
  sound.play('rustle');
  back.style.opacity = '1';
  await over(low.animate([{ transform: 'perspective(1400px) rotateX(0)' }, { transform: 'perspective(1400px) rotateX(179deg)' }], { duration: 330, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }));
  await over(sheet.animate([{ transform: `translate(${middle}px, ${rise}px) rotate(-1.5deg) scale(1.06)` }, { transform: `translate(${middle}px, ${rise + 20}px) rotate(3deg) scale(.96)`, offset: 0.3 }, { transform: `translate(${middle + box.width * 0.1}px, ${rise + box.height * 1.05}px) rotate(24deg) scale(.7)` }], { duration: 340, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }));
}

/** The rules refused: the notice is back on its nail. */
export function putBack(room: HTMLElement): void {
  room.querySelector('.loose')?.remove(); room.classList.remove('taking');
  room.querySelectorAll<HTMLElement>('.taken').forEach(n => { n.style.clipPath = ''; n.classList.remove('taken'); });
}
