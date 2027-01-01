import { dagger, itemImage, nail, shaded, tack, twistArtOf } from '#art';
import { changeLine, groupChanges, h, loudness, rim, sheet, svg, type Say } from '#kit';
import type { ContractView, HeroView } from '#port';
import { theatre } from './theatre.ts';

const words = { Safe: 'contracts.safe', Even: 'contracts.even', Bold: 'contracts.bold' } as const;
const rarities = { plain: 'item.plain', wrought: 'item.wrought', fabled: 'item.fabled' } as const;

/** The reward: what it is, its own rule, what it would change on this hero now, what of it would sleep, and what it would replace. */
function prize({ promised: item, changes }: ContractView, by: string | undefined, hero: HeroView, say: Say): HTMLElement {
  const worn = hero.worn[item.slot], nameOf = (id: string) => hero.attributes.find(a => a.id === id)?.name ?? id;
  const counted = groupChanges(changes, hero.skills, null).filter(g => !g.words).flatMap(g => g.lines.map(l => ({ ...l, label: l.name }))).sort((a, b) => loudness(b) - loudness(a)).slice(0, 3);
  return h('section', { class: `prize ${item.rarity}` },
    h('div', { class: 'medal' }, h('i', { class: 'rays' }), h('img', { src: itemImage(item), alt: '' })),
    h('div', { class: 'prize-on' }, h('small', { class: 'by' }, by ? say('contracts.worn', { name: by }) : say('contracts.promise'), h('b', null, say(rarities[item.rarity]))), h('h3', null, item.name),
      h('ul', null, ...item.gifts.filter(g => ['tag', 'trigger', 'action'].includes(g.op) && g.needs.every(n => n.met)).slice(0, item.fabled ? 2 : 1).map(g => h('li', { class: 'rule' }, g.text)), ...counted.map(l => h('li', null, changeLine(l))),
        ...item.gifts.filter(g => g.needs.some(n => !n.met)).map(g => { const need = g.needs.find(n => !n.met)!; return h('li', { class: 'asleep' }, g.text, h('em', null, say('common.need', { what: `${nameOf(need.score)} ${need.minimum}` }))); })),
      h('small', { class: 'instead' }, worn ? say('contracts.instead', { item: worn.name }) : say('contracts.bare'))));
}

export interface Notice { root: HTMLElement; take: HTMLButtonElement; id: string }

export function makeNotice(c: ContractView, i: number, hero: HeroView, say: Say, take: () => void): Notice {
  const elite = c.foes.find(f => f.elite), pin = { Safe: tack, Even: nail, Bold: dagger }[c.offer]();
  const button = sheet({ tag: 'button', seed: i + 2, corner: 9, className: 'act take' }, h('span', null, say('contracts.take')), h('kbd', null, `${i + 1}`)) as HTMLButtonElement;
  button.addEventListener('click', take);
  button.setAttribute('aria-describedby', `notice${i}`);
  const root = h('article', { class: `notice ${c.offer}`, style: `--i:${i}`, 'aria-labelledby': `name${i}` },
    h('i', { class: 'under', style: `clip-path:${rim(i + 130, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(i + 40, 'torn')}` }),
    h('div', { class: 'on' },
      h('header', null, h('div', { class: 'offer' }, h('b', null, say(words[c.offer])), h('span', null, say('common.level', { n: c.level }))), h('h2', { id: `name${i}` }, c.title)),
      theatre(c, i * 7 + c.level, 260 + i * 130),
      h('div', { class: 'tell', id: `notice${i}` },
        h('ul', { class: 'foes' }, ...[...c.foes].sort((a, b) => Number(b.elite) - Number(a.elite)).map(f => h('li', { class: f.elite ? 'elite' : null }, f.bodies > 1 ? h('b', null, `${f.bodies}`) : null, f.name, f.late ? h('small', null, say('contracts.late', { n: f.late })) : null))),
        h('p', { class: 'begin' }, h('b', null, c.opening.name), c.opening.text),
        ...c.twists.map(t => h('p', { class: 'twist' }, svg(twistArtOf(t.id)), h('span', null, h('b', null, t.name), t.text))),
        prize(c, elite?.name, hero, say)),
      h('div', { class: 'foot' }, h('p', { class: 'xp' }, h('b', null, `+${c.xp}`), h('small', null, say('contracts.xp'))), button)),
    h('div', { class: 'pin' }, h('img', { src: `data:image/svg+xml,${encodeURIComponent(shaded(pin, 3, 6, 3, 0.5))}`, alt: '' })));
  return { root, take: button, id: c.id };
}
