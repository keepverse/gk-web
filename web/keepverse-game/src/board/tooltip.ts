import { iconOf, inkOf, portraitOf } from '#art';
import { elementOf, h, rim, svg, type Say } from '#kit';
import type { BattlePreview, Word } from '#port';
import type { Stage } from '#stage';
import { Vector3 } from 'three';
import { bodyOf } from './body.ts';
import type { Captive, Reach, Spot, TooltipLayer } from './layers.ts';
import { part } from './boxes.ts';

/** The exact result of the choice under the pointer, one paper slip per actor it touches. */
export class Tooltip implements TooltipLayer {
  readonly #page = h('div', { class: 'slips', 'aria-live': 'polite' });
  readonly #word = h('div', { class: 'meaning' });
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #say: Say;
  #slips: { root: HTMLElement; actor: string; w: number; h: number }[] = [];

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>, say: Say) { this.#stage = stage; this.#spots = spots; this.#say = say; holder.append(this.#page, this.#word); }

  preview(preview: BattlePreview | null, captives: readonly Captive[] = [], perIll = 0): void {
    const many = (preview?.outcomes.length ?? 0) > 2;
    this.#slips = (preview?.outcomes ?? []).map((o, i) => {
      const lost = o.hp.before - o.hp.after, bodies = o.bodies.before - o.bodies.after, taken = captives.find(c => c.actor === o.actor && c.bound);
      const root = h('div', { class: `slip${o.falls ? ' deadly' : ''}${lost < 0 ? ' mending' : ''}` },
        h('i', { style: `clip-path:${rim(i * 7 + 3, 'torn')}` }),
        h('div', { class: 'slip-on' },
          lost ? h('strong', null, lost > 0 ? `\u2212${lost}` : `+${-lost}`) : null,
          lost && !many ? h('span', { class: 'slip-left' }, `${o.hp.before} \u2192 ${o.hp.after}`) : null,
          o.falls ? h('span', { class: 'slip-note fall' }, svg(iconOf('mark.falls')), this.#say('battle.falls')) : bodies > 0 ? h('span', { class: 'slip-note fall' }, svg(iconOf('mark.falls')), String(bodies)) : null,
          ...o.statuses.map(s => h('span', { class: 'badge', style: `--ink-here:${inkOf(s.id)}` }, svg(iconOf(s.id)), s.stacks > 1 ? h('em', null, s.stacks) : null)),
          ...o.notes.map(n => h('span', { class: 'slip-note' }, n)),
          taken ? h('span', { class: 'slip-seal' }, svg(iconOf('mark.sealed')), this.#say(o.falls ? 'battle.taken' : 'battle.ifFalls', { n: taken.chance })) : null,
          taken && !o.falls && perIll ? h('span', { class: 'slip-note ills' }, this.#say('battle.perIll', { n: perIll })) : null));
      return { root, actor: o.actor, w: 0, h: 0 };
    });
    this.#page.replaceChildren(...this.#slips.map(s => s.root));
    for (const s of this.#slips) { s.w = s.root.offsetWidth; s.h = s.root.offsetHeight; }
    this.update();
  }

  explain(at: { x: number; y: number } | null, words: readonly Word[], why: string | null = null, reach: readonly Reach[] | null = null): void {
    this.#word.classList.toggle('on', !!at);
    if (!at) return;
    const most = 4, whom = reach && h('div', { class: 'reaches' }, h('b', null, this.#say(reach.length ? 'battle.fromThere' : 'battle.fromThereNobody')),
      ...reach.slice(0, most).map(r => h('p', null, h('img', { src: portraitOf(bodyOf(r.who), r.who.side), alt: '' }), h('span', null, r.who.name), ...r.by.map(s => h('i', { class: 'badge', style: `--ink-here:${elementOf(s.tags).ink}`, title: s.name }, svg(iconOf(s.id, s.tags)), h('small', { class: 'sr' }, s.name))))), reach.length > most ? h('p', null, this.#say('people.andMore', { n: reach.length - most })) : null);
    this.#word.replaceChildren(...(why ? [h('strong', null, svg(iconOf('mark.no')), why)] : []), ...(whom ? [whom] : []), ...words.flatMap(w => [h('b', null, w.name), h('span', null, w.text)]));
    this.#word.style.transform = `translate(${Math.max(140, Math.min(this.#page.clientWidth - 140, at.x))}px, ${Math.min(at.y, this.#page.clientHeight - this.#word.offsetHeight - 110)}px) translate(-50%, 0)`;
  }

  update(): void {
    const wide = this.#page.clientWidth, boxes = this.#slips.flatMap(s => {
      const spot = this.#spots.get(s.actor);
      if (!spot) return [];
      const p = this.#stage.project(new Vector3(spot.x, spot.tall + 0.2, spot.z));
      return [{ x: Math.max(s.w / 2 + 6, Math.min(wide - s.w / 2 - 6, p.x)), y: p.y - s.h, w: s.w, h: s.h, root: s.root }];
    });
    // At the far end of the field they lie over the line of turns, so that they hide nobody, and never over each other.
    const laid = part(boxes, -1, 4), low = Math.max(0, 8 - Math.min(...laid.map(b => b.y)));
    for (const b of laid) b.root.style.transform = `translate(${b.x.toFixed(1)}px, ${(b.y + low).toFixed(1)}px) translate(-50%, 0)`;
  }
  dispose(): void { this.#page.remove(); this.#word.remove(); }
}
