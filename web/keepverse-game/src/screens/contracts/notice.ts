import { dagger, itemIconOf, nail, tack, twistArtOf } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { ContractView, HeroView, ItemView } from '#port';
import { theatre } from './theatre.ts';

const words = { Safe: 'contracts.safe', Even: 'contracts.even', Bold: 'contracts.bold' } as const;
const rarities = { plain: 'contracts.plain', wrought: 'contracts.wrought', fabled: 'contracts.fabled' } as const;

/** The reward, whole: what it is, all it gives, what of it would sleep, and what it would replace. */
function prize(item: ItemView, by: string | undefined, worn: ItemView | null, say: Say): HTMLElement {
  return h('section', { class: `prize ${item.rarity}` },
    h('div', { class: 'medal' }, h('i', { class: 'rays' }), svg(itemIconOf(item.base))),
    h('div', { class: 'prize-on' }, h('small', { class: 'by' }, by ? say('contracts.worn', { name: by }) : say('contracts.promise'), h('b', null, say(rarities[item.rarity]))), h('h3', null, item.name),
      h('ul', null, ...item.gifts.map(g => { const need = g.needs.find(n => !n.met); return h('li', { class: need ? 'asleep' : null }, g.text, need ? h('em', null, say('common.need', { what: `${need.score} ${need.minimum}` })) : null); })),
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
        h('ul', { class: 'foes' }, ...[...c.foes].sort((a, b) => Number(b.elite) - Number(a.elite)).map(f => h('li', { class: f.elite ? 'elite' : null }, f.bodies > 1 ? h('b', null, `${f.bodies}`) : null, f.name))),
        ...c.twists.map(t => h('p', { class: 'twist' }, svg(twistArtOf(t.id)), h('span', null, h('b', null, t.name), t.text))),
        prize(c.promised, elite?.name, hero.worn[c.promised.slot], say)),
      h('div', { class: 'foot' }, h('p', { class: 'xp' }, h('b', null, `+${c.xp}`), h('small', null, say('contracts.xp'))), button)),
    h('div', { class: 'pin' }, svg(pin)));
  return { root, take: button, id: c.id };
}
