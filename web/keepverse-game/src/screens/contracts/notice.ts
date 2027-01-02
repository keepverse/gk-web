import { attributeArtOf, dagger, iconOf, itemImage, nail, shaded, soul, tack, twistArtOf } from '#art';
import { haulOf, storesStrip } from '#band';
import { changeLine, elementOf, groupChanges, grouped, h, halves, loudness, rim, sheet, svg, type Say } from '#kit';
import type { ContractView, Fact, HaulsView, HeroView } from '#port';
import { theatre } from './theatre.ts';

const words = { Safe: 'contracts.safe', Even: 'contracts.even', Bold: 'contracts.bold' } as const;
const rarities = { plain: 'item.plain', wrought: 'item.wrought', fabled: 'item.fabled' } as const;

type Foe = ContractView['foes'][number];
const told = (foe: Foe | undefined, kind: Fact['kind']) => foe?.facts.filter(f => f.kind === kind) ?? [];
/** What a captain is good at, as seals beside it in the picture. */
function scores(foe: Foe, hero: HeroView): HTMLElement | null {
  const points = told(foe, 'scores').flatMap(f => f.value.split(', ')).map(p => { const [, name = p, n = ''] = /^(.*\S)\s+(\d+)$/.exec(p) ?? [], id = hero.attributes.find(a => a.name === name)?.id; return h('span', { class: 'score', title: p }, id ? h('i', { style: `--at:${attributeArtOf(id).ink}` }, svg(attributeArtOf(id).icon)) : null, h('b', null, n), h('span', { class: id ? 'sr' : '' }, name)); });
  return points.length ? h('p', { class: 'scores' }, ...points) : null;
}
/** The captain beyond its kind: what it is like, and anything else the rules tell of it. */
function captain(foe: Foe, hero: HeroView): HTMLElement {
  // A skill is known by its seal, as on the hero's own page.
  const seal = (name: string) => { const s = hero.skills.find(x => x.name === name); return s ? h('i', { class: 'seal', style: `--at:${elementOf(s.tags).ink}`, title: `${s.name}. ${s.text}` }, svg(iconOf(s.id, s.tags)), h('span', { class: 'sr' }, s.name)) : h('span', null, name); };
  return h('div', { class: 'captain' }, ...told(foe, 'trait').map(f => { const [name, means] = halves(f.value); return h('p', null, h('b', null, name), means); }),
    ...told(foe, 'skills').map(f => h('p', { class: 'seals' }, h('b', null, f.name), ...f.value.split(', ').map(seal))),
    h('p', { class: 'measure' }, ...foe.facts.filter(f => f.kind === null).map(f => h('span', null, `${f.name} `, h('b', null, f.value)))),
    ...told(foe, 'nodes').map(f => h('p', { class: 'nodes', title: f.value }, h('b', null, f.name), f.value)));
}

/** The reward: what it is, what the captain does to you with it, what it would change on this hero now, what of it would sleep, and what it would replace. */
function prize({ promised: item, changes }: ContractView, by: Foe | undefined, hero: HeroView, say: Say): HTMLElement {
  const worn = hero.worn[item.slot], nameOf = (id: string) => hero.attributes.find(a => a.id === id)?.name ?? id;
  // Everything it changes: first the best of it, then all that it costs, then the rest. A rule that would be lost is struck out.
  const groups = groupChanges(changes, hero.skills, null), lost = groups.filter(g => g.words).flatMap(g => g.lines).filter(l => l.after.length < l.before.length), all = groups.filter(g => !g.words).flatMap(g => g.lines.map(l => ({ ...l, label: l.name }))).sort((a, b) => loudness(b) - loudness(a)), best = all.find(l => l.better !== false), counted = [...(best ? [best] : []), ...all.filter(l => l.better === false), ...all.filter(l => l !== best && l.better !== false)];
  // What it does in the captain's hands is told once; without a captain the item tells its own rule.
  const against = told(by, 'carries').map(f => halves(f.value)[1] || f.value);
  return h('section', { class: `prize ${item.rarity}` },
    h('div', { class: 'medal' }, h('i', { class: 'rays' }), h('img', { src: itemImage(item), alt: '' })),
    h('div', { class: 'prize-on' }, h('small', { class: 'by' }, by ? say('contracts.worn', { name: by.name }) : say('contracts.promise'), h('b', null, say(rarities[item.rarity]))), h('div', { class: 'prize-name' }, h('h3', null, item.name), item.once ? h('small', { class: 'of-the-dead' }, say('item.once', { name: item.once })) : null, h('small', { class: 'instead' }, worn ? say('contracts.instead', { item: worn.name }) : say('contracts.bare'))), against.length ? h('p', { class: 'against' }, against.join(' ')) : null,
      h('ul', null, ...(against.length ? [] : item.gifts).filter(g => ['tag', 'trigger', 'action'].includes(g.op) && g.needs.every(n => n.met)).map(g => h('li', { class: 'rule' }, g.text)), ...lost.map(l => h('li', { class: 'rule gone' }, l.before)), ...counted.map(l => h('li', { class: 'count' }, changeLine(l))),
        ...item.gifts.filter(g => g.needs.some(n => !n.met)).map(g => { const need = g.needs.find(n => !n.met)!; return h('li', { class: 'asleep' }, g.text, h('em', null, say('common.need', { what: `${nameOf(need.score)} ${need.minimum}` }))); }))));
}

