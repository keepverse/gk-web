import { goodPicture, iconOf, landSign, portraitOf, type LandSign } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { GoodView, LegionView, MapView } from '#port';
import { idle } from './chart.ts';

export interface HudActions { find(legion: string): void; creep(legion: string, on: boolean): void; halt(legion: string): void; end(): void; camp(): void; rise(by: number): void; whole(): void; skip(): void; open(page: 'hero' | 'tree' | 'compendium'): void }

export const url = (markup: string): string => `data:image/svg+xml,${encodeURIComponent(markup)}`;
const key = (name: string) => h('kbd', { 'aria-hidden': 'true' }, name);
const tool = (sign: LandSign, label: string, press: () => void) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: press }, svg(landSign(sign)));

/** What lies around the page: the day, the player's legions, the bag, and the end of the day. */
export class Hud {
  readonly #say: Say;
  readonly #do: HudActions;
  readonly #page: HTMLElement;
  /** The day and the legions, at the upper left. */
  readonly column: HTMLElement;
  readonly #day = h('span', { class: 'day' });
  readonly #legions = h('ul', { class: 'legions' });
  readonly #bag: HTMLElement;
  readonly #camp: HTMLButtonElement;
  readonly #end: HTMLButtonElement;
  readonly #undone = h('button', { type: 'button', class: 'undone' });
  readonly #news = h('ul', { class: 'news', role: 'status' });
  readonly #whole: HTMLButtonElement;
  #next: string | null = null;
  #drawn = '';

