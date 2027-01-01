import { framed, placeOf } from '#art';
import { pictureOfBody } from '#board';
import { chance } from '#kit';
import type { BattleView } from '#port';
import { falls, Tome, Weather, type Stage } from '#stage';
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

  /** Left page: the contract. Right page: a bestiary of those who wait here, a captain before all, in what it wears. */
  async #margins(): Promise<void> {
    const v = this.#view, captains = (a: (typeof v.actors)[number]) => a.rank === 'elite', kinds = new Map(v.actors.filter(a => a.side === 'enemy').sort((a, b) => Number(captains(b)) - Number(captains(a))).map(a => [captains(a) ? a.id : a.kind, a]));
    const beasts = await Promise.all([...kinds.values()].slice(0, 4).map(async a => { const image = new Image(); image.src = framed(pictureOfBody(a), [-30, -70, 580]); await image.decode(); return { a, image }; }));
    const ink = '#4a3550', red = '#9c2b45', gold = '#b98a33';
    this.write((c, side, box) => {
      // The lines follow the edge of the board, as type does around a picture: wide far from its corner, narrow beside it.
      // Nearer to the reader less of the book is in sight, so the outer side comes in as well.
      const begin = box.y + box.h * 0.225, outer = (y: number) => { const inset = 6 + Math.max(0, y - begin) * 0.13; return side < 0 ? box.x + inset : box.x + box.w - inset; }, board = (y: number) => (9.95 - Math.abs(-10.4 + y / 79.6) * 0.577) * 81.3, edge = (y: number) => (side < 0 ? 1024 - board(y) : board(y));
      const line = (y: number) => { const a = side < 0 ? outer(y) : edge(y), b = side < 0 ? edge(y) : outer(y); return { x: a, room: Math.min(430, b - a), right: b }; };
      // The trees at the far end of the book stand on the first lines, so the writing begins below them.
      let y = begin;
      const words = (text: string, font: string, colour: string, high: number, indent = 0, rows = 0) => {
        c.font = font; c.fillStyle = colour; c.textBaseline = 'top'; c.textAlign = side < 0 ? 'left' : 'right';
        let row = '', n = 0;
        const room = () => Math.min(line(y).room, line(y + high).room) - (n < rows ? indent : 0);
        const put = () => { const l = line(y); c.fillText(row, side < 0 ? l.x + (n < rows ? indent : 0) : l.right, y); y += high; n++; row = ''; };
        for (const word of text.split(' ')) { if (row && c.measureText(`${row} ${word}`).width > room()) put(); row = row ? `${row} ${word}` : word; }
        put();
      };
      const rule = () => { const { x, room, right } = line(y), from = side < 0 ? x : right - Math.min(room, 300), to = side < 0 ? x + Math.min(room, 300) : right, half = (from + to) / 2; c.strokeStyle = gold; c.lineWidth = 3; c.beginPath(); c.moveTo(from, y); c.quadraticCurveTo((from + half) / 2, y - 9, half, y); c.quadraticCurveTo((half + to) / 2, y + 9, to, y); c.stroke(); c.fillStyle = red; c.beginPath(); c.arc(half, y, 7, 0, 7); c.fill(); y += 24; };
      const last = box.y + box.h * (side < 0 ? 0.56 : 0.66);
      if (side < 0) {
        const x = outer(y);
        c.fillStyle = red; c.fillRect(x, y, 132, 132); c.strokeStyle = '#e0aa45'; c.lineWidth = 6; c.strokeRect(x + 8, y + 8, 116, 116);
        c.fillStyle = '#f8e7bd'; c.font = '700 124px "Grenze Gotisch"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(v.title[0] ?? 'K', x + 66, y + 71);
        const top = y; y += 6; words(v.title.slice(1), '700 50px "Grenze Gotisch"', ink, 50, 146, 3); y = Math.max(y + 16, top + 158);
        rule();
        for (const t of [v.opening, ...v.twists]) { if (y > last) break; words(t.name, '700 42px "Grenze Gotisch"', red, 43); words(t.text, '500 29px "Alegreya Sans"', ink, 33); y += 18; }
      } else for (const { a, image } of beasts) {
        const tall = Math.min(190, line(y).room * 0.8);
        // Nobody is begun whose name would run under the board.
        c.font = '700 42px "Grenze Gotisch"';
        if (y + tall > last || c.measureText(a.name).width > Math.min(line(y + tall).room, line(y + tall + 43).room)) break;
        c.save(); c.globalAlpha = 0.72; c.globalCompositeOperation = 'multiply'; c.filter = 'sepia(.7) saturate(.75)'; c.drawImage(image, outer(y) - tall, y, tall, tall); c.restore();
        y += tall + 2;
        words(a.name, '700 42px "Grenze Gotisch"', red, 43);
        for (const f of a.facts.filter(f => f.value.length > 24).slice(0, 1)) words(f.value, '500 28px "Alegreya Sans"', ink, 32);
        y += 12; rule();
      }
    });
  }
}
