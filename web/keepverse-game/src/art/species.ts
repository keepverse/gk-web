import { cuts, dot, flat, line, picture, shape } from './draw.ts';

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
  // Barley beside the toll road.
  'species.spearman': { grounds: ['ground.brush'], ink: '#c08a2c', pale: '#f3dc95', deep: '#7a5522', mark: (d, x, y) => { const k = d() * 8 - 4; return line(`M${x} ${y + 24}Q${x + k} ${y} ${x + k} ${y - 20}`, '#d9a93f', 4) + cuts([x + k - 11, y - 26, x + k - 2, y - 14], [x + k - 11, y - 4, x + k - 2, y + 8], 3, 4, '#f3d27a') + cuts([x + k + 11, y - 26, x + k + 2, y - 14], [x + k + 11, y - 4, x + k + 2, y + 8], 3, 4, '#e0ae45'); } },
  // The wood nobody walks through twice.
  'species.bowman': { grounds: ['ground.brush', 'ground.brush'], ink: '#3f7d4f', pale: '#b5d79c', deep: '#173f34', mark: (d, x, y) => shape(`M${x} ${y - 26}L${x + 14} ${y - 4}L${x + 6} ${y - 4}L${x + 18} ${y + 14}L${x + 3} ${y + 14}L${x + 3} ${y + 22}L${x - 3} ${y + 22}L${x - 3} ${y + 14}L${x - 18} ${y + 14}L${x - 6} ${y - 4}L${x - 14} ${y - 4}Z`, d() < 0.5 ? '#3b7a4d' : '#5a9a58', 4, '#0c2a25') },
  // Crags that stand out of the clouds.
  'species.gryphon': { grounds: ['ground.stone'], ink: '#4f8fbd', pale: '#d8eef8', deep: '#79aecb', mark: (d, x, y) => (d() < 0.34 ? shape(`M${x - 22} ${y + 18}L${x - 8} ${y - 12}L${x} ${y}L${x + 10} ${y - 22}L${x + 26} ${y + 18}Z`, '#5d6c8c', 4, '#2b3552') + flat(`M${x + 10} ${y - 22}L${x + 26} ${y + 18}L${x + 8} ${y + 18}Z`, '#3d4868') : shape(`M${x - 30} ${y + 12}C${x - 42} ${y - 4} ${x - 24} ${y - 14} ${x - 15} ${y - 6}C${x - 12} ${y - 24} ${x + 14} ${y - 24} ${x + 15} ${y - 7}C${x + 32} ${y - 12} ${x + 38} ${y + 4} ${x + 28} ${y + 12}Z`, '#f6fbfd', 4, '#4b86a8')) },
  // The paved yard of a town that pays for walls.
  'species.swordsman': { grounds: ['ground.stone'], ink: '#8a6378', pale: '#e3cbd6', deep: '#54405a', mark: (d, x, y) => shape(`M${x - 24} ${y - 12}L${x + 20} ${y - 14}L${x + 23} ${y + 9}L${x - 22} ${y + 12}Z`, d() < 0.5 ? '#86708c' : '#9c869f', 4, '#35263e') },
  // The tilting green.
  'species.lancer': { grounds: ['ground.brush'], ink: '#7ea336', pale: '#dcec9f', deep: '#496f2c', mark: (d, x, y) => (d() < 0.3 ? line(`M${x - 9} ${y + 12}C${x - 24} ${y - 22} ${x + 24} ${y - 22} ${x + 9} ${y + 12}`, '#2c4a1d', 7) : d() < 0.3 ? dot(x - 6, y, 6, '#fffaf0') + dot(x + 6, y, 6, '#fffaf0') + dot(x, y - 7, 6, '#fffaf0') + dot(x, y + 6, 6, '#fffaf0') + dot(x, y, 5, '#e3a72c') : cuts([x - 13, y - 16, x - 3, y + 8], [x + 13, y - 18, x + 3, y + 8], 4, 4, '#9cc353')) },
  // A fen that is already freezing.
  'species.reed-witch': { grounds: ['ground.ice'], ink: '#5f9fb4', pale: '#d6f1f4', deep: '#28566b', mark: (d, x, y) => (d() < 0.55 ? line(`M${x - 18} ${y - 10}L${x + 18} ${y + 10}M${x + 18} ${y - 10}L${x - 18} ${y + 10}M${x} ${y - 20}L${x} ${y + 20}`, '#dff6fa', 4) : line(`M${x - 34} ${y}q9 -10 18 0t18 0t18 0`, '#7cc0d0', 5)) },
  // Roses against the cloister wall, tied up with red thread.
  'species.cleric': { grounds: ['ground.brush'], ink: '#c4546c', pale: '#f8d3d4', deep: '#7a2a44', mark: (d, x, y) => (d() < 0.5 ? dot(x, y, 13, '#3c1226') + dot(x, y, 10, '#e9808b') + line(`M${x - 4} ${y + 2}a5 5 0 1 1 7 2`, '#7a2a44', 3) + flat(`M${x + 10} ${y + 6}q14 0 16 12q-14 2 -16 -12Z`, '#7fa35a') : line(`M${x - 30} ${y + 4}c10 -26 28 -18 22 -2c-6 14 -22 4 -8 -8c14 -12 30 -4 40 4`, '#f2a0a4', 4)) },
  // Brambles over a bank, where nobody cuts them back.
  'species.bramble-boar': { grounds: ['ground.brush', 'ground.water'], ink: '#7c4f8f', pale: '#dcc6dd', deep: '#3a2247', mark: (d, x, y) => (d() < 0.42 ? dot(x, y, 12, '#2a1533') + dot(x - 3, y - 3, 8, '#8d3f74') + dot(x + 5, y + 4, 6, '#8d3f74') + dot(x - 4, y - 5, 2.6, '#f3c7dc') : line(`M${x - 30} ${y + 8}Q${x} ${y - 22} ${x + 30} ${y + 6}`, '#4f7a45', 6) + flat(`M${x - 12} ${y - 8}L${x - 9} ${y - 24}L${x - 2} ${y - 9}ZM${x + 10} ${y - 8}L${x + 18} ${y - 20}L${x + 19} ${y - 3}Z`, '#a9c27d')) },
  // Where it has burnt: grey flakes, and a spark that has not gone out.
  'species.ash-hart': { grounds: ['ground.ash', 'ground.ember'], ink: '#8d6a72', pale: '#e9dfe0', deep: '#3b2f3c', mark: (d, x, y) => (d() < 0.7 ? shape(`M${x - 22} ${y + 6}C${x - 18} ${y - 12} ${x + 12} ${y - 14} ${x + 22} ${y + 2}C${x + 12} ${y + 12} ${x - 12} ${y + 14} ${x - 22} ${y + 6}Z`, d() < 0.5 ? '#b7adb5' : '#d5cdd2', 3.5, '#6d6071') : line(`M${x} ${y + 12}C${x - 14} ${y + 2} ${x - 4} ${y - 10} ${x + 2} ${y - 22}C${x + 14} ${y - 8} ${x + 12} ${y + 8} ${x} ${y + 12}Z`, '#ff8a2b', 5)) },
  // The inside of a hill, where it has gone through.
  'species.quarry-wyrm': { grounds: ['ground.stone', 'ground.stone'], ink: '#6b7092', pale: '#cfd3e0', deep: '#2b2740', mark: (d, x, y) => (d() < 0.6 ? shape(`M${x - 26} ${y + 10}L${x - 22} ${y - 12}L${x - 2} ${y - 20}L${x + 20} ${y - 12}L${x + 28} ${y + 6}L${x + 8} ${y + 16}Z`, d() < 0.5 ? '#7a7f9c' : '#8f94ad', 4, '#1f1b33') + flat(`M${x - 22} ${y - 12}L${x - 2} ${y - 20}L${x + 20} ${y - 12}L${x} ${y - 4}Z`, '#b6bccf') : line(`M${x - 30} ${y + 8}C${x - 16} ${y - 22} ${x + 16} ${y - 22} ${x + 30} ${y + 8}M${x - 16} ${y + 10}C${x - 8} ${y - 8} ${x + 8} ${y - 8} ${x + 16} ${y + 10}`, '#8fa35a', 5)) },
  // What it sleeps on: coins, and the rock it melted.
  'species.mighty-dragon': { grounds: ['ground.ember', 'ground.stone'], ink: '#a8442a', pale: '#f6c98c', deep: '#3a1a1f', mark: (d, x, y) => (d() < 0.72 ? [[-13, 8], [12, 9], [0, -5], [-2, 12]].slice(0, 2 + Math.round(d() * 2)).map(([a, b]) => `<ellipse cx="${x + a!}" cy="${y + b!}" rx="13" ry="8" fill="#e6ab2f" stroke="#5a2a14" stroke-width="3.5"/><ellipse cx="${x + a!}" cy="${y + b! - 2}" rx="7" ry="3.4" fill="#ffe08a"/>`).join('') : line(`M${x - 28} ${y + 6}L${x - 8} ${y - 8}L${x + 8} ${y + 10}L${x + 28} ${y - 6}`, '#ff8a2b', 5)) },
  // The sky it came down from.
  'species.seraph': { grounds: ['ground.ember'], ink: '#8a6bd1', pale: '#f6e3a6', deep: '#3b2c6b', mark: (d, x, y) => { const r = 10 + d() * 12, q = r * 0.24; return flat(`M${x} ${y - r}L${x + q} ${y - q}L${x + r} ${y}L${x + q} ${y + q}L${x} ${y + r}L${x - q} ${y + q}L${x - r} ${y}L${x - q} ${y - q}Z`, d() < 0.6 ? '#f3cf6a' : '#b7a2ee'); } },
};
const nowhere: HomeArt = { grounds: ['ground.brush', 'ground.stone'], ink: '#8d7350', pale: '#f2e4c8', deep: '#564d63', mark: (_, x, y) => cuts([x - 10, y - 12, x - 3, y + 6], [x + 10, y - 12, x + 3, y + 6], 3, 3, '#8d7350') };
export const homeOf = (species: string): HomeArt => homes[species] ?? nowhere;