  constructor(holder: HTMLElement, map: MapView, say: Say, actions: HudActions) {
    this.#say = say; this.#do = actions;
    this.#legions.setAttribute('aria-label', say('map.legions'));
    this.#bag = h('ul', { class: 'bag', 'aria-label': say('map.bag') });
    this.#camp = sheet({ tag: 'button', seed: 15, corner: 7, className: 'act quiet to-camp' }, svg(landSign('camp')), h('span', null), key('C')) as HTMLButtonElement;
    this.#camp.addEventListener('click', () => actions.camp());
    this.#end = sheet({ tag: 'button', seed: 12, corner: 9, className: 'act end' }, svg(landSign('night')), h('span', null, say('map.end')), key('E')) as HTMLButtonElement;
    this.#end.addEventListener('click', () => actions.end());
    this.#undone.addEventListener('click', () => { if (this.#next) actions.find(this.#next); });
    this.#whole = tool('page', say('map.whole'), () => actions.whole());
    const skip = sheet({ tag: 'button', seed: 22, corner: 8, className: 'act quiet skip' }, svg(iconOf('mark.skip')), h('span', null, say('map.skip')));
    skip.addEventListener('click', () => actions.skip());
    this.column = h('div', { class: 'column' }, h('header', { class: 'plaque' }, h('i', { style: `clip-path:${rim(44, 'torn')}` }), h('div', null, h('h2', { title: map.text }, map.name), this.#day)), this.#legions);
    this.#page = h('div', { class: 'hud' }, this.column,
      h('div', { class: 'corner' }, this.#bag, h('div', { class: 'heights', role: 'group' }, tool('rise', say('map.lower'), () => actions.rise(-0.2)), tool('sink', say('map.higher'), () => actions.rise(0.2)), this.#whole)),
      this.#news, h('div', { class: 'choices' }, this.#undone, this.#camp, this.#end), h('div', { class: 'watch' }, skip));
    holder.append(this.#page);
  }

  show(map: MapView): void {
    this.#day.replaceChildren(svg(landSign('day')), this.#say('map.day', { n: map.day }));
    const key = JSON.stringify([map.legions, map.costs, map.hero.points, map.hero.nodes]);
    if (key !== this.#drawn) {
      // What a key had chosen stays chosen when its row is written anew.
      const root = this.#legions.getRootNode() as ShadowRoot, held = [...this.#legions.querySelectorAll('button')].indexOf(root.activeElement as HTMLButtonElement);
      this.#drawn = key; this.#legions.replaceChildren(...map.legions.map(l => this.#legion(l, map)));
      if (held >= 0) this.#legions.querySelectorAll('button')[held]?.focus({ preventScroll: true });
    }
    const waiting = idle(map), [first] = waiting, home = map.legions.some(l => l.atCamp);
    this.#next = first?.id ?? null;
    this.#undone.hidden = !first;
    if (first) this.#undone.textContent = waiting.length > 1 ? this.#say('map.undoneMany', { n: waiting.length }) : this.#say('map.undone', { name: first.name, n: first.effort.now });
    this.#end.classList.toggle('call', !first);
    this.#camp.querySelector('span')!.textContent = this.#say(home ? 'map.enterCamp' : 'map.showCamp');
    this.#camp.classList.toggle('quiet', !home);
    this.#goods(map.goods);
  }

  #goods(goods: readonly GoodView[]): void {
    this.#bag.hidden = !goods.length;
    this.#bag.replaceChildren(...goods.map(g => h('li', { title: g.text, 'aria-label': this.#say('map.gives', { n: g.have, name: g.name }) }, h('img', { src: url(goodPicture(g.id)), alt: '' }), h('b', null, g.have))));
  }

  #legion(l: LegionView, map: MapView): HTMLElement {
    const say = this.#say, { now, max } = l.effort, order = l.goal ? 'map.onWay' : l.atCamp ? 'map.atCamp' : 'map.noOrder';
    const left = say('map.effortOf', { n: now, max });
    const creep = h('button', { type: 'button', class: 'creep', 'aria-pressed': String(l.creeps), title: say('map.creepHint', { n: map.costs.creep, crouch: map.costs.crouch }), onclick: () => this.#do.creep(l.id, !l.creeps) }, svg(landSign('creep')), say('map.creep'), !l.creeps && map.costs.crouch ? h('span', { class: 'price', 'aria-label': say('map.effort', { n: map.costs.crouch }) }, svg(landSign('effort')), map.costs.crouch) : null, key('S'));
    // The book's own pages belong to the hero, who leads the first.
    const pages = l === map.legions[0] ? h('div', { class: 'pages' }, ...([['hero', 'hero', 'map.hero', map.hero.points, '1'], ['tree', 'tree', 'map.tree', map.hero.nodes, '2'], ['compendium', 'book', 'map.book', 0, '3']] as const).map(([page, sign, name, n, k]) => h('button', { type: 'button', onclick: () => this.#do.open(page) }, svg(landSign(sign)), say(name), n ? h('em', null, n) : null, key(k)))) : null;
    return h('li', { class: `legion${l.goal ? ' going' : ''}` }, h('i', { class: 'row-back', style: `clip-path:${rim(l.id.length + 3, 'torn')}` }), h('i', { class: 'row-face', style: `clip-path:${rim(l.id.length + 9, 'cut', 9)}` }),
      h('button', { type: 'button', class: 'who', 'aria-label': `${say('map.find', { name: l.name })}. ${left}. ${say(order)}`, onclick: () => this.#do.find(l.id) },
        h('img', { src: portraitOf(l.species, 'warband'), alt: '' }), h('b', null, l.name), h('span', { class: 'troops' }, l.stacks.map(s => `${s.bodies} ${s.name}`).join(', '))),
      h('div', { class: 'effort', role: 'img', 'aria-label': left }, svg(landSign('effort')), h('span', { class: 'pips', style: `--of:${max}` }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < now ? 'left' : '' }))), h('b', null, now)),
      h('div', { class: 'order' }, h('span', null, say(order)), l.goal ? h('button', { type: 'button', class: 'halt', onclick: () => this.#do.halt(l.id) }, svg(landSign('halt')), say('map.halt'), key('H')) : null, creep), pages);
  }

  /** At most three lines about what has just happened. Each leads to its place, and they stay until the next order. */
  tell(lines: readonly { text: string; show: (() => void) | null }[]): void {
    this.#news.replaceChildren(...lines.slice(0, 3).map((l, i) => h('li', { style: `--i:${i}` }, h('i', { style: `clip-path:${rim(l.text.length + i, 'torn')}` }), l.show ? h('button', { type: 'button', onclick: l.show }, l.text) : h('span', null, l.text))));
  }
  height(whole: boolean): void { this.#whole.setAttribute('aria-pressed', String(whole)); }
  playing(on: boolean): void { this.#page.classList.toggle('watching', on); for (const b of [this.#end, this.#camp]) b.disabled = on; }
  /** Where things fly that go into the bag. */
  bagAt(): { x: number; y: number } { const b = this.#page.querySelector('.corner')!.getBoundingClientRect(); return { x: b.left + 30, y: b.top + 30 }; }
  dispose(): void { this.#page.remove(); }
}
