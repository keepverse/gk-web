import { cuts, flat, line, picture, shape } from './draw.ts';

type Dice = () => number;

/** Where a people comes from: what stands around them, and the inks that say so at a glance. */
export interface HomeArt {
  grounds: readonly string[];
  ink: string; pale: string; deep: string;
  /** One printed mark of that land. */
  mark: (dice: Dice, x: number, y: number) => string;
}

const homes: Record<string, HomeArt> = {
  'species.korrin': { grounds: ['ground.stone', 'ground.stone'], ink: '#7d869b', pale: '#c5cad5', deep: '#4a5166', mark: (d, x, y) => shape(`M${x - 24} ${y + 10}L${x - 18 + d() * 6} ${y - 12}L${x + 8} ${y - 18}L${x + 26} ${y - 2}L${x + 18} ${y + 14}Z`, d() < 0.5 ? '#99a1b3' : '#aeb5c4', 4, '#4a5166') },
  'species.ashling': { grounds: ['ground.ember', 'ground.ember'], ink: '#d9531f', pale: '#ffbf73', deep: '#3a1d28', mark: (d, x, y) => { const k = d() * 14; return line(`M${x - 30} ${y + k}L${x - 8} ${y - 8}L${x + 6} ${y + 12}L${x + 30} ${y - k}M${x - 8} ${y - 8}L${x - 2} ${y - 30}`, '#ff8a2b', 6) + line(`M${x - 8} ${y - 8}L${x + 6} ${y + 12}L${x + 20} ${y + 3}`, '#ffe08a', 2.5); } },
  'species.fenner': { grounds: ['ground.brush', 'ground.water'], ink: '#4f8a4a', pale: '#b9d489', deep: '#1f5a66', mark: (d, x, y) => (d() < 0.62 ? line(`M${x - 34} ${y}q9 -10 18 0t18 0t18 0`, '#8fd0d6', 5) : cuts([x - 14, y - 20, x - 3, y + 8], [x + 14, y - 22, x + 3, y + 8], 4, 4, '#b9d489')) },
};
const nowhere: HomeArt = { grounds: ['ground.brush', 'ground.stone'], ink: '#8d7350', pale: '#f2e4c8', deep: '#564d63', mark: (_, x, y) => cuts([x - 10, y - 12, x - 3, y + 6], [x + 10, y - 12, x + 3, y + 6], 3, 3, '#8d7350') };
export const homeOf = (species: string): HomeArt => homes[species] ?? nowhere;

/** A wheel of paper that turns in the page, one slice of land for each species. The first slice is at the near side. */
export function wheel(dice: Dice, lands: readonly HomeArt[]): string {
  const at = (r: number, a: number): [number, number] => [Math.round(500 + Math.sin(a) * r), Math.round(500 + Math.cos(a) * r)];
  const xy = (r: number, a: number) => at(r, a).join(' '), slice = (Math.PI * 2) / lands.length, full = (r: number, fill: string, ink: string, w: number) => `<circle cx="500" cy="500" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`;
  let out = full(492, '#7b2b3c', '#1b1830', 7) + full(470, '#e3a72c', '#1b1830', 4);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; out += line(`M${xy(i % 6 ? 452 : 440, a)}L${xy(466, a)}`, '#6b3410', i % 6 ? 4 : 9); }
  lands.forEach((land, i) => {
    const a = i * slice - slice / 2, b = a + slice;
    out += shape(`M500 500L${xy(434, a)}A434 434 0 0 0 ${xy(434, b)}Z`, land.deep, 6);
    let marks = 0;
    for (let tries = 0; tries < 90 && marks < 20; tries++) { const t = a + 0.16 + dice() * (slice - 0.32), r = 130 + Math.sqrt(dice()) * 270; const [x, y] = at(r, t); out += land.mark(dice, x, y); marks++; }
    out += line(`M${xy(118, a)}L${xy(434, a)}`, '#fbf1da', 12) + line(`M${xy(118, a)}L${xy(434, a)}`, '#b98a33', 4);
  });
  return picture(1000, 1000, out, full(112, '#fbf1da', '#1b1830', 6), full(92, 'none', '#b98a33', 5), flat('M500 420L518 482L580 500L518 518L500 580L482 518L420 500L482 482Z', '#a52a48'), full(16, '#e3a72c', '#1b1830', 5));
}