// ---- a wheel of paper that turns in the page, drawn 1000 wide. Each land is a sheet of its own, so that one can lie open while the others are folded up.
export const WHEEL = { rim: 492, land: 440, hub: 112 } as const;
const round = (r: number, fill: string, ink: string, w: number) => `<circle cx="500" cy="500" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`;
/** The ring around the lands, with its notches. */
export function wheelRim(): string {
  const ring = (r: number) => `M${500 - r} 500A${r} ${r} 0 1 0 ${500 + r} 500A${r} ${r} 0 1 0 ${500 - r} 500Z`, xy = (r: number, a: number) => `${Math.round(500 + Math.sin(a) * r)} ${Math.round(500 + Math.cos(a) * r)}`;
  let notches = '';
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; notches += line(`M${xy(i % 6 ? 454 : 444, a)}L${xy(466, a)}`, '#6b3410', i % 6 ? 4 : 9); }
  return picture(1000, 1000, `<path d="${ring(492)}${ring(434)}" fill="#7b2b3c" fill-rule="evenodd" stroke="#1b1830" stroke-width="7"/><path d="${ring(470)}${ring(434)}" fill="#e3a72c" fill-rule="evenodd" stroke="#1b1830" stroke-width="4"/>`, notches);
}
export const wheelHub = (): string => picture(1000, 1000, round(WHEEL.hub, '#fbf1da', '#1b1830', 6), round(92, 'none', '#b98a33', 5), flat('M500 420L518 482L580 500L518 518L500 580L482 518L420 500L482 482Z', '#a52a48'), round(16, '#e3a72c', '#1b1830', 5));
/** The gilded edge between two lands, from the hub at its top to the rim. */
export const wheelEdge = (): string => picture(20, 340, shape('M3 0L17 0L16 340L4 340Z', '#fbf1da', 4), line('M10 8L10 332', '#b98a33', 4));
/** One land as a sheet, `half` wide to both sides of its middle; the hub is at the middle of its top. */
export function landSheet(dice: Dice, land: HomeArt, half: number): string {
  const r = WHEEL.land, out = [flat(`M0 0L${half * 2} 0L${half * 2} ${r}L0 ${r}Z`, land.deep)];
  // Marks keep apart, like things a hand has set down one by one.
  const set: [number, number][] = [];
  for (let tries = 0; tries < 400 && set.length < 46; tries++) {
    const x = Math.round(dice() * half * 2), y = Math.round(120 + dice() * 290);
    if (Math.hypot(x - half, y) < r - 24 && set.every(([a, b]) => Math.hypot(a - x, b - y) > 62)) { set.push([x, y]); out.push(land.mark(dice, x, y)); }
  }
  return picture(Math.round(half * 2), r, ...out, `<circle cx="${half}" cy="0" r="${r - 14}" fill="none" stroke="${land.pale}" stroke-width="4" stroke-dasharray="26 12"/>`);
}
