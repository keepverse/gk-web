import { elementOf, h, halves, rim, sheet, svg, type Say } from '#kit';
import { bandage, homeOf, iconOf, inkOf, portraitOf } from '#art';
import { besides, borneBy, things } from '#band';
import type { ActorView, BattleView, Choices, ContentId, Fact, SkillChoice, TurnView } from '#port';
import { bodyOf, placeOf, standing } from '#board';
import type { HudLayer } from '../layers.ts';

/** The key of each skill in the hand, from left to right. */
export const KEYS = '1234567890-';

export interface HudActions { choose(skill: ContentId): void; /** Takes the last move back. */ back(): void; hold(): void; end(): void; /** Over the rim, alive. */ flee(): void; /** Puts down what it bears. */ down(): void; /** The pointer rests on that, or goes away. */ weigh(on: boolean): void; /** Why one of them cannot be done now. */ why(what: 'leave' | 'down'): Promise<string | null>; leave(): void; /** Whoever acts now decides for themselves. */ auto(): void; /** So do all of them, until the reins are taken again. */ loosen(on: boolean): void; mute(): boolean; faster(): void; skip(): void }

/** How many turns ahead are always shown. */
const NEAR = 17;

/** A fact in words. What has a name of its own begins with it. */
const line = (f: Fact): HTMLElement => {
  const own = f.kind === 'trait' || f.kind === 'carries', [name, means] = own ? halves(f.value) : [f.name, f.value];
  return h('li', null, own || f.kind || f.value.length < 24 ? h('b', null, means ? `${name}: ` : name) : null, means);
};

/** What lies on the edge of the book: the line of turns, one actor's card, the skills as bookmarks. */
export class Hud implements HudLayer {
  readonly #page: HTMLElement;
  readonly #say: Say;
  readonly #do: HudActions;
  readonly #order = h('ol', { class: 'order' });
  readonly #card = h('section', { class: 'card' });
  readonly #hand = h('div', { class: 'hand', role: 'toolbar' });
  readonly #round = h('span', { class: 'round' });
  readonly #title = h('h2', null);
  readonly #twists = h('ul', { class: 'twists' });
  readonly #speed: HTMLButtonElement;
  readonly #end: HTMLButtonElement;
  readonly #hold: HTMLButtonElement;
  readonly #back: HTMLButtonElement;
  readonly #flee: HTMLButtonElement;
  readonly #down: HTMLButtonElement;
  readonly #downTip = h('span', { class: 'down-tip', role: 'tooltip' });
  /** Going was asked about, and not yet answered. */
  #sure = false;
  #told = 0;
  #view: BattleView | null = null;
  #cardKey = '';
  #handKey = '';
  #marks = new Map<ContentId, HTMLButtonElement>();
  readonly #auto: HTMLButtonElement;
  readonly #all: HTMLButtonElement;

