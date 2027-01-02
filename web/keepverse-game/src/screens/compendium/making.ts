import { attributeArtOf, goodPicture, iconOf, itemImage } from '#art';
import { changeLine, elementOf, groupChanges, h, rim, sheet, svg, type Say } from '#kit';
import type { CompendiumView, CreatureView, GoodView, RecipeView } from '#port';
import { pic, url } from './creature.ts';
import { little } from './herds.ts';

const rarities = { plain: 'item.plain', wrought: 'item.wrought', fabled: 'item.fabled' } as const, slots = { Weapon: 'hero.Weapon', Armour: 'hero.Armour', Charm: 'hero.Charm' } as const;
const good = (id: string, name = '', style = '') => pic(name, url(goodPicture(id)), style);
type Last = NonNullable<CompendiumView['last']>;

/** The last fight, told from its numbers: a headline and a line or two. */
export function tale(last: Last, kind: string, say: Say): HTMLElement {
  const { won, fell, escaped, lost, dodged, walled } = last;
  const why = last.notable.map(n => { const row = /^(won|lost)-(\d+)$/.exec(n); return row ? say(row[1] === 'won' ? 'compendium.wonRow' : 'compendium.lostRow', { n: row[2]! }) : n === 'first' || n === 'longest' || n === 'narrowest' || n === 'largest' ? say(`compendium.${n}`) : null; }).find(w => w !== null);
  const field = `${say(fell ? 'compendium.fell' : 'compendium.fellNone', { n: fell })}, ${say(escaped ? 'compendium.escaped' : 'compendium.escapedNone', { n: escaped })}.`;
  const more = [dodged ? say(dodged === 1 ? 'compendium.dodgedOne' : 'compendium.dodged', { n: dodged }) : null, walled ? say(walled === 1 ? 'compendium.walledOne' : 'compendium.walled', { n: walled }) : null, say(lost ? 'compendium.fallen' : 'compendium.fallenNone', { n: lost })].filter(Boolean).join(' ');
  return h('aside', { class: `tale ${won ? 'won' : 'lost'}` }, h('i', { class: 'under', style: `clip-path:${rim(301, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(302, 'torn')}` }),
    h('div', null, h('p', null, h('b', null, say(won ? 'compendium.won' : 'compendium.lost')), why ? h('em', null, why) : null), h('p', null, h('strong', null, field), ' ', more)),
    // The same in pictures: who lies there, and who is already on the way out.
    h('div', { class: 'told', 'aria-hidden': 'true' }, ...([['down', fell], ['off', escaped]] as const).map(([name, n]) => n ? h('span', { class: name }, ...Array.from({ length: Math.min(n, 4) }, (_, k) => pic('', little(kind, 20), `--k:${k};--turn:${(k % 2 ? 7 : -6)}deg`))) : null)));
}

/** One thing they give. What the last fight brought falls onto the pile. */
function part(g: GoodView, won: number, say: Say, i: number): HTMLElement {
  return h('li', { class: `part${g.have ? '' : ' none'}`, 'data-good': g.id },
    h('div', { class: 'pile', role: 'img', 'aria-label': say('compendium.have', { n: g.have, name: g.name }) }, good(g.id, 'big'), ...Array.from({ length: Math.min(won, 6) }, (_, k) => good(g.id, 'drop', `--k:${k};--i:${i};--turn:${(k % 2 ? 1 : -1) * (20 + k * 9)}deg`)), h('b', { class: 'have' }, `${g.have}`), won ? h('em', { class: 'gained', style: `--i:${i}` }, say('compendium.gained', { n: won })) : null),
    h('div', null, h('h3', null, g.name, ...g.uses.map(name => h('small', null, say('compendium.uses', { name })))), h('p', null, g.text)));
}
export const partsOf = (c: CreatureView, last: Last | null, say: Say): HTMLElement =>
  h('section', { class: 'dead', 'aria-labelledby': 'dead' }, h('h2', { id: 'dead' }, say('compendium.parts')), h('ul', { class: 'parts' }, ...c.parts.map((g, i) => part(g, last?.parts[g.id] ?? 0, say, i))));

/** What it would do for this hero: first its own rule, then a few numbers. */
function effects({ makes: item, changes, from }: RecipeView, c: CreatureView, say: Say): HTMLElement[] {
  const groups = groupChanges(changes, c.skills, null).filter(g => !g.words), learnt = groups.find(g => g.skill && g.lines.every(l => l.before === 'none')), rules = item.gifts.filter(g => ['tag', 'trigger', 'action'].includes(g.op));
  // A skill that is new has no numbers to compare with, so they stand alone; what is long is told by the skill itself.
  // Who makes more of a thing knows its skill already.
  const fresh = (from ? null : learnt)?.lines.filter(l => l.label && l.label.length < 15 && /^[\d.]+$/.test(l.after)).slice(0, 4) ?? [], counted = groups.filter(g => g !== learnt).flatMap(g => g.lines.map(l => ({ ...l, label: l.name }))).slice(0, 4);
  return [
    ...rules.map(g => h('p', { class: 'rule' }, learnt?.skill && g.op === 'action' ? h('i', { class: 'disc', style: `--el:${elementOf(learnt.skill.tags).ink}` }, svg(iconOf(learnt.skill.id, learnt.skill.tags))) : null, h('span', null, g.text,
      ...g.needs.filter(n => !n.met).map(n => h('em', null, svg(attributeArtOf(n.score).icon), say('common.need', { what: n.minimum })))))),
    h('ul', { class: 'effects' }, ...fresh.map(l => h('li', null, `${l.label} `, h('b', null, l.after))), ...counted.map(l => h('li', null, changeLine(l)))),
  ];
}

