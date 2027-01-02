import { cuts, dot, flat, line, picture, plainInks as c, rimmed, shape, type Inks } from './draw.ts';
import { figureOf } from './figures.ts';

/** What a whole stack can be given, 240 x 240: a thing that reads when it is no larger than a button on a coat. */
const ink = c.ink, red = '#b22f4d';
const coat = 'M80 38L104 26C112 48 128 48 136 26L160 38L218 84L190 122L170 108L182 214L58 214L70 108L50 122L22 84Z';
const flame = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${shape('M0 -62C28 -26 40 -4 34 20C28 44 -28 44 -34 20C-40 -2 -22 -12 -16 -30C-8 -18 -2 -14 2 -18C8 -30 4 -46 0 -62Z', c.accent, 8)}${flat('M2 -8C16 8 20 18 14 28C6 38 -14 34 -14 20C-14 8 -2 6 2 -8Z', '#ffcf4d')}</g>`;
const sword = (turn: number) => `<g transform="rotate(${turn} 120 130)">${shape('M120 14L138 40L134 160L106 160L102 40Z', c.metal, 8)}${flat('M120 20L134 42L130 156L120 156Z', c.metalDeep)}${shape('M78 160L162 160L156 180L84 180Z', c.gold, 7)}${shape('M108 180L132 180L130 214L110 214Z', c.wood, 7)}${dot(120, 222, 13, ink)}${dot(120, 222, 8, c.gold)}</g>`;
const targe = (x: number, y: number, k: number, fill: string, dark: string) => `<g transform="translate(${x} ${y}) scale(${k})">${shape('M-70 -80L0 -96L70 -80C72 -10 52 52 0 90C-52 52 -72 -10 -70 -80Z', fill, 9)}${flat('M0 -90L64 -76C64 -12 46 44 0 80Z', dark)}</g>`;
const shoe = (x: number, y: number) => shape(`M${x} ${y}C${x + 6} ${y - 30} ${x + 30} ${y - 40} ${x + 52} ${y - 30}C${x + 66} ${y - 12} ${x + 108} ${y - 14} ${x + 124} ${y + 10}L${x + 120} ${y + 30}L${x + 2} ${y + 30}Z`, '#b9814a', 8) + flat(`M${x + 2} ${y + 18}L${x + 122} ${y + 18}L${x + 120} ${y + 30}L${x + 2} ${y + 30}Z`, '#6d4128') + line(`M${x + 44} ${y - 22}L${x + 58} ${y - 4}M${x + 58} ${y - 24}L${x + 46} ${y - 2}`, c.paper, 6);

const gear: Record<string, string> = {
  'outfit.broad-heads': line('M120 150L120 222', ink, 30) + line('M120 150L120 222', c.wood, 16) + shape('M120 14C160 58 196 104 204 156L150 134L138 166L102 166L90 134L36 156C44 104 80 58 120 14Z', c.metal, 10) + flat('M120 24C156 64 186 106 196 142L146 124L134 156L120 156Z', c.metalDeep) + line('M120 40L120 152', c.paper, 7),
  'outfit.hooked-heads': line('M108 150L108 222', ink, 30) + line('M108 150L108 222', c.wood, 16) + shape('M104 12C146 40 166 76 156 112C184 110 198 92 192 66C232 96 228 160 176 168C158 170 144 162 134 150L130 172L88 172L86 130C70 92 76 46 104 12Z', c.metal, 10) + flat('M104 26C138 52 152 80 144 118L168 124C190 122 206 108 204 88C218 120 204 154 176 156C156 158 138 140 120 140L104 150Z', c.metalDeep) + line('M104 48L108 130', c.paper, 7),
  'outfit.soaked-wicks': line('M120 128C112 108 130 102 124 84', ink, 14) + flame(124, 70, 1.05) + shape('M46 132L194 132C198 176 182 218 150 224L90 224C58 218 42 176 46 132Z', '#3c4357', 10) + flat('M128 132L194 132C198 176 182 216 152 222C172 196 172 156 128 132Z', '#1f2435') + shape('M34 112L206 112L202 140L38 140Z', c.wood, 9) + shape('M68 138C66 168 84 172 86 156C90 184 112 178 110 138Z', '#1b1830', 6),
  'outfit.quilted-coats': shape(coat, c.cloth, 10) + flat('M136 30L160 40L212 84L190 114L168 100L180 210L124 210L124 48Z', c.deep) + line('M76 92L164 180M110 78L176 144M68 136L134 204M164 92L76 180M130 78L64 144M172 136L106 204', c.paper, 5) + line('M104 30C112 52 128 52 136 30', c.gold, 9),
  'outfit.scale-coats': shape(coat, c.metal, 10) + flat('M136 30L160 40L212 84L190 114L168 100L180 210L124 210L124 48Z', c.metalDeep) + [0, 1, 2, 3].map(r => Array.from({ length: 4 }, (_, i) => line(`M${72 + i * 26 - (r % 2) * 4} ${86 + r * 30}q13 24 26 0`, ink, 6)).join('')).join('') + line('M104 30C112 52 128 52 136 30', c.gold, 9),
  'outfit.wet-hides': shape('M58 32L92 48L120 24L148 48L182 32L190 74L214 96L186 120L196 172L168 166L150 198L120 180L90 198L72 166L44 172L54 120L26 96L50 74Z', '#9c6a3c', 10) + flat('M120 28L146 50L178 38L186 76L208 96L182 118L190 166L166 160L148 190L120 172Z', '#6d4630') + [[86, 96, 1.1], [150, 86, 0.9], [122, 142, 1.4]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${shape('M0 -28C12 -8 20 2 20 13C20 25 11 32 0 32C-11 32 -20 25 -20 13C-20 2 -12 -8 0 -28Z', '#5fb7d8', 7)}${flat('M-11 12C-11 20 -6 24 0 25C-5 18 -6 12 -5 4Z', '#eafaff')}</g>`).join(''),
  'outfit.nailed-boots': shape('M66 22L140 22L138 130C172 142 210 150 220 180L220 196L52 196L58 110Z', c.wood, 10) + flat('M106 24L138 24L136 132C170 144 206 152 216 180L216 192L106 192Z', '#5f3b22') + shape('M46 190L224 190L222 214L48 214Z', '#3c4357', 9) + [66, 96, 126, 156, 186, 208].map(x => dot(x, 218, 9, ink) + dot(x, 217, 5, c.metal)).join('') + line('M74 56L132 56M72 82L132 82', c.gold, 8),
  'outfit.marching-shoes': shoe(84, 88) + shoe(30, 170) + line('M22 66L66 66M14 96L56 96M30 126L62 126', ink, 12),
  'outfit.bone-whistles': line('M58 40C70 8 170 8 182 40C190 66 176 90 158 104', ink, 14) + line('M58 40C70 8 170 8 182 40C190 66 176 90 158 104', red, 7) + `<g transform="rotate(-36 120 140)">${shape('M30 118C18 104 26 86 44 92C52 78 74 84 72 104L72 112L200 112C222 118 222 168 200 174L72 174L72 180C74 200 52 208 44 192C26 198 18 180 30 166C22 152 22 132 30 118Z', '#f4ead2', 10)}${flat('M40 150L196 150C206 152 208 166 198 170L72 170L70 188C60 196 48 190 46 182C34 186 30 176 38 166Z', '#d3b98a')}${[104, 136, 168].map(x => dot(x, 136, 11, ink)).join('')}</g>`,
};
/** The paths, by what they do: several kinds do alike. */
const deeds: Record<string, string> = {
  hold: targe(120, 124, 1.12, c.cloth, c.deep) + [86, 120, 154].map(x => line(`M${x} 208L${x} 66`, ink, 20) + line(`M${x} 208L${x} 66`, c.wood, 9) + shape(`M${x} 14L${x + 18} 54L${x} 72L${x - 18} 54Z`, c.metal, 8)).join(''),
  ward: targe(86, 108, 0.94, c.metal, c.metalDeep) + targe(148, 138, 0.98, c.gold, '#b97a16') + line('M148 104L148 168M118 134L178 134', c.paper, 13),
  hook: line('M44 206L158 82', ink, 28) + line('M44 206L158 82', c.wood, 14) + shape('M208 22L198 96L178 84L168 128L150 90L110 100L146 70L132 52Z', c.metal, 9) + line('M58 190C18 150 44 108 84 130C118 150 90 196 130 212C160 222 192 208 208 178', ink, 16) + line('M58 190C18 150 44 108 84 130C118 150 90 196 130 212C160 222 192 208 208 178', '#d8b36a', 7),
  far: line('M74 20C176 50 206 120 172 172C152 204 116 218 74 224', ink, 30) + line('M74 20C176 50 206 120 172 172C152 204 116 218 74 224', c.wood, 15) + line('M74 20L74 224', ink, 7) + line('M32 122L196 122', ink, 16) + line('M32 122L196 122', c.paper, 7) + shape('M232 122L188 96L196 122L188 148Z', c.metal, 8) + shape('M20 94L62 108L62 136L20 150L34 122Z', c.cloth, 7),
  swift: shape('M30 180C44 96 106 36 210 22C204 66 188 84 164 90C186 98 190 104 188 110C176 128 158 136 138 136C152 144 154 150 150 156C128 180 90 188 60 176L34 212Z', c.paper, 10) + flat('M46 176C88 110 130 72 200 32C196 60 184 76 156 84L176 104C166 120 150 128 128 128L142 150C120 170 90 176 62 166Z', '#d8c9a4') + line('M28 214C70 140 124 84 196 38', ink, 10) + line('M148 204L214 204M166 176L222 176', ink, 12),
  blades: sword(-40) + sword(40),
  storm: shape('M50 118C18 114 16 66 56 64C60 26 118 16 138 46C160 30 196 44 192 74C232 76 232 118 194 120Z', '#8e93b8', 10) + flat('M58 110C90 96 150 100 206 104C204 112 198 116 190 116L54 114Z', '#5d6390') + shape('M130 100L84 166L114 166L92 228L168 142L134 142L162 100Z', '#ffcf4d', 9),
  nest: [[88, 112], [128, 96], [162, 118]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="29" ry="37" fill="#f6ecd2" stroke="${ink}" stroke-width="9"/>`).join('') + shape('M20 128L220 128C206 188 170 214 120 214C70 214 34 188 20 128Z', c.wood, 10) + line('M34 142L100 196M70 138L148 206M118 136L184 190M208 144L150 200M170 136L96 204M122 138L60 186', '#d8b36a', 7),
  charge: [0, 1, 2].map(i => shape(`M46 ${36 + i * 62}L132 ${36 + i * 62}L206 ${74 + i * 62}L132 ${112 + i * 62}L46 ${112 + i * 62}L112 ${74 + i * 62}Z`, ['#ffcf4d', c.accent, red][i]!, 9)).reverse().join(''),
  water: shape('M120 16C160 84 198 124 198 158C198 200 164 226 120 226C76 226 42 200 42 158C42 124 80 84 120 16Z', '#3f9ac4', 10) + flat('M122 34C156 92 186 128 186 158C186 192 160 214 128 216C162 192 162 130 122 34Z', '#1f5a80') + line('M66 160q18 -18 36 0t36 0t36 0', '#eafaff', 10),
  frost: line('M120 20L120 220M33 70L207 170M207 70L33 170', ink, 30) + line('M120 20L120 220M33 70L207 170M207 70L33 170', '#cdeef8', 14) + line('M92 38L120 62L148 38M92 202L120 178L148 202M34 112L68 128L62 166M206 112L172 128L178 166M62 74L68 112L34 128M178 74L172 112L206 128', ink, 9) + dot(120, 120, 20, ink) + dot(120, 120, 12, '#ffffff'),
  mend: shape('M120 214C40 160 18 112 34 74C52 34 100 34 120 72C140 34 188 34 206 74C222 112 200 160 120 214Z', '#e9808b', 10) + flat('M128 80C146 48 184 46 198 78C212 112 192 152 128 198C176 140 172 100 128 80Z', red) + line('M120 90L120 166M82 128L158 128', c.paper, 22),
  flame: flame(120, 150, 1.9) + flame(62, 178, 0.9) + flame(178, 178, 0.9),
  thorn: line('M120 38C176 38 206 76 206 122C206 176 166 206 120 206C70 206 34 174 34 122C34 72 68 38 120 38Z', ink, 30) + line('M120 38C176 38 206 76 206 122C206 176 166 206 120 206C70 206 34 174 34 122C34 72 68 38 120 38Z', '#4f7a45', 15) + ['M108 34L122 6L136 34Z', 'M188 64L224 56L202 88Z', 'M204 144L232 166L198 172Z', 'M134 208L120 236L104 206Z', 'M46 176L16 184L36 150Z', 'M34 96L10 72L46 68Z'].map(d => shape(d, c.paper, 7)).join('') + dot(176, 178, 15, ink) + dot(176, 178, 9, red) + dot(66, 66, 13, ink) + dot(66, 66, 8, red),
  quake: shape('M22 206L46 108L96 138L104 44L138 44L144 130L196 98L218 206Z', '#8a8fa8', 10) + flat('M122 48L136 48L142 134L194 104L214 202L122 202Z', '#565a74') + line('M120 52L108 108L132 132L112 168L128 204', ink, 11) + shape('M40 74L62 46L76 80Z', '#b6bccf', 8) + shape('M172 62L198 40L204 78Z', '#b6bccf', 8) + cuts([56, 150, 60, 190], [84, 168, 88, 196], 3, 5, ink),
};
const paths: Record<string, string> = {
  'path.pikewall': 'hold', 'path.hill-guard': 'hold', 'path.bedrock': 'hold', 'path.shieldbearers': 'ward', 'path.oathkeepers': 'ward', 'path.deep-wards': 'ward', 'path.choir': 'ward', 'path.harpooners': 'hook', 'path.longbows': 'far',
  'path.skirmishers': 'swift', 'path.outriders': 'swift', 'path.reed-walkers': 'swift', 'path.smoke-herd': 'swift', 'path.greatswords': 'blades', 'path.verdict': 'blades', 'path.storm-nest': 'storm', 'path.old-nest': 'nest',
  'path.wedge': 'charge', 'path.avalanche': 'charge', 'path.breakers': 'charge', 'path.drowners': 'water', 'path.ice-singers': 'frost', 'path.almoners': 'mend', 'path.cinder-dancers': 'flame', 'path.hearth-wardens': 'flame', 'path.pyre-herd': 'flame', 'path.furnace': 'flame',
  'path.thicket': 'thorn', 'path.sire': 'quake', 'path.deep-borer': 'quake',
};

const drawn = (id: string): string => { const d = gear[id] ?? deeds[paths[id] ?? '']; if (!d) throw new Error(`nobody has drawn '${id}'`); return d; };
const url = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const badges = new Map<string, string>();
/** A piece of gear or a path as an image address, cut out with its rim. */
export function outfitBadge(id: string): string {
  let address = badges.get(id);
  if (!address) badges.set(id, (address = url(rimmed(picture(260, 260, `<g transform="translate(10 12)">${drawn(id)}</g>`), '#fdf5e3', 8))));
  return address;
}

/** The figure of a kind in other cloth, for the two ways that part before it. */
export function forkPicture(kind: string, side: 0 | 1, inks: Inks): string {
  const art = figureOf(kind), other: Inks = side ? { ...inks, cloth: '#5a63b8', deep: '#2b2f6a', gold: '#d9d3ea', accent: '#8a6ad0', wood: '#5d6c8c' } : { ...inks, cloth: '#c98a2c', deep: '#7a4a14', accent: '#b22f4d' };
  const [x, y, size] = art.whole ?? [-30, -70, 580];
  return url(rimmed(art.draw(other).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${x} ${y} ${size} ${size}" width="420" height="420"`), '#fdf5e3', size > 600 ? 10 : 6));
}
