import { itemIconOf, pictureOf } from '#art';
import { defineScreen, h, sheet, svg } from '#kit';

/** Stub: three posters, one button each. To finish: ground and twist previews, the promised item in full, the elite wearing it. */
export const mount = defineScreen(`
.posters { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.6cqw; padding: 0 4.4cqw; align-items: center; } .posters > * { --turn: -1.5deg; transform: rotate(var(--turn)); } .posters > :nth-child(2) { --turn: .6deg; } .posters > :nth-child(3) { --turn: 1.9deg; }
.posters .sheet:not(.act) > .sheet-on { padding: 1.3em 1.1em 1.5em; text-align: center; display: grid; gap: .55em; justify-items: center; }
.foes { display: flex; justify-content: center; height: 27cqh; width: 100%; overflow: hidden; background: linear-gradient(#d4a17e, #8c5470); box-shadow: inset 0 0 0 4px var(--ink); } .foes .stand { flex: 1; margin: 0 -1.2cqw; align-self: end; transform: scaleX(-1); } .foes .elite { flex: 1.5; }
.promise { display: flex; align-items: center; gap: .6em; font-weight: 800; } .promise svg { width: 2.2em; height: 2.2em; } .Bold h3 { color: var(--enemy); } .twist { font-weight: 800; color: var(--enemy); }
`, async ({ root, client, emit, say, sound }) => {
  const view = await client.read('contracts');
  root.append(h('main', { class: 'spread' }, h('i', { class: 'leaf' }), h('header', null, h('h1', null, say('contracts.title'))),
    h('div', { class: 'posters' }, ...view.map((c, i) => {
      const take = sheet({ tag: 'button', seed: i + 2, corner: 9, className: 'act' }, say('contracts.take'));
      take.addEventListener('click', () => { sound.play('select'); void client.send('contract.take', { contract: c.id }).then(a => emit({ type: 'go', place: a.place })); });
      return sheet({ seed: i + 40, kind: 'torn', className: `${c.offer} ` }, h('h3', null, c.offer), h('h2', null, c.title),
        h('div', { class: 'foes' }, ...c.foes.map((f, k) => h('div', { class: `stand${f.elite ? ' elite' : ''}`, style: `--wait:${200 + (i * 3 + k) * 80}ms` }, h('img', { src: pictureOf(f.kind, 'enemy'), alt: f.name })))),
        h('p', null, c.foes.map(f => (f.bodies > 1 ? `${f.bodies} ${f.name}` : f.name)).join(', ')), ...c.twists.map(t => h('p', { class: 'twist' }, `${t.name}. ${t.text}`)),
        h('p', { class: 'promise' }, svg(itemIconOf(c.promised.base)), `${say('contracts.promise')}: ${c.promised.name}`), take);
    })), h('footer', null)));
});
export default mount;
