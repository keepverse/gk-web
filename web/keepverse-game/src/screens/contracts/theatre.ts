import { dressed, framed, itemImage, placeOf, portraitOf, ridge, vignette } from '#art';
import { chance, h } from '#kit';
import type { ContractView } from '#port';

const url = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
/** One cut-out in the little stage: where it stands (percent), how big (of the height, and at most of the width), and how near, which is how far it follows the pointer. */
const stand = (src: string, x: number, y: number, size: number, near: number, wait: number, name: string, most = 100) =>
  h('div', { class: `cut ${name}`, style: `left:${x.toFixed(1)}%;bottom:${y.toFixed(1)}%;height:min(${size.toFixed(1)}cqh, ${most}cqw);--near:${near};--wait:${wait}ms;z-index:${Math.round(near * 10)}` }, h('img', { src, alt: '', draggable: 'false' }));

/** Who waits there and on what ground: a small paper stage set into a notice. */
export function theatre(c: ContractView, seed: number, wait: number): HTMLElement {
  const d = chance(seed + 3), bold = c.offer === 'Bold', grounds = c.grounds.slice(0, 3);
  // The same hour and the same land as in the fight that follows.
  const { far, heaven } = placeOf(c.title, chance).mood;
  const box = h('div', { class: 'theatre', 'aria-hidden': 'true' }, h('div', { class: 'sky', style: `background:linear-gradient(${heaven[0]}, ${heaven[1]} 62%)` },
    h('img', { class: 'hills', alt: '', src: url(ridge(d, far[1], far[0], 240, bold ? 1 : 0)) }), h('i', { class: 'floor' })));
  const at = grounds.length > 2 ? [[23, 22, 0.1], [77, 25, 0.15], [50, 41, -0.2]] as const : [[27, 24, 0.1], [74, 28, 0.05]] as const;
  grounds.forEach((g, i) => { const [x, y, near] = at[i]!; box.append(stand(url(vignette(g, d)), x, y, i === 2 ? 30 : 40, near, wait + i * 60, 'land', 29)); });

  const elite = c.foes.find(f => f.elite), rest = c.foes.filter(f => f !== elite).flatMap(f => Array.from({ length: f.bodies }, () => f.kind));
  // The crowd stands in two rows; with a captain it leaves the middle open.
  const n = rest.length, size = Math.max(50, 80 - n * 3.6) * (elite ? 0.9 : 1);
  rest.forEach((kind, i) => {
    const k = n === 1 ? (elite ? 0.14 : 0.5) : i / (n - 1), back = i % 2 === 1 && n > 2;
    const x = elite ? (k < 0.5 ? 11 + k * 46 : 66 + (k - 0.5) * 46) : 15 + k * 70;
    box.append(stand(portraitOf(kind, 'enemy', [-70, -120, 640]), x, back ? 20 : 7, back ? size * 0.9 : size, back ? 0.55 : 0.95, wait + 160 + i * 55, 'foe', elite ? 46 : 58));
  });
  if (elite) box.append(stand(framed(dressed(elite.kind, { [c.promised.slot]: c.promised }, 'enemy'), [-70, -120, 640], 'gold'), 47, 3, 97, 1.5, wait + 420, 'foe elite', 82), h('div', { class: `worn ${c.promised.rarity}`, style: `--near:1.9;--wait:${wait + 900}ms` }, h('img', { src: itemImage(c.promised), alt: '' })));
  return box;
}