  constructor(holder: HTMLElement, say: Say, actions: HudActions, silent: boolean) {
    this.#say = say; this.#do = actions;
    this.#hand.setAttribute('aria-label', say('battle.skills')); this.#order.setAttribute('aria-label', say('battle.order'));
    this.#end = sheet({ tag: 'button', seed: 12, corner: 9, className: 'act end' }, svg(iconOf('mark.end')), say('battle.end')) as HTMLButtonElement;
    this.#hold = sheet({ tag: 'button', seed: 15, corner: 7, className: 'act quiet hold' }, svg(iconOf('mark.hold')), say('battle.hold')) as HTMLButtonElement;
    this.#hold.title = say('battle.holdHint');
    this.#back = sheet({ tag: 'button', seed: 19, corner: 7, className: 'act quiet hold' }, svg(iconOf('mark.back')), say('battle.back')) as HTMLButtonElement;
    this.#back.title = say('battle.backHint'); this.#back.hidden = true;
    this.#back.addEventListener('click', () => this.#do.back());
    this.#flee = sheet({ tag: 'button', seed: 31, corner: 6, className: 'act quiet flee' }, svg(iconOf('mark.leave')), h('b', null)) as HTMLButtonElement;
    this.#flee.append(h('small', { role: 'status' }));
    this.#flee.addEventListener('click', () => this.#leaves());
    this.#flee.addEventListener('blur', () => this.#calm());
    this.#down = sheet({ tag: 'button', seed: 37, corner: 7, className: 'act quiet flee down' }, svg(iconOf('mark.down')), h('b', null, say('battle.down')), h('small', { role: 'status' })) as HTMLButtonElement;
    this.#down.append(this.#downTip); this.#down.hidden = true;
    // It costs the whole turn, so the first touch only shows what comes of it.
    let touch = false, shown = 0;
    this.#down.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; });
    this.#down.addEventListener('click', () => {
      const may = this.#down.getAttribute('aria-disabled') === 'false', hide = () => { clearTimeout(shown); shown = 0; this.#down.classList.remove('shown'); this.#do.weigh(false); };
      if (may && touch && !shown) { this.#down.classList.add('shown'); this.#do.weigh(true); shown = window.setTimeout(hide, 4200); return; }
      if (shown) hide();
      if (may) this.#do.down(); else void this.#do.why('down').then(why => this.#asks(this.#down, why ?? ''));
    });
    for (const on of ['pointerenter', 'focus'] as const) this.#down.addEventListener(on, () => { if (on !== 'focus' || this.#down.matches(':focus-visible')) this.#do.weigh(true); });
    for (const off of ['pointerleave', 'blur'] as const) this.#down.addEventListener(off, () => { if (!shown) this.#do.weigh(false); });
    this.#end.addEventListener('click', () => this.#do.end()); this.#hold.addEventListener('click', () => this.#do.hold());
    const sound = h('button', { class: 'mute', 'aria-label': say('battle.sound'), type: 'button' });
    const hear = (silent: boolean) => { sound.setAttribute('aria-pressed', String(!silent)); sound.replaceChildren(svg(iconOf(silent ? 'mark.silent' : 'mark.sound'))); };
    hear(silent);
    sound.addEventListener('click', () => hear(this.#do.mute()));
    this.#speed = h('button', { class: 'speed', type: 'button' });
    this.#speed.addEventListener('click', () => this.#do.faster());
    this.#auto = h('button', { type: 'button', class: 'let', title: say('battle.autoHint'), onclick: () => this.#do.auto() }, svg(iconOf('mark.rein')), say('battle.auto')) as HTMLButtonElement;
    this.#all = h('button', { type: 'button', class: 'let on', title: say('battle.autoOnHint'), 'aria-label': `${say('battle.auto')} ${say('battle.autoOn')}`, onclick: () => this.#do.loosen(true) }, say('battle.autoOn')) as HTMLButtonElement;
    const reins = sheet({ tag: 'button', seed: 27, corner: 9, className: 'act reins' }, svg(iconOf('mark.rein')), say('battle.reins')); reins.addEventListener('click', () => this.#do.loosen(false));
    const skip = sheet({ tag: 'button', seed: 22, corner: 8, className: 'act quiet skip' }, svg(iconOf('mark.skip')), say('battle.skip'));
    skip.addEventListener('click', () => this.#do.skip());
    this.#page = h('div', { class: 'hud' },
      h('header', { class: 'plaque' }, h('i', { style: `clip-path:${rim(44, 'torn')}` }), h('div', null, this.#title, this.#round), this.#twists),
      h('div', { class: 'line' }, this.#order), h('div', { class: 'corner' }, this.#speed, sound), h('div', { class: 'lets', role: 'group' }, this.#auto, this.#all), h('div', { class: 'taken' }, reins), this.#card,
      h('div', { class: 'shelf' }, this.#hand), h('div', { class: 'choices' }, this.#back, this.#down, this.#flee, this.#hold, this.#end), h('div', { class: 'watch' }, skip));
    holder.append(this.#page);
    // The question stays until it is answered, or something else is pressed.
    for (const press of ['pointerdown', 'keydown'] as const) holder.addEventListener(press, e => { if (this.#sure && !e.composedPath().includes(this.#flee)) this.#calm(); }, true);
  }

  show(view: BattleView): void { this.#view = view; this.#title.textContent = view.title; this.#twists.replaceChildren(...view.twists.map(t => h('li', { tabindex: '0' }, t.name, h('span', { role: 'tooltip' }, t.text)))); this.turn(view.order, view.round); this.inspect(null); }

  turn(order: readonly TurnView[], round: number): void {
    this.#round.textContent = this.#say('battle.round', { n: round, last: this.#view?.lastRound ?? '' });
    const actors = new Map(this.#view?.actors.filter(standing).map(a => [a.id, a]));
    let seenNext = false;
    const ahead = order.filter(t => t.state !== 'done' && actors.has(t.actor)), near = ahead.slice(0, NEAR);
    // A turn somebody will take for itself is told however far off it is.
    const later = ahead.slice(NEAR).filter(t => t.astray && !near.some(n => n.astray && n.actor === t.actor)).slice(0, 3);
    this.#order.replaceChildren(...[...near, ...later].flatMap((t, i) => {
      const a = actors.get(t.actor);
      if (!a) return [];
      const nth = placeOf(a), token = h('li', { class: `token ${a.side} ${t.state} ${t.round}${t.astray ? ' astray' : ''}${later[0] === t ? ' later' : ''}`, style: `--i:${i};--of:${homeOf(a.kind).ink}` }, h('i', { style: `clip-path:${rim(i + a.id.length * 5, 'cut', 7)}` }), h('img', { src: portraitOf(bodyOf(a), a.side), alt: t.astray ? `${a.name}: ${this.#say('battle.astray')}` : a.name }), nth ? h('b', { class: 'nth' }, nth) : null, t.astray ? h('span', { class: 'strays' }, svg(iconOf('mark.astray'))) : null, t.astray ? h('span', { class: 'token-tip', 'aria-hidden': 'true' }, h('b', null, a.name), h('small', null, this.#say('battle.astrayWhy'))) : null, a.bodies.max > 1 ? h('em', null, a.bodies.now) : null);
      if (t.round === 'next' && !seenNext) { seenNext = true; return [h('li', { class: 'fold', 'aria-label': this.#say('battle.next') }), token]; }
      return [token];
    }));
  }

  clear(x: number, y: number): void { const b = this.#card.getBoundingClientRect(); this.#card.classList.toggle('aside', x > b.left && x < b.right && y > b.top && y < b.bottom); }

  pace(speed: number, watching: boolean): void {
    this.#speed.replaceChildren(...Array.from({ length: speed }, () => svg(iconOf('mark.play'))));
    this.#speed.setAttribute('aria-label', this.#say('battle.speed', { n: speed }));
    this.#page.classList.toggle('watching', watching);
  }

  loose(on: boolean): void { this.#page.classList.toggle('loose', on); }

  choose(choices: Choices | null, chosen: ContentId | null, spent: boolean, kept: readonly string[]): void {
    this.#end.classList.toggle('call', spent); this.#end.classList.toggle('kept', kept.includes('end')); this.#hold.classList.toggle('kept', kept.includes('hold'));
    this.#auto.disabled = !choices; this.#auto.classList.toggle('kept', kept.includes('auto'));
    this.#end.disabled = !choices; this.#hold.disabled = !choices?.canHold; this.#back.hidden = !choices?.canTakeBack;
    this.#flee.disabled = !choices; this.#flee.setAttribute('aria-disabled', String(!choices?.canLeave)); if (!choices) this.#calm();
    this.#bears(choices, kept.includes('down'));
    this.#page.classList.toggle('waiting', !choices);
    if (!choices) { for (const b of this.#marks.values()) b.disabled = true; return; }
    // It is one stack that goes, not the whole legion, and that is said before the press.
    this.#flee.querySelector('b')!.textContent = this.#say('battle.leave', { name: this.#view?.actors.find(a => a.id === choices.actor)?.name ?? '' });
    // A bookmark is made anew only when the skill itself has changed, so a press is never cut in half by a redraw.
    const key = JSON.stringify(choices.skills.map(s => [s.id, s.ready, s.blocked, s.cooldown, s.open, s.reach, s.tags]));
    if (key !== this.#handKey) {
      this.#handKey = key;
      const count = choices.skills.reduce((n, s) => n + (s.open ? 1 : 0.4), 0);
      this.#hand.style.setProperty('--count', String(count)); this.#hand.classList.toggle('many', count > 7);
      this.#marks = new Map(choices.skills.map((s, i) => [s.id, this.#mark(s, i)]));
      this.#hand.replaceChildren(...this.#marks.values());
    }
    for (const [id, b] of this.#marks) { b.disabled = false; b.classList.toggle('picked', id === chosen); b.setAttribute('aria-pressed', String(id === chosen)); b.classList.toggle('kept', kept.includes(id)); }
  }

  /** Going over the rim cannot be taken back: the first press asks, the second goes. When it is too far, it says so. */
  #leaves(): void {
    if (this.#sure) { this.#calm(); this.#do.flee(); return; }
    const ready = this.#flee.getAttribute('aria-disabled') === 'false';
    if (ready) { this.#calm(); this.#sure = true; this.#says(this.#flee, this.#say('battle.leaveSure')); return; }
    void this.#do.why('leave').then(why => { clearTimeout(this.#told); this.#told = this.#asks(this.#flee, why ?? ''); });
  }
  /** A button that says something for a while instead of doing it. */
  #asks(button: HTMLButtonElement, text: string): number { this.#says(button, text); return window.setTimeout(() => button.classList.remove('asks'), 3600); }
  #says(button: HTMLButtonElement, text: string): void { button.querySelector('small')!.textContent = text; button.classList.add('asks'); }
  /** Who bears something may put it down: the button says what it is rid of, and what becomes of the pack. */
  #bears(choices: Choices | null, kept: boolean): void {
    const a = this.#view?.actors.find(x => x.id === choices?.actor), b = this.#down;
    b.hidden = !a?.carries; b.disabled = !choices; b.classList.toggle('kept', kept);
    if (!a?.carries || !choices) return;
    const { level, goods } = borneBy(a.facts), rule = this.#view?.words['packs'];
    b.setAttribute('aria-disabled', String(!choices.canPutDown)); b.classList.toggle('weighs', !!level);
    this.#downTip.replaceChildren(things(goods.slice(0, 5)), level ? h('span', null, h('b', null, `${level.name}: `), level.value) : '', h('span', null, this.#say('battle.downHint')), rule ? h('small', null, rule.text) : '');
  }
  #calm(): void { clearTimeout(this.#told); this.#sure = false; this.#flee.classList.remove('asks'); }

  #mark(s: SkillChoice, i: number): HTMLButtonElement {
    const el = elementOf(s.tags), reach = s.reach ? this.#say(s.reach === 1 ? 'battle.reachOne' : 'battle.reach', { n: s.reach }) : '';
    const button = h('button', { type: 'button', class: `mark ${!s.open ? 'shut ' : ''}${s.slot.toLowerCase()}${s.cooldown ? ' resting' : ''}`, style: `--el:${el.ink};--el-deep:${el.deep};--n:${i}`, 'aria-label': `${s.name}. ${s.text} ${reach && `${reach}. `}${s.blocked ?? ''}`, 'aria-disabled': String(!s.ready) },
      h('i', { class: 'mark-back' }), h('i', { class: 'mark-face', style: `clip-path:${rim(i * 3 + 5, 'cut', 10)}` }),
      h('span', { class: 'mark-disc' }, svg(iconOf(s.id, s.tags))), h('span', { class: 'mark-name' }, s.name), h('kbd', null, KEYS[i] ?? ''), s.reach ? h('span', { class: 'mark-reach', 'aria-hidden': 'true' }, svg(iconOf('mark.reach')), s.reach) : null,
      s.cooldown ? h('span', { class: 'mark-rest' }, s.cooldown) : null,
      h('span', { class: 'mark-tip', role: 'tooltip' }, h('b', null, s.name), h('span', null, s.text), reach ? h('span', { class: 'mark-far' }, reach) : null, s.blocked ? h('small', null, s.cooldown ? this.#say('battle.cooldown', { n: s.cooldown }) : s.blocked) : null));
    button.addEventListener('click', () => this.#do.choose(s.id));
    return button;
  }

  refuse(skill: ContentId): void {
    const b = this.#marks.get(skill);
    if (!b) return;
    b.classList.remove('told'); void b.offsetWidth; b.classList.add('told');
    setTimeout(() => b.classList.remove('told'), 1900);
  }

  inspect(actor: ActorView | null): void {
    const view = this.#view, a = actor ?? view?.actors.find(x => x.id === (view.choices?.actor ?? view.order.find(t => t.state === 'active')?.actor)) ?? null;
    if (!a) { this.#card.replaceChildren(); this.#cardKey = ''; return; }
    const key = JSON.stringify(a);
    if (key === this.#cardKey) return;
    // What is on its back is told in pictures.
    const pack = borneBy(a.facts).goods, wound = a.facts.find(f => f.kind === 'wounds'), facts = besides(a.facts).filter(f => f !== wound);
    this.#cardKey = key;
    this.#card.className = `card ${a.side}${this.#card.classList.contains('aside') ? ' aside' : ''}`;
    this.#card.replaceChildren(
      h('i', { class: 'card-back', style: `clip-path:${rim(a.id.length + 60, 'torn')}` }), h('i', { class: 'card-face', style: `clip-path:${rim(a.id.length + 20, 'cut', 14)}` }),
      h('div', { class: 'card-bust' }, h('img', { src: portraitOf(bodyOf(a), a.side), alt: '' })),
      h('div', { class: 'card-on' }, h('h3', { style: `--of:${homeOf(a.kind).ink}` }, placeOf(a) ? h('b', { class: 'card-nth' }, placeOf(a)) : null, a.name),
        h('div', { class: 'card-bar', role: 'img', 'aria-label': this.#say('battle.health', { now: a.hp.now, max: a.hp.max }) }, h('b', { style: `width:${(a.hp.now / a.hp.max) * 100}%` }), h('span', null, `${a.hp.now} / ${a.hp.max}`)),
        wound ? h('p', { class: 'card-wound' }, svg(bandage(1)), h('b', null, wound.name), ` ${wound.value}`) : null,
        h('ul', { class: 'card-numbers' }, ...facts.filter(f => f.value.length <= 4).map(f => h('li', null, h('b', null, f.value), h('span', null, f.name)))), pack.length ? h('p', { class: 'card-pack' }, things(pack.slice(0, 5))) : a.down ? h('p', { class: 'card-pack' }, svg(iconOf('mark.down')), this.#say('battle.isDown')) : null,
        a.control < 100 ? h('div', { class: `card-will${a.control < 90 ? '' : ' little'}` }, svg(iconOf('mark.rein')), h('b', null, this.#say('battle.obeys', { n: Math.round(a.control) })), h('small', null, this.#say('battle.tugName')), h('span', { class: 'card-tug', role: 'img', 'aria-label': this.#say('battle.tug', { n: Math.round(a.tug) }), title: this.#say('battle.tug', { n: Math.round(a.tug) }) }, h('i', { style: `width:${Math.min(100, a.tug)}%` }))) : null,
        h('ul', { class: 'card-facts' }, ...facts.filter(f => f.value.length > 4).map(line)),
        a.statuses.length ? h('div', { class: 'card-status' }, ...a.statuses.map(s => h('span', { class: 'badge', style: `--ink-here:${inkOf(s.id)}` }, svg(iconOf(s.id)), h('em', null, s.stacks)))) : null));
  }

  end(result: 'won' | 'lost'): void {
    this.#page.classList.add('over');
    const button = sheet({ tag: 'button', seed: 3, corner: 10, className: 'act' }, this.#say(result === 'won' ? 'battle.turnPage' : 'battle.retry'));
    button.addEventListener('click', () => this.#do.leave());
    // Whoever was still pressing to skip must not turn the page by it.
    (button as HTMLButtonElement).disabled = true;
    setTimeout(() => { (button as HTMLButtonElement).disabled = false; button.focus({ preventScroll: true }); }, 1100);
    const end = h('div', { class: `ending ${result}`, role: 'dialog', 'aria-label': this.#say(`battle.${result}`) },
      h('div', { class: 'ending-rays', 'aria-hidden': 'true' }), h('div', { class: 'ending-scroll' }, h('i', { class: 'under', style: `clip-path:${rim(71, 'torn')}` }), h('i', { style: `clip-path:${rim(70, 'torn')}` }), h('h1', null, this.#say(`battle.${result}`))), button);
    this.#page.append(end);
  }

  dispose(): void { this.#page.remove(); }
}