/** More than this is a number. */
const MOST = 12;
/** What a recipe asks for, as things to count: those in hand in colour, the rest as holes in the paper. */
const asks = (n: RecipeView['needs'][number], say: Say) => h('div', { class: 'ask', role: 'img', 'aria-label': say('compendium.progress', { name: n.name, have: Math.min(n.have, n.needs), needs: n.needs }), style: n.needs <= MOST ? `flex:${n.needs} 1 0` : null },
  ...(n.needs <= MOST ? Array.from({ length: n.needs }, (_, i) => h('i', { class: i < n.have ? 'has' : 'hole', style: `--k:${i}` }, good(n.good))) : [h('i', { class: 'has' }, good(n.good)), h('b', null, `${n.have} / ${n.needs}`)]));

export interface Maker { make: (r: RecipeView, card: HTMLElement) => void; hero: () => void }
function recipe(r: RecipeView, c: CreatureView, i: number, say: Say, { make, hero }: Maker): HTMLElement {
  const { makes: item } = r, missing = r.needs.filter(n => n.have < n.needs);
  // With nothing to make, one that is owned leads to where it is put on.
  const own = r.owned !== null, press = r.ready || own ? sheet({ tag: 'button', seed: i + 24, corner: 8, className: `act ${r.ready ? '' : 'quiet'}` }, say(r.ready ? (own ? 'compendium.anew' : 'compendium.make') : 'compendium.hero')) : null;
  const card = h('article', { class: `recipe ${item.rarity}${r.ready ? ' ready' : ''}`, 'aria-label': item.name, 'data-recipe': r.id },
    h('i', { class: 'under', style: `clip-path:${rim(i + 210)}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 220)}` }),
    h('div', { class: 'on' },
      h('div', { class: 'medal' }, h('i', { class: 'rays' }), h('img', { src: itemImage(item), alt: '' })),
      h('div', { class: 'what' }, h('small', null, `${say(rarities[item.rarity])} `, h('span', null, say(slots[item.slot])), own ? h('span', null, say('common.level', { n: item.level })) : null), h('h3', null, item.name), ...effects(r, c, say), own || r.from ? h('p', { class: 'yours' }, r.from ? say('compendium.from', { name: r.from }) : say('compendium.owned', { n: r.owned! })) : null),
      h('div', { class: 'cost' }, h('div', { class: 'asks', style: `--n:${r.needs.reduce((a, n) => a + (n.needs <= MOST ? n.needs : 3), 0)}` }, ...r.needs.map(n => asks(n, say))), press ?? h('p', { class: 'missing' }, ...missing.map(n => h('span', null, say('compendium.missing', { n: n.needs - n.have, name: n.name })))))));
  press?.addEventListener('click', () => (r.ready ? make(r, card) : hero()));
  if (press) press.setAttribute('aria-label', `${press.textContent}: ${item.name}`);
  return card;
}
export const recipesOf = (c: CreatureView, say: Say, maker: Maker): HTMLElement =>
  h('section', { class: 'making', 'aria-labelledby': 'making' }, h('h2', { id: 'making' }, say('compendium.recipes')), h('div', { class: 'recipes', style: `--n:${Math.max(1, c.recipes.length)}` }, ...c.recipes.map((r, i) => recipe(r, c, i, say, maker))));

/** It is made: the thing itself before everything else, then where it went. */
export function feast(r: RecipeView, c: CreatureView, say: Say, hero: () => void, stay: () => void): { root: HTMLElement; first: HTMLButtonElement } {
  const first = sheet({ tag: 'button', seed: 41, corner: 9, className: 'act' }, say('compendium.hero')) as HTMLButtonElement, second = sheet({ tag: 'button', seed: 42, corner: 8, className: 'act quiet' }, say('compendium.stay')) as HTMLButtonElement;
  first.addEventListener('click', hero); second.addEventListener('click', stay);
  const root = h('div', { class: `feast ${r.makes.rarity}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'feast', 'aria-describedby': 'feast-in' }, h('i', { class: 'veil' }),
    h('div', { class: 'glory', 'aria-hidden': 'true' }, h('i', { class: 'rays' }), ...r.needs.flatMap(n => Array.from({ length: Math.min(n.needs, MOST) }, (_, k, a = ((k + 0.5) / Math.min(n.needs, MOST)) * 360) => good(n.good, 'flung', `--a:${a}deg;--k:${k}`))), h('img', { class: 'thing', src: itemImage(r.makes, r.makes.rarity), alt: '' })),
    h('div', { class: 'scroll' }, h('i', { class: 'under', style: `clip-path:${rim(401, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(402, 'torn')}` }), h('small', null, say('compendium.made')), h('h2', { id: 'feast' }, r.makes.name), ...effects(r, c, say), h('p', { class: 'in', id: 'feast-in' }, say(r.from || r.owned !== null ? 'compendium.inPlace' : 'compendium.inBag')), h('div', { class: 'choose' }, first, second)));
  return { root, first };
}
