import { armed, attributeArtOf, homeOf, iconOf, portraitOf, rungArtOf, rungSeal } from '#art';
import { h, svg, type Say } from '#kit';
import type { LeaderView, LegionView, PersonView } from '#port';

/** Who somebody is: face, rung, a name that can be changed at once, and their kind, in the words of the rules. `rename` gives the name to the rules. */
export function personHead(p: PersonView, called: { kind: string; rung: string }, { say, signal, rename }: { say: Say; signal: AbortSignal; rename: (name: string) => Promise<void> }): HTMLElement {
  const art = rungArtOf(p.rarity ?? ''), name = h('input', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', value: p.name, 'aria-label': say('people.name') });
  name.addEventListener('change', () => { const text = name.value.trim(); if (!text || text === p.name) { name.value = p.name; return; } void rename(text).catch(() => { name.value = p.name; }); }, { signal });
  name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); e.stopPropagation(); }, { signal });
  return h('header', { class: `person${p.shining ? ' shines' : ''}`, style: `--rung:${art.ink};--of:${homeOf(p.kind).pale}` }, h('img', { src: portraitOf(armed(p.kind), 'warband'), alt: '' }), h('div', null,
    p.rarity ? h('p', { class: 'person-rung' }, svg(rungSeal(p.rarity)), h('b', null, called.rung), p.shining ? h('em', null, say('people.shining')) : null) : null,
    h('label', { class: 'person-name' }, name, svg(iconOf('mark.pen'))), h('p', { class: 'person-kind' }, [called.kind, say('common.level', { n: p.level })].filter(Boolean).join(', '))));
}
export const traitsOf = (p: PersonView): HTMLElement | null => (p.traits.length ? h('ul', { class: 'traits' }, ...p.traits.map(t => h('li', null, h('b', null, t.name), t.text))) : null);

/** So many fights more until they can march again. */
export const restsFor = (l: Pick<LeaderView, 'rests'> | undefined, say: Say): string | null => (l?.rests ? say(l.rests === 1 ? 'people.restsOne' : 'people.rests', { n: l.rests }) : null);

/** With what somebody leads, and how much of it those they lead take. */
export function leadingBars(l: LeaderView): HTMLElement {
  const most = Math.max(1, ...l.leadership.map(x => x.has));
  return h('ul', { class: 'powers' }, ...l.leadership.map(x => { const art = attributeArtOf(x.id); return h('li', { style: `--here:${art.ink}`, 'aria-label': `${x.name}: ${Math.round(x.used)} / ${Math.round(x.has)}` }, h('i', { class: 'power-seal' }, svg(art.icon)), h('span', { class: 'power' }, h('i', { style: `width:${((x.has / most) * 100).toFixed(1)}%` }, h('b', { style: `width:${((x.used / Math.max(1, x.has)) * 100).toFixed(1)}%` })), h('em', null, x.name)), h('small', null, h('b', null, Math.round(x.has - x.used)), x.used ? ` / ${Math.round(x.has)}` : '')); }));
}

/** Who rests in camp and could march, the highest first; who fell stands last, with how long they still rest. */
export function stepUp(legion: LegionView, people: readonly PersonView[], say: Say, pick: (who: string) => void): HTMLElement {
  const all = legion.leaders.filter(l => !l.marches).sort((a, b) => Number(a.rests > 0) - Number(b.rests > 0) || b.level - a.level);
  return h('section', { class: 'step-up' }, h('h2', null, say('people.who')), all.length ? h('ul', null, ...all.map(l => {
    const p = people.find(x => x.id === l.id), b = h('button', { type: 'button', 'data-who': l.id, style: `--of:${homeOf(l.kind).pale};--rung:${rungArtOf(p?.rarity ?? '').ink}`, onclick: () => pick(l.id) }, h('img', { src: portraitOf(armed(l.kind), 'warband'), alt: '' }), h('b', null, l.name), h('small', null, restsFor(l, say) ?? say('common.level', { n: l.level })), p?.rarity ? svg(rungSeal(p.rarity)) : null);
    b.disabled = l.rests > 0;
    return h('li', null, b);
  })) : h('p', null, say('people.nobody')));
}
