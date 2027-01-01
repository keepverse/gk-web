import { pictureOf } from '#art';
import { defineScreen, h, sheet } from '#kit';

/** Stub: shows the saves and starts. To finish: a closed tome that opens, and a place for settings. */
export const mount = defineScreen(`
.cover-page { position: absolute; inset: 0; display: grid; grid-template-columns: 1.1fr 1fr; align-items: center; padding: 0 8cqw; background: radial-gradient(ellipse at 66% 62%, #a5563c, #4c2146 46%, var(--night) 82%); }
.cover-page h1 { font-size: calc(var(--rem) * 7.4); color: var(--gold-light); text-shadow: 0 5px 0 #6b3410, 0 16px 26px rgba(0,0,0,.5); }
.cover-page p { font: 700 var(--type-title)/1 var(--type-display); color: var(--paper); margin: .5em 0 1.4em; }
.cover-page .act { display: block; margin-bottom: 1em; }
.cover-page .stand { height: 84cqh; } .cover-page .stand img { width: auto; height: 84cqh; }
`, async ({ root, client, emit, say, sound }) => {
  const view = await client.read('title');
  const act = (text: string, seed: number, quiet: boolean, run: () => void) => { const b = sheet({ tag: 'button', seed, corner: 10, className: `act${quiet ? ' quiet' : ''}` }, text); b.addEventListener('click', () => { sound.play('select'); run(); }); return b; };
  root.append(h('main', { class: 'cover-page' },
    h('div', null, h('h1', null, say('title.game')), h('p', null, say('title.line')),
      ...view.saves.map(s => act(say('title.continue', { name: s.hero.name }), 4, false, () => void client.send('save.open', { save: s.id }).then(a => emit({ type: 'go', place: a.place })))),
      view.canStartNew ? act(say('title.new'), 8, true, () => emit({ type: 'go', place: 'creation' })) : null),
    h('div', { class: 'stand' }, h('img', { src: pictureOf(view.saves[0]?.hero.species ?? 'hero', 'warband'), alt: '' }))));
});
export default mount;
