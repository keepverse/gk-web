import { itemIconOf, pictureOf } from '#art';
import { defineScreen, h, sheet, svg } from '#kit';
import type { HeroDraft } from '#port';

/** Stub: pick a preset and sign. To finish: species, weapon and points by hand, with the live preview of `hero.create`. */
export const mount = defineScreen(`
.trio { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3cqw; padding: 0 5cqw; align-items: end; }
.trio button { text-align: center; } .trio .stand { width: 21cqw; margin: auto; } .trio .sheet-on { padding: 1em; }
.trio [aria-pressed=true] .sheet-face { background: var(--grain), linear-gradient(var(--gold-light), var(--gold)); } .trio button:not([aria-pressed=true]) .stand { filter: saturate(.5) brightness(.9); }
.trio svg { width: 2.2em; height: 2.2em; }
`, async ({ root, client, emit, say, sound }) => {
  const view = await client.read('creation');
  let draft: HeroDraft = view.presets[0]!.draft;
  const begin = sheet({ tag: 'button', seed: 5, corner: 10, className: 'act' }, say('creation.begin'));
  begin.addEventListener('click', () => void client.send('hero.create', draft).then(a => emit({ type: 'go', place: a.place })));
  const cards = view.presets.map((p, i) => {
    const species = view.species.find(s => s.id === p.draft.species), card = h('button', { type: 'button', 'aria-pressed': String(i === 0) },
      h('div', { class: 'stand', style: `--wait:${i * 120}ms` }, h('img', { src: pictureOf(species?.troop.kind ?? '', 'warband'), alt: '' })),
      sheet({ seed: i + 20, corner: 10 }, h('h2', null, p.name), h('p', null, p.text), svg(itemIconOf(p.draft.weapon)), h('p', null, species?.gift ?? '')));
    card.addEventListener('click', () => { draft = p.draft; sound.play('select'); cards.forEach(c => c.setAttribute('aria-pressed', String(c === card))); });
    return card;
  });
  root.append(h('main', { class: 'spread' }, h('i', { class: 'leaf' }), h('header', null, h('h1', null, say('creation.title'))), h('div', { class: 'trio' }, ...cards), h('footer', null, begin)));
});
export default mount;
