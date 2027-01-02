import { balance } from '#art';
import { chance, h, Spring } from '#kit';
import type { LineView } from '#port';

const url = (picture: string) => `data:image/svg+xml,${encodeURIComponent(picture)}`;
const pic = (name: string, picture: string) => h('img', { class: name, src: url(picture), alt: '', draggable: 'false' });
/** How many pieces of one line are seen in a pan, and how many a row of them holds from the bottom up. */
const MOST = 7, rows = [5, 4, 3, 2, 1];

interface Pan { root: HTMLElement; heap: HTMLElement; tag: HTMLElement; swing: Spring; list: string }
/** A balance that tips to the heavier side. Lengths are in the page's own unit, `--u`. */
export class Scale {
  readonly root: HTMLElement;
  readonly #beam = pic('beam', balance.beam());
  readonly #pans: Record<'give' | 'take', Pan>;
  readonly #tilt = new Spring(0, 42, 4.6);
  readonly #calm: boolean;
  readonly #image: (id: string) => string;

  /** `press` is what a press on a thing in a pan means. */
  constructor(calm: boolean, image: (id: string) => string, press: (side: 'give' | 'take', id: string) => void) {
    this.#calm = calm; this.#image = image;
    const pan = (side: 'give' | 'take'): Pan => {
      const heap = h('div', { class: 'heap', onclick: (e: Event) => { const id = (e.target as Element).closest('[data-id]')?.getAttribute('data-id'); if (id) press(side, id); } }), tag = h('p', { class: 'sum' });
      return { root: h('div', { class: `pan ${side}`, 'data-pan': side }, pic('chains', balance.chains()), heap, pic('dish', balance.dish()), tag), heap, tag, swing: new Spring(0, 60, 3.4), list: '' };
    };
    this.#pans = { give: pan('give'), take: pan('take') };
    this.root = h('div', { class: 'scale' }, pic('post', balance.post()), this.#pans.give.root, this.#pans.take.root, this.#beam);
  }

  /** What lies in both pans and how they stand: `gives` and `asks` are what they weigh. Tells whether anything new came down. */
  lay(give: readonly LineView[], take: readonly LineView[], gives: number, asks: number): boolean {
    const most = Math.max(gives, asks, 1);
    this.#tilt.target = Math.max(-1, Math.min(1, ((asks - gives) / most) * 1.6));
    const a = this.#fill('give', give), b = this.#fill('take', take);
    return a || b;
  }
  sums(give: string, take: string, level: boolean): void { this.#pans.give.tag.textContent = give; this.#pans.take.tag.textContent = take; this.root.classList.toggle('even', level); }

  #fill(side: 'give' | 'take', lines: readonly LineView[]): boolean {
    const pan = this.#pans[side], list = lines.map(l => `${l.id} ${l.n}`).join(), had = new Map([...pan.heap.children].map(c => [c.getAttribute('data-key')!, c as HTMLElement]));
    if (list === pan.list) return false;
    pan.list = list;
    const all = lines.reduce((n, l) => n + l.n, 0), d = chance(5), room = Math.min(15, all), pieces = lines.flatMap(l => Array.from({ length: Math.max(1, Math.min(MOST, l.n, Math.round((l.n / all) * room))) }, (_, i) => ({ id: l.id, key: `${l.id} ${i}` }))).slice(0, 15);
    let row = 0, at = 0, more = false;
    const next = pieces.map(({ id, key }, i) => {
      while (at >= rows[row]!) { at = 0; row++; }
      const here = Math.min(rows[row]!, pieces.length - i + at), x = (at - (here - 1) / 2) * 44 + (d() - 0.5) * 9, y = row * 33 + (d() - 0.5) * 7;
      at++;
      const old = had.get(key), node = old ?? h('img', { src: this.#image(id), alt: '', draggable: 'false', 'data-id': id, 'data-key': key, style: `--turn:${Math.round((d() - 0.5) * 40)}deg;--wait:${(i % 6) * 45}ms` });
      if (!old) more = true;
      node.style.setProperty('--x', x.toFixed(1)); node.style.setProperty('--y', y.toFixed(1)); node.style.zIndex = String(20 - row);
      return node;
    });
    pan.heap.replaceChildren(...next);
    if (more) { pan.swing.speed += (side === 'give' ? 1 : -1) * 2.4; this.#tilt.speed += side === 'give' ? -1.1 : 1.1; }
    return more;
  }

  /** A hand was shaken over it: both pans swing. */
  swing(): void { this.#pans.give.swing.speed += 7; this.#pans.take.swing.speed -= 7; }

  /** The pictures in a pan, for when they change sides. */
  pieces(side: 'give' | 'take'): HTMLElement[] { return [...this.#pans[side].heap.children] as HTMLElement[]; }

  update(dt: number): void {
    const k = this.#calm ? (this.#tilt.value = this.#tilt.target) : this.#tilt.step(dt), turn = k * 11, angle = (turn * Math.PI) / 180;
    this.#beam.style.transform = `rotate(${turn.toFixed(2)}deg)`;
    for (const [side, way] of [['give', -1], ['take', 1]] as const) {
      const { root, swing } = this.#pans[side], lean = this.#calm ? 0 : swing.step(dt) * 5;
      root.style.transform = `translate(calc(var(--u) * ${(way * 300 * Math.cos(angle)).toFixed(1)}), calc(var(--u) * ${(way * 300 * Math.sin(angle)).toFixed(1)})) rotate(${lean.toFixed(2)}deg)`;
    }
  }
}
