import { figureOf, groundOf, homeOf, inksOf, ridge, rimmed, vignette } from '#art';
import { chance, h, rim, sheet, type Say } from '#kit';
import type { CreatureView, HerdView } from '#port';
import { pic, seedOf, url } from './creature.ts';

const words = { Safe: 'contracts.safe', Even: 'contracts.even', Bold: 'contracts.bold' } as const;
/** Up to how many stand in so many rows, and how wide one is then, in hundredths of the view. */
const ranks = [[2, 1, 56], [5, 2, 45], [12, 3, 33], [24, 4, 25], [42, 5, 20], [Infinity, 6, 16.5]] as const;

const small = new Map<string, string>();
/** One of them as a small cut-out. The rim is wide for its size, so that a crowd does not run together. */
export function little(kind: string, rimWidth: number): string {
  const key = `${kind} ${rimWidth}`;
  let src = small.get(key);
  if (!src) small.set(key, (src = url(rimmed(figureOf(kind).draw(inksOf('enemy')).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, 'viewBox="-40 -60 640 600" width="320" height="300"'), '#fdf5e3', rimWidth))));
  return src;
}

/** As many figures as there are bodies, rank behind rank. */
function crowd(kind: string, n: number, seed: number): HTMLElement[] {
  const d = chance(seed), [, rows, wide] = ranks.find(([most]) => n <= most)!, out: HTMLElement[] = [], src = little(kind, [9, 10, 13, 16, 19, 22][rows - 1]!);
  let left = n;
  for (let row = 0; row < rows; row++) {
    const here = Math.ceil(left / (rows - row)), size = wide * (1 - row * 0.05), room = 104 - size;
    left -= here;
    for (let i = 0; i < here; i++) {
      const k = here === 1 ? (row % 2 ? 0.72 : 0.3) : (i + (row % 2 ? 0.28 : 0)) / (here - 0.72), x = -2 + size / 2 + k * room + (d() - 0.5) * size * 0.14, y = (rows === 1 ? 7 : 2) + row * (rows === 2 ? 25 : 46 / rows) + (d() - 0.5) * 2;
      out.push(h('div', { class: 'one', style: `left:${x.toFixed(1)}%;bottom:${y.toFixed(1)}%;width:${size.toFixed(1)}%;z-index:${20 - row};--wait:${Math.round(row * 90 + i * (360 / here))}ms` }, pic('', src)));
    }
  }
  return out;
}

export interface Herd { root: HTMLElement; go: HTMLButtonElement; id: string }

/** One legion: how strong beside you, how many, how they stand, and the way to them. */
export function makeHerd(herd: HerdView, c: CreatureView, i: number, say: Say, go: () => void): Herd {
  const seed = seedOf(herd.id) + i, d = chance(seed), land = homeOf(c.kind), bodies = say(herd.bodies < herd.full ? 'compendium.countOf' : 'compendium.count', { n: herd.full }), name = `${say(words[herd.strength])}, ${say('compendium.legion', { name: c.name, n: herd.bodies, bodies, level: herd.level })}`;
  const button = sheet({ tag: 'button', seed: i + 2, corner: 8, className: 'act go' }, h('span', null, say('compendium.go')), h('kbd', null, `${i + 1}`)) as HTMLButtonElement;
  button.addEventListener('click', go); button.setAttribute('aria-describedby', `herd${i}`);
  const at = [[24, 40, 46], [78, 42, 44], [50, 48, 40]] as const;
  const root = h('article', { class: `herd ${herd.strength}`, style: `--i:${i}`, 'aria-label': name },
    h('i', { class: 'under', style: `clip-path:${rim(seed + 130, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(seed + 40, 'torn')}` }),
    h('div', { class: 'on' },
      h('div', { class: 'offer' }, h('b', null, say(words[herd.strength])), h('span', null, say('common.level', { n: herd.level }))),
      h('div', { class: 'field', 'aria-hidden': 'true', style: `--pale:${land.pale};--ink-of:${land.ink};--deep:${land.deep};--chip:${groundOf(herd.grounds[0] ?? '').chip}` },
        h('div', { class: 'view' }, h('i', { class: 'sky' }), pic('hills low', url(ridge(d, land.deep, land.ink, 190, i % 2))), h('i', { class: 'turf' }), ...herd.grounds.slice(0, 3).map((g, k) => { const [x, y, w] = at[k]!; return pic('patch', url(vignette(g, d)), `left:${x - w / 2}%;bottom:${y}%;width:${w}%`); })),
        ...crowd(c.kind, herd.bodies, seed),
        h('p', { class: 'many', style: `--many:${Math.min(1, herd.bodies / 40).toFixed(2)}` }, h('b', null, `${herd.bodies}`), h('small', null, bodies)),
        herd.met ? h('p', { class: 'met' }, say(herd.met === 1 ? 'compendium.met' : 'compendium.metMore', { n: herd.met })) : null),
      h('div', { class: 'tell', id: `herd${i}` }, herd.met ? h('p', { class: 'sr' }, say(herd.met === 1 ? 'compendium.met' : 'compendium.metMore', { n: herd.met })) : null,
        h('p', { class: 'begin' }, h('b', null, herd.opening.name), herd.opening.text),
        h('ul', { class: 'grounds' }, ...herd.grounds.map(g => h('li', { title: herd.words[g]?.text }, pic('', url(groundOf(g).tile(chance(seed)))), herd.words[g]?.name ?? '')))),
      button));
  return { root, go: button, id: herd.id };
}
