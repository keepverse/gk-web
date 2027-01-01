import { itemIconOf } from '#art';
import { defineScreen, h, sheet, svg } from '#kit';

/** Stub: three items with what each would change. To finish: the reveal (three folded papers that open) and the worn item beside each. */
export const mount = defineScreen(`
.finds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3cqw; padding: 0 6cqw; align-items: center; } .finds .sheet:not(.act) > .sheet-on { padding: 1.6em 1.2em; display: grid; gap: .8em; justify-items: center; text-align: center; }
.finds .icon { width: 9em; height: 9em; padding: 2em; border-radius: 50%; background: var(--enemy); color: var(--paper-light); --cut: var(--enemy); } .finds .wrought .icon { background: var(--gold); --cut: var(--gold); } .finds .fabled .icon { background: var(--el-storm); }
.better { color: var(--good); font-weight: 800; } .worse { color: var(--bad); font-weight: 800; }
`, async ({ root, client, emit, say, sound }) => {
  const view = await client.read('drop');
  root.append(h('main', { class: 'spread' }, h('i', { class: 'leaf' }), h('header', null, h('h1', null, say('drop.title')), h('h2', null, say('drop.xp', { n: view.xp }), view.levelled ? `. ${say('drop.level')}` : '')),
    h('div', { class: 'finds' }, ...view.items.map(({ item, changes }, i) => {
      const take = sheet({ tag: 'button', seed: i + 3, corner: 9, className: 'act' }, say('drop.take'));
      take.addEventListener('click', () => { sound.play('ward'); void client.send('drop.take', { item: item.id }).then(a => emit({ type: 'go', place: a.place })); });
      return h('div', { class: 'rise', style: `--wait:${i * 130}ms` }, sheet({ seed: i + 60, corner: 16, className: item.rarity }, h('h2', null, item.name), svg(itemIconOf(item.base), 'icon'),
        h('ul', null, ...item.gifts.map(g => h('li', null, g.text))), h('ul', null, ...changes.map(c => h('li', { class: c.better === null ? '' : c.better ? 'better' : 'worse' }, `${c.name} ${c.before} \u2192 ${c.after}`))), take));
    })), h('footer', null)));
});
export default mount;
