import { pictureOf, placeOf } from '#art';
import { chance } from '#kit';
import type { BattleView } from '#port';
import { compass, falls, Tome, Weather, type Stage } from '#stage';
import type { WorldLayer } from '../layers.ts';

/** The book, and the land, hour and weather of this contract standing behind the field. The margins tell who is met here. */
export class World extends Tome implements WorldLayer {
  readonly #view: BattleView;
  readonly #stage: Stage;
  #weather: Weather | null = null;

  constructor(stage: Stage, view: BattleView) { super(stage.clock); this.#stage = stage; this.#view = view; }

  async load(): Promise<void> {
    const { mood, sky, pieces } = placeOf(this.#view.title, chance);
    this.#stage.mood(mood);
    this.candle = mood.candle;
    const fall = falls[sky];
    if (fall) { this.#weather = new Weather(fall, this.#stage.clock.calm); this.root.add(this.#weather.root); }
    await Promise.all([this.furnish(pieces), this.#margins()]);
  }

  override update(dt: number, now: number): void { super.update(dt, now); this.#weather?.update(dt, now); }
  dispose(): void { this.#weather?.dispose(); }

  /** Left page: the contract. Right page: a bestiary of those who wait here. */
  async #margins(): Promise<void> {
    const v = this.#view, kinds = new Map(v.actors.filter(a => a.side === 'enemy').map(a => [a.kind, a]));
    const beasts = await Promise.all([...kinds.values()].slice(0, 4).map(async a => { const image = new Image(); image.src = pictureOf(a.kind, 'enemy'); await image.decode(); return { a, image }; }));
    const ink = '#4a3550', red = '#9c2b45', gold = '#b98a33', column = 372;
    this.write((c, side, box) => {
      const x = side < 0 ? box.x + 8 : box.x + box.w - column - 8;
      let y = box.y + 20;
      const words = (text: string, font: string, colour: string, line: number, indent = 0, rows = 0) => {
        c.font = font; c.fillStyle = colour; c.textAlign = 'left'; c.textBaseline = 'top';
        let row = '', n = 0;
        const put = (last: boolean) => { const shift = n < rows ? indent : 0, parts = row.split(' '), gaps = parts.length - 1, room = column - shift - c.measureText(row).width; c.wordSpacing = !last && gaps > 0 && room < 90 ? `${room / gaps}px` : '0px'; c.fillText(row, x + shift, y); c.wordSpacing = '0px'; y += line; n++; row = ''; };
        for (const word of text.split(' ')) { const next = row ? `${row} ${word}` : word; if (c.measureText(next).width > column - (n < rows ? indent : 0)) put(false); row = row ? `${row} ${word}` : word; }
        put(true);
      };
      const rule = (at: number) => { c.strokeStyle = gold; c.lineWidth = 3; c.beginPath(); c.moveTo(x, at); c.bezierCurveTo(x + 90, at - 12, x + column / 2 - 30, at + 12, x + column / 2, at); c.bezierCurveTo(x + column / 2 + 30, at - 12, x + column - 90, at + 12, x + column, at); c.stroke(); c.fillStyle = red; c.beginPath(); c.arc(x + column / 2, at, 8, 0, 7); c.fill(); };
      if (side < 0) {
        const first = v.title[0] ?? 'K';
        c.fillStyle = red; c.fillRect(x, y, 148, 148); c.strokeStyle = '#e0aa45'; c.lineWidth = 6; c.strokeRect(x + 9, y + 9, 130, 130);
        c.fillStyle = '#f8e7bd'; c.font = '700 138px "Grenze Gotisch"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(first, x + 74, y + 80);
        y += 12; words(v.title.slice(1), '700 52px "Grenze Gotisch"', ink, 54, 162, 3); y = Math.max(y + 24, box.y + 200);
        rule(y); y += 34;
        for (const t of v.twists) { words(t.name, '700 44px "Grenze Gotisch"', red, 46); words(t.text, '500 31px "Alegreya Sans"', ink, 36); y += 22; }
        compass(c, x + 168, box.y + box.h * 0.56, 168);
        y = box.y + box.h * 0.72;
        for (const a of v.actors.filter(a => a.side === 'warband')) { words(a.name, '700 44px "Grenze Gotisch"', ink, 46); const long = a.facts.filter(f => f.value.length > 24)[0]; if (long) words(long.value, '500 31px "Alegreya Sans"', ink, 36); y += 20; }
      } else {
        for (const { a, image } of beasts) {
          const tall = Math.min(260, (box.h - 60) / beasts.length - 130);
          c.save(); c.globalAlpha = 0.72; c.globalCompositeOperation = 'multiply'; c.filter = 'sepia(.7) saturate(.75)'; c.drawImage(image, x + column / 2 - tall / 2, y, tall, tall); c.restore();
          y += tall + 4;
          words(a.name, '700 46px "Grenze Gotisch"', red, 48);
          for (const f of a.facts.filter(f => f.value.length > 24).slice(0, 1)) words(f.value, '500 31px "Alegreya Sans"', ink, 36);
          y += 14; rule(y); y += 26;
        }
      }
    });
  }
}
