import { figureOf, groundOf, homeOf, inksOf, ridge, rimmed } from '#art';
import { chance, h, rim, sheet, type Say } from '#kit';
import type { CreatureView, WhereView } from '#port';
import { pic, seedOf, url } from './creature.ts';

/** Up to how many stand in so many rows, and how wide one is then, in hundredths of the view. */
const ranks = [[2, 1, 56], [5, 2, 45], [12, 3, 33], [24, 4, 25], [42, 5, 20], [Infinity, 6, 16.5]] as const;

const small = new Map<string, string>();
/** One of them as a small cut-out. The rim is wide for its size, so that a crowd does not run together. */
function little(kind: string, rimWidth: number): string {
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

/** One legion: where it is as far as anybody knows, how many, and the way out to the land. */
export function makeHerd(herd: WhereView, c: CreatureView, i: number, say: Say, go: () => void): Herd {
  const seed = seedOf(herd.id) + i, d = chance(seed), land = homeOf(c.kind), seen = say(herd.hearsay ? 'compendium.told' : herd.ago === 0 ? 'compendium.today' : herd.ago === 1 ? 'compendium.yesterday' : 'compendium.ago', { n: herd.ago });
  const button = sheet({ tag: 'button', seed: i + 2, corner: 8, className: 'act go' }, h('span', null, say('compendium.go')), h('kbd', null, `${i + 1}`)) as HTMLButtonElement;
  button.addEventListener('click', go); button.setAttribute('aria-describedby', `herd${i}`);
  const root = h('article', { class: `herd${herd.hearsay ? ' hearsay' : ''}`, style: `--i:${i}`, 'aria-label': `${herd.place}, ${say('compendium.legion', { name: c.name, n: herd.bodies, bodies: say('compendium.count'), level: herd.level })}` },
    h('i', { class: 'under', style: `clip-path:${rim(seed + 130, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(seed + 40, 'torn')}` }),
    h('div', { class: 'on' },
      h('div', { class: 'offer' }, h('b', null, herd.place)),
      h('div', { class: 'field', 'aria-hidden': 'true', style: `--pale:${land.pale};--ink-of:${land.ink};--deep:${land.deep};--chip:${groundOf('ground.open').chip}` },
        h('div', { class: 'view' }, h('i', { class: 'sky' }), pic('hills low', url(ridge(d, land.deep, land.ink, 190, i % 2))), h('i', { class: 'turf' })),
        ...crowd(c.kind, herd.bodies, seed),
        h('p', { class: 'many', style: `--many:${Math.min(1, herd.bodies / 40).toFixed(2)}` }, h('b', null, `${herd.bodies}`), h('small', null, say('common.level', { n: herd.level })))),
      h('p', { class: 'tell', id: `herd${i}` }, seen),
      button));
  return { root, go: button, id: herd.id };
}
