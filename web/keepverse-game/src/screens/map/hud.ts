import { storesStrip } from '#band';
import { goodPicture, iconOf, landSign, portraitOf, type LandSign } from '#art';
import { h, rim, sheet, svg, type Say } from '#kit';
import type { GoodView, LandLegion, MapView, StoresView } from '#port';
import { idle } from './chart.ts';
import { url } from './subject.ts';

/** Where somebody is on the way to, in words; what the way round costs, when that is why they stopped; whether they can go on today. */
export interface Way { to: string | null; round: number | null; now: boolean }

export interface HudActions { find(legion: string): void; creep(legion: string, on: boolean): void; halt(legion: string): void; end(): void; camp(): void; rise(by: number): void; whole(): void; skip(): void; open(page: 'hero' | 'tree' | 'compendium' | 'quests'): void; /** The same order again. */ again(legion: string): void; /** What the night would make of the stores. */ tonightTakes(): Promise<StoresView | null> }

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
  readonly #sky = h('span', { class: 'sky' });
  readonly #legions = h('ul', { class: 'legions' });
  readonly #bag: HTMLElement;
  readonly #camp: HTMLButtonElement;
  readonly #end: HTMLButtonElement;
  /** What is still undone, or who walks on tonight. */
  readonly #tonight = h('small', null);
  readonly #news = h('ul', { class: 'news', role: 'status' });
  readonly #whole: HTMLButtonElement;
  #drawn = '';
  /** Food, water and freshness, under the day. */
  readonly #stores = h('div', { class: 'stores-at' });
  /** What the night takes of them, shown while its button is pointed at. */
  readonly #night = h('div', { class: 'night-takes', id: 'night-takes', role: 'tooltip' });
  #now: StoresView | null = null;
  #asked = 0;

  constructor(holder: HTMLElement, map: MapView, say: Say, actions: HudActions) {
    this.#say = say; this.#do = actions;
    this.#legions.setAttribute('aria-label', say('map.legions'));
    this.#bag = h('ul', { class: 'bag', 'aria-label': say('map.bag') });
    this.#camp = sheet({ tag: 'button', seed: 15, corner: 7, className: 'act quiet to-camp' }, svg(landSign('camp')), h('span', null), key('C')) as HTMLButtonElement;
    this.#camp.addEventListener('click', () => actions.camp());
    this.#end = sheet({ tag: 'button', seed: 12, corner: 9, className: 'act end' }, svg(landSign('night')), h('span', null, say('map.end'), this.#tonight), key('E')) as HTMLButtonElement;
    this.#end.addEventListener('click', () => { this.#hush(); actions.end(); });
    this.#end.setAttribute('aria-describedby', 'night-takes');
    const foretell = () => {
      const turn = ++this.#asked;
      if (this.#end.getAttribute('aria-disabled') === 'true') return;
      void actions.tonightTakes().then(then => {
        if (turn !== this.#asked || !then || !this.#now) return;
        this.#night.replaceChildren(h('b', null, say('map.tonight')), storesStrip(this.#now, say, { then }));
        this.#night.classList.add('on');
      });
    };
    this.#end.addEventListener('pointerenter', foretell);
    this.#end.addEventListener('focus', () => { if (this.#end.matches(':focus-visible')) foretell(); });
    this.#end.addEventListener('pointerleave', () => this.#hush());
    this.#end.addEventListener('blur', () => this.#hush());
    this.#whole = tool('page', say('map.whole'), () => actions.whole());
    const skip = sheet({ tag: 'button', seed: 22, corner: 8, className: 'act quiet skip' }, svg(iconOf('mark.skip')), h('span', null, say('map.skip')));
    skip.addEventListener('click', () => actions.skip());
    this.column = h('div', { class: 'column' }, h('header', { class: 'plaque' }, h('i', { style: `clip-path:${rim(44, 'torn')}` }), h('div', null, h('h2', { title: map.text }, map.name), this.#day, this.#sky, this.#stores)), this.#legions);
    this.#page = h('div', { class: 'hud' }, this.column,
      h('div', { class: 'corner' }, h('div', { class: 'top' }, this.#bag, h('div', { class: 'heights', role: 'group' }, tool('rise', say('map.lower'), () => actions.rise(-0.2)), tool('sink', say('map.higher'), () => actions.rise(0.2)), this.#whole)), this.#news),
      h('div', { class: 'choices' }, this.#night, this.#camp, this.#end), h('div', { class: 'watch' }, skip));
    holder.append(this.#page);
  }

  /** The stores as they are; `was` is how they were before a night that is over, and they count down from it. */
  stores(now: StoresView, was: StoresView | null): void {
    if (this.#now && !was && JSON.stringify(now) === JSON.stringify(this.#now)) return;
    this.#now = now; this.#hush();
    this.#stores.replaceChildren(storesStrip(now, this.#say, { was }));
  }
  #hush(): void { this.#asked++; this.#night.classList.remove('on'); }

  /** `ways`: for who is on the way or has stopped on it, where to and how it goes on. */
  show(map: MapView, ways: ReadonlyMap<string, Way>): void {
    this.#day.replaceChildren(svg(landSign('day')), this.#say('map.day', { n: map.day }));
    const { now, since, changes } = map.sky, turns = changes === null ? null : this.#say(changes === 1 ? 'map.turnsOne' : 'map.turns', { n: changes });
    this.#sky.replaceChildren(svg(landSign(now)), [this.#say(since === 1 ? `map.${now}` : `map.${now}For`, { n: since }), turns].filter(Boolean).join(', '));
    this.#sky.title = [this.#say(`map.${now}Hint`), ...(turns ? [] : [this.#say('map.turnsNone')])].join(' ');
    const key = JSON.stringify([map.legions, map.costs, map.hero.points, map.hero.nodes, [...ways]]);
    if (key !== this.#drawn) {
      // What a key had chosen stays chosen when its row is written anew.
      const root = this.#legions.getRootNode() as ShadowRoot, held = [...this.#legions.querySelectorAll('button')].indexOf(root.activeElement as HTMLButtonElement);
      this.#drawn = key; this.#legions.replaceChildren(...map.legions.map(l => this.#legion(l, map, ways.get(l.id) ?? null)));
      if (held >= 0) this.#legions.querySelectorAll('button')[held]?.focus({ preventScroll: true });
    }
    const waiting = idle(map), [first] = waiting, home = map.legions.some(l => l.atCamp);
    const walker = map.legions.find(l => l.goal), to = walker && ways.get(walker.id)?.to;
    this.#tonight.textContent = waiting.length > 1 ? this.#say('map.undoneMany', { n: waiting.length }) : first ? this.#say('map.undone', { name: first.name, n: first.effort.now }) : walker ? this.#say(to ? 'map.walksOnTo' : 'map.walksOn', { name: walker.name, where: to ?? '' }) : '';
    this.#end.classList.toggle('call', !first);
    this.#camp.querySelector('span')!.textContent = this.#say(home ? 'map.enterCamp' : 'map.showCamp');
    this.#camp.classList.toggle('quiet', !home);
    this.#goods(map.goods);
  }

  #goods(goods: readonly GoodView[]): void {
    this.#bag.hidden = !goods.length;
    this.#bag.replaceChildren(...goods.map(g => h('li', { title: g.text, 'aria-label': this.#say('map.gives', { n: g.have, name: g.name }) }, h('img', { src: url(goodPicture(g.id)), alt: '' }), h('b', null, g.have))));
  }

  #legion(l: LandLegion, map: MapView, way: Way | null): HTMLElement {
    const say = this.#say, { now, max } = l.effort, order = say(l.goal ? (way?.to ? 'map.onWayTo' : 'map.onWay') : way ? (way.to ? 'map.heldTo' : 'map.held') : l.atCamp ? 'map.atCamp' : 'map.noOrder', { where: way?.to ?? '' }), round = way?.round ?? null;
    const left = say('map.effortOf', { n: now, max });
    const creep = h('button', { type: 'button', class: 'creep', 'aria-pressed': String(l.creeps), 'aria-describedby': 'creeping', onclick: () => this.#do.creep(l.id, !l.creeps) }, svg(landSign('creep')), say('map.creep'), !l.creeps && map.costs.crouch ? h('span', { class: 'price', 'aria-label': say('map.effort', { n: map.costs.crouch }) }, svg(landSign('effort')), map.costs.crouch) : null, key('S'));
    // The book's own pages belong to the hero, who leads the first.
    const pages = l === map.legions[0] ? h('div', { class: 'pages' }, ...([['hero', 'hero', 'map.hero', map.hero.points, 'P'], ['tree', 'tree', 'map.tree', map.hero.nodes, 'T'], ['compendium', 'book', 'map.book', 0, 'B'], ['quests', 'told', 'map.asked', 0, 'Q']] as const).map(([page, sign, name, n, k]) => h('button', { type: 'button', onclick: () => this.#do.open(page) }, svg(landSign(sign)), say(name), n ? h('em', null, n) : null, key(k)))) : null;
    return h('li', { class: `legion${l.goal ? ' going' : way ? ' held' : ''}` }, h('i', { class: 'row-back', style: `clip-path:${rim(l.id.length + 3, 'torn')}` }), h('i', { class: 'row-face', style: `clip-path:${rim(l.id.length + 9, 'cut', 9)}` }),
      h('button', { type: 'button', class: 'who', 'aria-label': `${say('map.find', { name: l.name })}. ${left}. ${order}`, onclick: () => this.#do.find(l.id) },
        h('img', { src: portraitOf(l.species, 'warband'), alt: '' }), h('b', null, l.name), h('span', { class: 'troops' }, l.stacks.map(s => `${s.bodies} ${s.name}`).join(', '))),
      h('div', { class: 'effort', role: 'img', 'aria-label': left }, svg(landSign('effort')), h('span', { class: 'pips', style: `--of:${max}` }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < now ? 'left' : '' }))), h('b', null, now)),
      h('div', { class: 'order' }, h('span', null, order), way?.now || l.goal ? h('button', { type: 'button', class: 'again', onclick: () => this.#do.again(l.id) }, svg(landSign('again')), say(round !== null ? 'map.goRound' : way?.now ? 'map.goOn' : 'map.onward'), round === null ? null : h('span', { class: 'price' }, svg(landSign('effort')), round), key('O')) : null, l.goal ? h('button', { type: 'button', class: 'halt', onclick: () => this.#do.halt(l.id) }, svg(landSign('halt')), say('map.halt'), key('H')) : null, h('span', { class: 'tipped' }, creep, h('span', { class: 'tip', role: 'tooltip', id: 'creeping' }, say('map.creepHint', { n: map.costs.creep, crouch: map.costs.crouch }), ' ', say(l.noticedAt > 1 ? 'map.creepNoticed' : l.noticedAt ? 'map.creepNoticedOne' : 'map.creepNoticedNone', { n: l.noticedAt })))), pages);
  }

  /** At most four lines about what has just happened, what matters most first. Each leads to its place, and they stay until the next order. */
  tell(lines: readonly { text: string; show: (() => void) | null; first?: boolean }[]): void {
    this.#news.replaceChildren(...[...lines].sort((a, b) => Number(!!b.first) - Number(!!a.first)).slice(0, 4).map((l, i) => h('li', { style: `--i:${i}` }, h('i', { style: `clip-path:${rim(l.text.length + i, 'torn')}` }), l.show ? h('button', { type: 'button', onclick: l.show }, l.text) : h('span', null, l.text))));
  }
  height(whole: boolean): void { this.#whole.setAttribute('aria-pressed', String(whole)); }
  playing(on: boolean): void { if (on) this.#hush(); this.#page.classList.toggle('watching', on); for (const b of [this.#end, this.#camp]) b.setAttribute('aria-disabled', String(on)); }
  /** What lies over the page. */
  edges(): Element[] { return [...this.#page.querySelectorAll('.plaque, .legion, .bag:not([hidden]), .heights, .news > li, .choices > button')]; }
  /** What is free at the right side, between the notes and the choices of the day, in CSS pixels. */
  get right(): { top: number; low: number } { const at = (part: string) => this.#page.querySelector(part)!.getBoundingClientRect(), y = this.#page.getBoundingClientRect().top; return { top: at('.corner').bottom - y, low: at('.choices').top - y }; }
  /** Where things fly that go into the bag. */
  bagAt(): { x: number; y: number } { const b = this.#page.querySelector('.corner')!.getBoundingClientRect(); return { x: b.left + 30, y: b.top + 30 }; }
  dispose(): void { this.#page.remove(); }
}
