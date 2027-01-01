import { pictureOf } from '#art';
import { defineScreen, h, sheet } from '#kit';
import type { Place } from '#port';

/** Stub: the hero, the troop and three ways out. To finish: a diorama of the camp on the stage kit, with the exits as things in it. */
export const mount = defineScreen(`
.fire { display: flex; justify-content: center; align-items: flex-end; gap: 1cqw; padding-bottom: 2cqh; } .fire .lead { width: 32cqw; } .fire .troop { width: 17cqw; margin-left: -4cqw; }
.camp-notes { position: absolute !important; right: 9cqw; top: 17cqh; width: 24cqw; transform: rotate(1.5deg); } .camp-notes .sheet-on { padding: 1.2em; } .camp-notes p { font: 700 var(--type-lead)/1.15 var(--type-display); }
`, async ({ root, client, emit, say, sound }) => {
  const view = await client.read('camp');
  const exit = (text: string, place: Place, quiet: boolean) => { const b = sheet({ tag: 'button', seed: place.length, corner: 10, className: `act${quiet ? ' quiet' : ''}` }, text); b.addEventListener('click', () => { sound.play('select'); emit({ type: 'go', place }); }); return b; };
  root.append(h('main', { class: 'spread' }, h('i', { class: 'leaf' }),
    h('header', null, h('h1', null, view.hero.name), h('h2', null, say('common.level', { n: view.hero.level }))),
    h('div', { class: 'fire' }, h('div', { class: 'stand lead' }, h('img', { src: pictureOf(view.hero.species, 'warband'), alt: view.hero.name })),
      ...Array.from({ length: view.troop.bodies }, (_, i) => h('div', { class: 'stand troop', style: `--wait:${150 + i * 90}ms` }, h('img', { src: pictureOf(view.troop.kind, 'warband'), alt: i ? '' : view.troop.name }))),
      h('div', { class: 'camp-notes' }, sheet({ seed: 9, kind: 'torn' }, ...view.notes.map(n => h('p', null, n))))),
    h('footer', null, exit(say('camp.hero'), 'hero', true), exit(say('camp.contracts'), 'contracts', false), exit(say('camp.tree'), 'tree', true))));
});
export default mount;
