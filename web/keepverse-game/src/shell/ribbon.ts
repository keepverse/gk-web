import { iconOf } from '#art';
import { colour, h, svg } from '#kit';

const css = `
:host { all: initial; position: absolute; left: 0; top: 50%; z-index: 3; }
button { all: unset; box-sizing: border-box; display: flex; align-items: center; justify-content: flex-end; width: 58px; height: 44px; margin: -22px 0 0 -26px; padding-right: 13px; cursor: pointer; color: ${colour.goldLight}; --cut: transparent;
  background: linear-gradient(#a52a48, #5c1230); clip-path: polygon(0 12%, 100% 12%, 80% 50%, 100% 88%, 0 88%); opacity: .72; transition: transform .22s cubic-bezier(.2,1.6,.4,1), opacity .2s; }
button:hover, button:focus-visible { transform: translateX(16px); opacity: 1; } button:focus-visible { background: ${colour.goldDeep}; }
svg { width: 17px; height: 17px; margin-right: 5px; } button[aria-pressed=false] { color: #c9a3ae; opacity: .5; } button[aria-pressed=false] svg { opacity: .45; }
@media (prefers-reduced-motion: reduce) { button { transition: none; } }`;

/** The bookmark at the left edge of every page: it switches the music. */
export function ribbon(label: string, on: boolean, change: (on: boolean) => void): { root: HTMLElement; toggle: () => void } {
  const root = h('div', null), shade = root.attachShadow({ mode: 'open' });
  const button = h('button', { type: 'button', 'aria-label': label, title: label, 'aria-pressed': String(on) }, svg(iconOf('mark.music')));
  const toggle = () => { on = !on; button.setAttribute('aria-pressed', String(on)); change(on); };
  button.addEventListener('click', toggle);
  shade.append(h('style', null, css), button);
  return { root, toggle };
}
