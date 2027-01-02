import { framed, figureOf, inksOf, landSign } from '#art';
import { h, sheet, svg, type Say } from '#kit';
import type { LandPiece, Told } from '#port';
import { whoIs } from './subject.ts';

/** Somebody has forced a fight: who, and how it came to that. It waits until it has been read; then the page may turn. */
export function ambush(root: HTMLElement, t: Told, who: LandPiece, name: string, say: Say): Promise<void> {
  return new Promise(go => {
    const title = say(t.what === 'cornered' ? 'map.cornered' : 'map.attacked', { what: whoIs(who) });
    const on = sheet({ tag: 'button', seed: 31, corner: 9, className: 'act' }, svg(landSign('hostile')), h('span', null, say('map.toFight')));
    on.addEventListener('click', () => go(), { once: true });
    root.append(h('div', { class: 'ambush', role: 'alertdialog', 'aria-label': title }, sheet({ seed: 44, kind: 'torn', className: 'ambush-note' },
      h('img', { src: framed(figureOf(who.what).draw(inksOf('enemy')), [-50, -150, 670]), alt: '' }), h('div', null, h('h2', null, title), who.fortune?.name ? h('p', { class: 'ambush-leader' }, svg(landSign('fortune')), say('map.leader', { name: who.fortune.name })) : null, h('p', null, say(t.what === 'cornered' ? 'map.corneredText' : 'map.attackedText', { name })), on))));
    on.focus({ preventScroll: true });
  });
}
