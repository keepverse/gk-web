import { homeOf, iconOf, portraitOf } from '#art';
import { changeLine, h, sheet, svg, type Say } from '#kit';
import type { CountView, LegionView } from '#port';
import { shiftLines, shifts } from './difference.ts';
import { stepper } from './stepper.ts';

/** What changes for whom, each with a face. Empty when nobody obeys more or less. */
export function changesOf(before: LegionView, after: LegionView, say: Say, most = 5): HTMLElement[] {
  const all = shiftLines(shifts(before, after), say);
  return [...all.slice(0, most).map(l => h('li', { class: 'shift', style: l.stack ? `--of:${homeOf(l.stack.kind).pale}` : null }, l.stack ? h('img', { src: portraitOf(l.stack.kind, 'warband'), alt: '' }) : h('i', { class: 'many' }, svg(iconOf('mark.bodies'))), changeLine(l))), ...(all.length > most ? [h('li', null, say('people.andMore', { n: all.length - most }))] : [])];
}

export interface Welcome { root: HTMLElement; take: HTMLButtonElement }
/** Beaten enemies who would come along: how many, and what taking them does to who obeys. `ask` gives the legion as it would be, or why not. */
export function welcome(who: CountView, before: LegionView, { say, signal, ask, take, would }: { say: Say; signal: AbortSignal; ask: (n: number) => Promise<LegionView | string>; take: (n: number) => void; would?: (view: LegionView | null) => void }): Welcome {
  const button = sheet({ tag: 'button', seed: 31, corner: 9, className: 'act' }) as HTMLButtonElement, words = button.querySelector('.sheet-on')!, list = h('ul', { class: 'shifts', 'aria-live': 'polite' });
  let turn = 0;
  const show = (n: number) => {
    words.textContent = say('people.take', { n, name: who.name });
    const mine = ++turn;
    void ask(n).then(answer => {
      if (mine !== turn || signal.aborted) return;
      const no = typeof answer === 'string', changed = no ? [] : changesOf(before, answer, say, 4);
      button.disabled = no;
      list.replaceChildren(...(no ? [h('li', { class: 'no' }, answer)] : changed.length ? changed : [h('li', { class: 'calm' }, say('people.allObey'))]));
      would?.(no ? null : answer);
    });
  };
  const many = stepper(say, signal, show);
  many.of(who.bodies, who.bodies); show(who.bodies);
  button.addEventListener('click', () => take(many.value), { signal });
  return { take: button, root: h('div', { class: 'welcome' }, h('div', { class: 'welcome-who' }, h('img', { src: portraitOf(who.kind, 'enemy'), alt: '' }), h('p', null, h('b', null, say(who.bodies === 1 ? 'people.yieldOne' : 'people.yield', { n: who.bodies, name: who.name })), say(who.level > 1 ? 'people.wouldComeAt' : 'people.wouldCome', { n: who.level }))), many.root, list, button) };
}
