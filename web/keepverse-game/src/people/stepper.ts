import { h, type Say } from '#kit';

export interface Stepper { root: HTMLElement; readonly value: number; /** Another stack: from 1 to `most`, beginning with `value`. */ of(most: number, value: number): void }

/** How many: one by one, a slider for a big step, and the four numbers a hand reaches for. */
export function stepper(say: Say, signal: AbortSignal, change: (value: number) => void): Stepper {
  let most = 1, value = 1;
  const number = h('output', { class: 'how-many' }), slide = h('input', { type: 'range', min: 1, step: 1, 'aria-label': say('people.howMany') });
  const step = (by: number, text: string, name: string) => h('button', { type: 'button', class: 'step', 'aria-label': name, onclick: () => set(value + by) }, text);
  const less = step(-1, '\u2212', say('people.less')), more = step(1, '+', say('people.more'));
  const quick = ([['people.one', () => 1], ['people.half', () => Math.max(1, Math.floor(most / 2))], ['people.butOne', () => Math.max(1, most - 1)], ['people.all', () => most]] as const)
    .map(([key, of]) => ({ of, b: h('button', { type: 'button', class: 'quick', onclick: () => set(of()) }, say(key)) }));
  const show = () => {
    number.textContent = String(value); slide.max = String(most); slide.value = String(value); slide.style.setProperty('--at', `${most > 1 ? ((value - 1) / (most - 1)) * 100 : 100}%`);
    less.disabled = value <= 1; more.disabled = value >= most; slide.disabled = most < 2;
    // Two words for the same number are one too many; the later one says more.
    quick.forEach((q, i) => { const same = quick.slice(i + 1).some(o => o.of() === q.of()); q.b.hidden = same; q.b.setAttribute('aria-pressed', String(q.of() === value)); });
  };
  const set = (to: number) => { const next = Math.max(1, Math.min(most, Math.round(to))); if (next === value) return; value = next; show(); change(value); };
  slide.addEventListener('input', () => set(Number(slide.value)), { signal });
  return {
    root: h('div', { class: 'stepper', role: 'group', 'aria-label': say('people.howMany') }, h('div', { class: 'stepper-row' }, less, number, more, slide), h('div', { class: 'quicks' }, ...quick.map(q => q.b))),
    get value() { return value; },
    of(m, v) { most = Math.max(1, m); value = Math.max(1, Math.min(most, v)); show(); },
  };
}