export interface Notice { root: HTMLElement; take: HTMLButtonElement; id: string }

/** `hauls` tells what there is to win with each contract; without it that corner of the picture is empty. */
export function makeNotice(c: ContractView, i: number, hero: HeroView, souls: number | null, hauls: HaulsView | null, say: Say, take: () => void): Notice {
  const haul = hauls?.contracts.find(x => x.contract === c.id), elite = c.foes.find(f => f.elite), pin = { Safe: tack, Even: nail, Bold: dagger }[c.offer]();
  const button = sheet({ tag: 'button', seed: i + 2, corner: 9, className: 'act take' }, h('span', null, say('contracts.take')), h('kbd', null, `${i + 1}`)) as HTMLButtonElement;
  button.addEventListener('click', take);
  button.setAttribute('aria-describedby', `notice${i}`);
  const root = h('article', { class: `notice ${c.offer}`, style: `--i:${i}`, 'aria-labelledby': `name${i}` },
    h('i', { class: 'under', style: `clip-path:${rim(i + 130, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 40, 'torn')}` }),
    h('div', { class: 'on' },
      h('header', null, h('div', { class: 'offer' }, h('b', null, say(words[c.offer])), h('span', null, say('common.level', { n: c.level })), h('span', null, say('contracts.days', { n: c.days }))), h('h2', { id: `name${i}` }, c.title)),
      h('div', { class: 'view' }, theatre(c, i * 7 + c.level, 260 + i * 130), elite ? scores(elite, hero) : null, haul ? haulOf(haul, hauls!, say) : null),
      // Three days there and back, by what is eaten and drunk on the way.
      haul ? h('div', { class: 'home-then' }, h('span', null, say('contracts.home')), storesStrip(hauls!.stores, say, { then: haul.home })) : null,
      h('div', { class: 'rest' }, h('div', { class: 'tell', id: `notice${i}` },
        h('ul', { class: 'foes' }, ...[...c.foes].sort((a, b) => Number(b.elite) - Number(a.elite)).map(f => h('li', { class: f.elite ? 'elite' : null }, f.bodies > 1 ? h('b', null, `${f.bodies}`) : null, f.name, f.late ? h('small', null, say('contracts.late', { n: f.late })) : null))),
        elite ? captain(elite, hero) : null,
        h('p', { class: 'begin' }, h('b', null, c.opening.name), c.opening.text),
        ...c.twists.map(t => h('p', { class: 'twist' }, svg(twistArtOf(t.id)), h('span', null, h('b', null, t.name), t.text)))),
      // What is won stands below it whole, for it has to be seen what it costs.
      prize(c, elite, hero, say)),
      h('div', { class: 'foot' }, h('p', { class: 'xp' }, h('b', null, `+${c.xp}`), h('small', null, say('contracts.xp'))), souls ? h('p', { class: 'xp wait' }, h('b', null, svg(soul()), grouped(souls)), h('small', null, say('contracts.souls'))) : null, button)),
    h('div', { class: 'pin' }, h('img', { src: `data:image/svg+xml,${encodeURIComponent(shaded(pin, 3, 6, 3, 0.5))}`, alt: '' })));
  return { root, take: button, id: c.id };
}
