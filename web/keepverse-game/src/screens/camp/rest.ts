import { portraitOf, armed, bandage } from '#art';
import { storesStrip } from '#band';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { StoresView } from '#port';
import type { Bond } from '#people';

export interface Rest { /** What the night would bring: everybody's wounds as they would be then, or why there is no night. */ after: Bond['wounds'] | string; /** What they are, by who they are. */ kinds: ReadonlyMap<string, string>; now: Bond['wounds']; /** Contracts somebody else takes meanwhile, by title. */ missed: readonly string[]; /** Food, water and freshness, and what the night would make of them. */ stores: { now: StoresView; then: StoresView | null } | null }

/** The night at the fire: whom it mends and what it costs. Answers whether they lie down. */
export const askForNight = (holder: ParentNode & Node, { after, now, kinds, missed, stores }: Rest, say: Say, signal: AbortSignal): Promise<boolean> => new Promise(done => {
  const end = (yes: boolean) => { root.classList.add('went'); setTimeout(() => root.remove(), 260); done(yes); };
  const act = (text: string, quiet: boolean, press: () => void) => h('button', { type: 'button', class: `act${quiet ? ' quiet' : ''}`, onclick: press }, sheet({ seed: text.length + 3 }, text));
  const stay = act(say('people.leave'), true, () => end(false)), sleep = typeof after === 'string' ? null : act(say('camp.sleep'), false, () => end(true));
  const body = typeof after === 'string' ? h('p', { class: 'why' }, after) : h('div', null, now.hurt.length ? h('ul', { class: 'mends' }, ...now.hurt.map(w => {
    const then = after.hurt.find(x => x.who === w.who), kind = kinds.get(w.who);
    return h('li', { class: then ? (then.tier < w.tier ? 'better' : '') : 'well' }, kind ? h('img', { src: portraitOf(armed(kind), 'warband'), alt: '' }) : null, h('b', null, w.name), h('span', null, then ? svg(bandage(then.tier / then.tiers)) : null, then ? (then.tier < w.tier ? say('camp.better', { from: w.word.name, to: then.word.name }) : say(then.until === 1 ? 'camp.stillOne' : 'camp.still', { word: then.word.name, n: then.until })) : say('camp.well')));
  })) : h('p', { class: 'why' }, say('camp.noneHurt')), h('p', { class: 'cost' }, say('camp.nightCosts'), ...missed.map(title => h('b', null, ` ${say('camp.takes', { title })}`))));
  const root = h('div', { class: 'night', role: 'dialog', 'aria-modal': 'true', 'aria-label': say('camp.night'), tabindex: '-1' }, h('section', null, h('i', { class: 'under', style: `clip-path:${rim(311, 'torn')}` }), h('i', { style: `clip-path:${rim(312)}` }), h('div', { class: 'on' }, h('h2', null, say('camp.night')), body, stores && typeof after !== 'string' ? storesStrip(stores.now, say, { then: stores.then }) : null, h('div', { class: 'acts' }, sleep, stay))));
  root.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { end(false); e.preventDefault(); } else if (e.key.startsWith('Arrow') && sleep) { ((root.getRootNode() as ShadowRoot).activeElement === sleep ? stay : sleep).focus(); e.preventDefault(); } }, { signal });
  root.addEventListener('pointerdown', e => { if (e.target === root) end(false); }, { signal });
  holder.append(root);
  setTimeout(() => (sleep ?? stay).focus({ preventScroll: true }), 60);
});
