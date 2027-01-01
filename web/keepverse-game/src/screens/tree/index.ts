import { defineScreen, h, sheet, svg } from '#kit';

/** Stub: every node at its place, and opening one. To finish: a paper tree whose leaves unfold, and the preview of `tree.open`. */
export const mount = defineScreen(`
.crown { position: absolute !important; inset: 12cqh 20cqw 13cqh; } .crown svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.node { position: absolute; transform: translate(-50%, -50%); width: 9.6em; text-align: center; font-weight: 800; line-height: 1.05; } .node i { display: block; width: 2.5em; height: 2.5em; margin: 0 auto .25em; border-radius: 50% 8% 50% 8%; transform: rotate(45deg); background: #c9b88f; box-shadow: inset 0 0 0 4px var(--ink); }
.node.owned i { background: var(--gold); } .node.open i { background: var(--warband); } .node.closed { color: #6a5d54; } .node small { display: block; font-weight: 500; }
`, async ({ root, client, emit, say, sound }) => {
  const draw = async () => {
    const view = await client.read('tree'), at = (x: number, y: number) => ({ x: 50 + x / 6.9, y: 52 + y / 6.5 });
    const spots = new Map(view.nodes.map(n => [n.id, at(n.x, n.y)]));
    const back = sheet({ tag: 'button', seed: 5, corner: 10, className: 'act quiet' }, say('common.back'));
    back.addEventListener('click', () => emit({ type: 'go', place: 'camp' }));
    root.replaceChildren(h('main', { class: 'spread' }, h('i', { class: 'leaf' }), h('header', null, h('h1', null, say('tree.title')), h('h2', null, say('tree.points', { n: view.points }))),
      h('div', { class: 'crown' }, svg(`<svg viewBox="0 0 100 100" preserveAspectRatio="none">${view.links.map(([a, b]) => { const p = spots.get(a)!, q = spots.get(b)!; return `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="#6b4226" stroke-width="9" vector-effect="non-scaling-stroke" stroke-linecap="round"/>`; }).join('')}</svg>`),
        ...view.nodes.map(n => { const p = spots.get(n.id)!, node = h('button', { type: 'button', class: `node ${n.state}`, style: `left:${p.x}%;top:${p.y}%`, 'aria-disabled': String(n.state !== 'open') }, h('i', null), n.name, h('small', null, n.state === 'closed' ? say('common.need', { what: n.needs }) : n.text)); if (n.state === 'open') node.addEventListener('click', () => { sound.play('unfold'); void client.send('tree.open', { node: n.id }).then(draw); }); return node; })),
      h('footer', null, back)));
  };
  await draw();
});
export default mount;
