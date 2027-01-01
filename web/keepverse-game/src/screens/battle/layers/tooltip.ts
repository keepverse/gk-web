import { iconOf, inkOf } from '#art';
import { h, rim, svg, type Say } from '#kit';
import type { BattlePreview } from '#port';
import type { Stage } from '#stage';
import { Vector3 } from 'three';
import type { Spot, TooltipLayer } from '../layers.ts';

/** The exact result of the choice under the pointer, one paper slip per actor it touches. */
export class Tooltip implements TooltipLayer {
  readonly #page = h('div', { class: 'slips', 'aria-live': 'polite' });
  readonly #stage: Stage;
  readonly #spots: ReadonlyMap<string, Spot>;
  readonly #say: Say;
  #slips: { root: HTMLElement; actor: string }[] = [];

  constructor(holder: HTMLElement, stage: Stage, spots: ReadonlyMap<string, Spot>, say: Say) { this.#stage = stage; this.#spots = spots; this.#say = say; holder.append(this.#page); }

  preview(preview: BattlePreview | null): void {
    this.#slips = (preview?.outcomes ?? []).map((o, i) => {
      const lost = o.hp.before - o.hp.after, bodies = o.bodies.before - o.bodies.after;
      const root = h('div', { class: `slip${o.falls ? ' deadly' : ''}` },
        h('i', { style: `clip-path:${rim(i * 7 + 3, 'torn')}` }),
        h('div', { class: 'slip-on' },
          lost ? h('strong', null, `\u2212${lost}`) : null,
          lost ? h('span', { class: 'slip-left' }, `${o.hp.before} \u2192 ${o.hp.after}`) : null,
          o.falls ? h('span', { class: 'slip-note fall' }, svg(iconOf('mark.falls')), this.#say('battle.falls')) : bodies > 0 ? h('span', { class: 'slip-note fall' }, svg(iconOf('mark.falls')), this.#say('battle.bodies', { n: bodies })) : null,
          ...o.notes.map(n => h('span', { class: 'slip-note' }, n)),
          ...o.statuses.map(s => h('span', { class: 'badge', style: `--ink-here:${inkOf(s.id)}` }, svg(iconOf(s.id))))));
      return { root, actor: o.actor };
    });
    this.#page.replaceChildren(...this.#slips.map(s => s.root));
    this.update();
  }

  update(): void {
    const wide = this.#page.clientWidth;
    for (const { root, actor } of this.#slips) {
      const s = this.#spots.get(actor);
      if (!s) continue;
      const p = this.#stage.project(new Vector3(s.x, s.tall + 0.25, s.z));
      root.style.transform = `translate(${Math.max(90, Math.min(wide - 90, p.x)).toFixed(1)}px, ${Math.max(150, p.y).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  dispose(): void { this.#page.remove(); }
}
