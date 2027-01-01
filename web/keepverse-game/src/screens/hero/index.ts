import { iconOf, itemIconOf, pictureOf } from '#art';
import { defineScreen, elementOf, h, sheet, svg } from '#kit';
import type { ItemSlot } from '#port';

/** Stub: figure, gear, numbers with their sources, skills. To finish: wear and remove with previews, and points to spend. */
export const mount = defineScreen(`
.self { display: grid; grid-template-columns: 1fr 1fr; gap: 8cqw; padding: 0 5cqw; min-height: 0; } .self > div { min-height: 0; }
.figure { display: grid; grid-template-columns: auto 1fr; align-items: end; gap: 1cqw; } .figure .stand { width: 27cqw; } .gear { display: grid; gap: 1.2em; } .gear .sheet-on { padding: .7em; display: grid; justify-items: center; text-align: center; font-weight: 800; } .gear svg { width: 3.4em; height: 3.4em; }
.numbers { display: grid; grid-template-columns: repeat(5, 1fr); gap: .5em; margin-bottom: 1.4em; } .numbers summary { list-style: none; cursor: pointer; text-align: center; } .numbers b { display: block; font: 700 var(--type-title)/1 var(--type-display); } .numbers li { font-size: var(--type-small); }
.skills { display: grid; grid-template-columns: repeat(5, 1fr); gap: 1em .6em; margin-top: .8em; } .skills li { text-align: center; line-height: 1.1; font-weight: 800; } .skills i { display: grid; place-items: center; width: 4em; height: 4em; margin: 0 auto .3em; border-radius: 50%; background: var(--el); --cut: var(--el); color: #fff; box-shadow: inset 0 0 0 3px var(--ink); } .skills svg { width: 60%; } .skills .shut { opacity: .5; }
`, async ({ root, client, emit, say }) => {
  const view = await client.read('hero');
  const back = sheet({ tag: 'button', seed: 5, corner: 10, className: 'act quiet' }, say('common.back'));
  back.addEventListener('click', () => emit({ type: 'go', place: 'camp' }));
  root.append(h('main', { class: 'spread' }, h('i', { class: 'leaf' }), h('header', null, h('h1', null, view.hero.name), h('h2', null, say('hero.points', { n: view.hero.points }))),
    h('div', { class: 'self' },
      h('div', { class: 'figure' }, h('div', { class: 'stand' }, h('img', { src: pictureOf(view.hero.species, 'warband'), alt: '' })),
        h('div', { class: 'gear' }, ...(Object.keys(view.worn) as ItemSlot[]).map((slot, i) => { const item = view.worn[slot]; return sheet({ seed: i + 5, corner: 9 }, item ? svg(itemIconOf(item.base)) : null, item?.name ?? `${slot}: ${say('hero.empty')}`); }))),
      h('div', null, h('div', { class: 'numbers' }, ...view.numbers.map(n => h('details', null, h('summary', null, h('b', null, n.value), n.name), h('ul', null, ...n.gifts.map(g => h('li', null, `${g.source}: ${g.text}`)))))),
        h('h2', null, say('hero.skills')), h('ul', { class: 'skills' }, ...view.skills.map(s => h('li', { class: s.open ? '' : 'shut', style: `--el:${elementOf(s.tags).ink}` }, h('i', null, svg(iconOf(s.id, s.tags))), s.name, s.open ? null : h('small', null, ` ${s.needs}`)))))),
    h('footer', null, back)));
});
export default mount;
