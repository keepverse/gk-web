import { armed, portraitOf, soul } from '#art';
import { elementOf, grouped, h, svg, type Say } from '#kit';
import type { PatronView, PersonView } from '#port';
import type { Glow } from '#places';

type Lend = PatronView['lends'][number];
/** The cloth behind the hero in the colours of what somebody strikes with. */
export const glowOf = (l: Lend): Glow => { const { ink, glow } = elementOf([l.element.name]), middle = `#${[1, 3, 5].map(i => Math.round((parseInt(ink.slice(i, i + 2), 16) + parseInt(glow.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`; return { light: [glow, middle, ink], rays: 0.25 }; };

const lent = (l: Lend, say: Say): string => say('patron.lends', { power: l.power, guard: l.guard, element: l.element.name });
export const lentBy = (patron: PatronView, who: string, say: Say): string => { const l = patron.lends.find(x => x.who === who); return l ? lent(l, say) : ''; };
const face = (p: PersonView | undefined) => (p ? h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '' }) : null);

/** Who stands behind the hero now, and what that is good for. */
export const standing = (patron: PatronView, people: readonly PersonView[], say: Say, choose: () => void, free: () => void): HTMLElement => {
  const now = people.find(p => p.id === patron.who);
  return h('section', { class: 'behind' }, face(now), h('div', null, h('h3', null, now ? say('patron.who', { name: now.name }) : say('patron.nobody')), h('p', null, now ? `${lentBy(patron, now.id, say)}. ${say('patron.stays')}` : patron.lends.length ? say('patron.what') : say('patron.none'))), patron.lends.length ? h('button', { type: 'button', class: 'do', onclick: choose }, h('span', null, h('b', null, say(now ? 'patron.change' : 'patron.choose')))) : null, now ? h('button', { type: 'button', class: 'do free', onclick: free }, h('span', null, h('b', null, say('patron.free')))) : null);
};

/** Everybody who rests, whoever lends most first, and last those who will not, with the reason the rules give. Looking at one throws their shadow on the cloth. */
export const choosing = (patron: PatronView, people: readonly PersonView[], why: ReadonlyMap<string, string>, say: Say, { look, name, back }: { look(who: string | null): void; name(who: string): void; back(): void }): HTMLElement => {
  const row = (l: Lend) => {
    const p = people.find(x => x.id === l.who), now = l.who === patron.who, no = now ? undefined : why.get(l.who);
    return h('button', { type: 'button', class: `lender${now ? ' now' : no ? ' wont' : ''}`, 'aria-disabled': no ? 'true' : null, style: `--el:${elementOf([l.element.name]).ink}`, onclick: () => (now ? back() : name(l.who)), onpointerenter: () => look(l.who), onfocus: () => look(l.who) }, face(p), h('span', null, h('b', null, l.name), h('small', null, now ? say('patron.who', { name: l.name }) : no ?? `${lent(l, say)}.`)), !now && !no && patron.price ? h('em', { class: 'price' }, svg(soul()), grouped(patron.price)) : null);
  };
  return h('section', { class: 'chooses' }, h('h2', null, say('patron.choose')), h('p', null, say('patron.what')), h('div', { class: 'lenders', onpointerleave: () => look(null) }, ...[...patron.lends].sort((a, b) => Number(why.has(a.who)) - Number(why.has(b.who)) || b.power - a.power).map(row)), h('button', { type: 'button', class: 'do', onclick: back }, h('span', null, h('b', null, say('patron.back')))));
};
