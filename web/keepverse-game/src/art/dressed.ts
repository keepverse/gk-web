import { cuts, dot, flat, line, part, plainInks, shape, type Inks } from './draw.ts';
import { armed, figureOf, framed, inksOf, type Place } from './figures.ts';
import { lookOf, type Thing } from './items.ts';

/** What a hero has on. Anything with a base will do. */
export interface Outfit { Weapon?: Thing | null; Armour?: Thing | null; Charm?: Thing | null; /** How badly they are hurt, from 1: linen around the body. */ wound?: number }

/** Linen around the body: one turn for a scratch, more and redder for what is worse. */
const wrapped = (tier: number): string => `<g>${[[-16, 0], [20, 26], [-52, -24]].slice(0, Math.min(3, tier)).map(([turn, y]) => `<g transform="rotate(${turn})">${shape(`M-62 ${y! - 13}L60 ${y! - 16}L62 ${y! + 11}L-60 ${y! + 14}Z`, '#fbf1da', 5) + line(`M-38 ${y! - 13}L-33 ${y! + 12}M-4 ${y! - 14}L0 ${y! + 12}M28 ${y! - 15}L32 ${y! + 11}`, '#b9a98a', 3.5)}</g>`).join('')}${flat('M-18 -6C-10 -18 14 -16 20 -2C16 14 -12 14 -20 6Z', '#a52a48')}${tier > 1 ? flat('M6 10C12 8 16 26 10 36C4 28 2 16 6 10Z', '#a52a48') : ''}</g>`;
/** Steel goes over the body only; the widow's coat darkens everything. */
const steel = (c: Inks): Inks => ({ ...c, cloth: c.metal, deep: c.metalDeep, paper: '#8d9aa8' });
const mourning = (c: Inks): Inks => ({ ...c, gold: '#ea4f24', ...(c === plainInks ? { cloth: '#4a3a72', deep: '#241d3d', paper: '#d8cbe8' } : { cloth: '#6a2050', deep: '#2b0c26', paper: '#ecc9d6' }) });

type Worn = (c: Inks) => string;
const pauldron: Worn = c => shape('M-52 20C-64 -28 -18 -58 24 -46C52 -38 62 -10 52 16C22 2 -18 4 -52 20Z', c.metal) + flat('M-52 20C-18 4 22 2 52 16L53 2C20 -12 -22 -10 -56 4Z', c.metalDeep)
  + shape('M-46 18C-16 4 20 4 48 16L40 40C18 28 -10 30 -34 42Z', c.metal, 5) + cuts([-36, -24, -40, 2], [30, -34, 36, -8], 7, 3.6, c.metalDeep) + line('M-46 -6C-40 -30 -14 -42 10 -42', c.paper, 5) + dot(-38, 26, 4, c.gold) + dot(40, 22, 4, c.gold);
const pot: Worn = c => line('M-38 -14C-38 -52 38 -52 38 -14', c.ink, 12) + line('M-38 -14C-38 -52 38 -52 38 -14', c.metalDeep, 5) + shape('M-40 -14L40 -14C52 24 32 48 0 48C-32 48 -52 24 -40 -14Z', '#3c4357', 5) + flat('M4 -14L40 -14C52 24 32 48 0 48C26 34 28 8 4 -14Z', '#1f2435')
  + flat('M-28 22C-28 2 28 2 28 22C20 40 -20 40 -28 22Z', '#ffc04d') + flat('M-22 26C-18 12 -10 16 -8 8C0 14 2 18 6 8C14 14 20 14 22 26C12 38 -12 38 -22 26Z', c.accent) + line('M-28 22C-28 2 28 2 28 22C20 40 -20 40 -28 22ZM-12 6L-12 36M4 4L4 38M18 8L18 34', c.ink, 4) + shape('M-46 -20L46 -20L46 -6L-46 -6Z', c.metalDeep, 4);
/** Straps across and a pouch on each of them. */
const pouches: Worn = c => line('M-62 -92L44 46M52 -92L-52 46', c.ink, 19) + line('M-62 -92L44 46M52 -92L-52 46', c.wood, 10) + [[-34, 22], [30, 22], [-40, -50], [30, -50]].map(([x, y]) => shape(`M${x! - 22} ${y}L${x! + 22} ${y}L${x! + 20} ${y! + 34}L${x! - 20} ${y! + 34}Z`, '#b98a4e', 5) + shape(`M${x! - 24} ${y! - 4}L${x! + 24} ${y! - 4}L${x! + 20} ${y! + 15}L${x! - 20} ${y! + 15}Z`, '#8a5f30', 4) + dot(x!, y! + 9, 4, c.gold)).join('');
/** Two of them, slung; the pails knock together behind. */
const slungYokes: Worn = c => `<g transform="rotate(-62)">${[-26, 10].map((y, i) => shape(`M-116 ${y + 16}C-84 ${y - 4} -44 ${y - 10} -20 ${y - 8}C-12 ${y + 14} 20 ${y + 14} 28 ${y - 8}C52 ${y - 10} 92 ${y - 4} 124 ${y + 16}L120 ${y + 34}C88 ${y + 20} 60 ${y + 16} 40 ${y + 20}C20 ${y + 40} -12 ${y + 40} -32 ${y + 20}C-52 ${y + 16} -80 ${y + 20} -112 ${y + 34}Z`, i ? '#b9814a' : c.wood, 5.5) + cuts([-96, y + 14, -40, y + 2], [-96, y + 24, -40, y + 12], 2, 3, '#5b3b22')).join('')}</g>` + shape('M-78 58L-22 58L-28 112L-72 112Z', '#b07a45', 5) + line('M-76 76L-24 76M-73 96L-27 96', c.gold, 5) + line('M-50 22L-70 58M-50 22L-30 58', c.ink, 4);
const backDrum: Worn = c => `<g transform="rotate(-16)">${shape('M-56 -62L50 -62L46 52C26 74 -32 74 -52 52Z', c.cloth) + flat('M0 -62L50 -62L46 52C34 68 14 70 4 70C14 40 14 -20 0 -62Z', c.deep) + line('M-50 -36L-32 46L-14 -32L2 54L18 -32L34 46L48 -36', c.ink, 8) + line('M-50 -36L-32 46L-14 -32L2 54L18 -32L34 46L48 -36', c.paper, 3.6) + shape('M-54 40C-30 62 26 62 48 40L46 56C24 78 -30 78 -52 56Z', c.gold, 5) + shape('M-60 -66C-60 -92 56 -92 56 -66L54 -44C30 -26 -34 -26 -58 -44Z', c.gold, 5) + shape('M-50 -68C-50 -82 46 -82 46 -68C46 -52 -50 -52 -50 -68Z', c.paper, 4)}</g>`;
const beltLens: Worn = c => line('M-6 -40C-10 -26 -2 -20 0 -12', c.gold, 5) + line('M14 20L36 46', c.ink, 17) + line('M14 20L36 46', c.wood, 8) + dot(0, 0, 33, c.ink) + dot(0, 0, 27, c.gold) + dot(0, 0, 19, c.ink) + dot(0, 0, 16, '#cdeef8') + flat('M-15 6L11 -12L15 -4L-10 13Z', c.accent) + flat('M-12 -3A13 13 0 0 1 2 -14L-3 -5Z', '#ffffff');
const backBanner: Worn = c => line('M34 150L-34 -300', c.ink, 15) + line('M34 150L-34 -300', c.wood, 7) + shape('M-46 -300L-36 -336L-22 -302Z', c.gold, 5) + line('M-150 -262L32 -288', c.ink, 12) + line('M-150 -262L32 -288', c.gold, 5)
  + `<path d="M-142 -258L20 -282C30 -210 18 -160 32 -96L8 -116L-4 -76L-28 -112L-48 -66L-70 -104L-94 -62L-108 -100L-138 -78C-126 -140 -152 -190 -142 -258ZM-58 -240C-74 -236 -82 -226 -80 -212C-80 -202 -74 -196 -68 -192C-88 -184 -98 -168 -96 -146L-84 -144L-82 -112L-52 -116L-48 -148L-32 -152C-36 -176 -44 -188 -56 -194C-48 -202 -44 -210 -46 -220C-48 -232 -52 -238 -58 -240Z" fill="#8f2440" fill-rule="evenodd" stroke="${c.ink}" stroke-width="6" stroke-linejoin="round"/>`
  + cuts([-128, -232, -126, -140], [-104, -240, -106, -160], 4, 4.4, '#5c1230', 4) + cuts([-16, -252, -8, -150], [8, -260, 12, -170], 3, 4.4, '#5c1230', 4);

interface Part { name: string; pin: readonly [number, number]; z: number; body: string }
const split = (picture: string): { head: string; parts: Part[] } => {
  const at = [...picture.matchAll(/<g data-part="([^"]+)" data-pin="([^,]+),([^"]+)" data-z="([^"]+)">/g)];
  return {
    head: picture.slice(0, at[0]?.index ?? picture.length),
    parts: at.map((m, i) => ({ name: m[1]!, pin: [Number(m[2]), Number(m[3])], z: Number(m[4]), body: picture.slice(m.index + m[0].length, at[i + 1]?.index ?? picture.lastIndexOf('</svg>')).replace(/<\/g>$/, '') })),
  };
};

/** The parts of a dressed hero or captain as separate pictures with one frame. The stage cuts each once, whatever else changes. */
export function dressedParts(species: string, outfit: Outfit, side: 'warband' | 'enemy' = 'warband'): { name: string; picture: string }[] {
  const weapon = outfit.Weapon ? lookOf(outfit.Weapon) : null, armour = outfit.Armour ? lookOf(outfit.Armour) : null, charm = outfit.Charm ? lookOf(outfit.Charm) : null;
  const art = figureOf(heldBy({ kind: species, weapon, worn: outfit })), own = inksOf(side), inks = armour === 'unique.widows-kettle' ? mourning(own) : own;
  const { head, parts } = split(art.draw(inks));
  const plated = armour === 'base.plate' ? split(art.draw(steel(own))).parts : null, { wears } = art, clothes = plated ? wears.plate : armour ? wears.coat : undefined;
  const at = ([x, y, size]: readonly [number, number, number, ...unknown[]], worn: Worn) => `<g transform="translate(${x} ${y}) scale(${size})">${worn(own)}</g>`;
  for (const p of parts) {
    if (plated && p.name === 'body') p.body = plated.find(q => q.name === p.name)!.body;
    if (plated && wears.pauldron !== null && (p.name === 'arm' || p.name === 'bow')) p.body += at([p.pin[0] - 8, p.pin[1] + 2, 0.86], pauldron);
    if (clothes && p.name === 'body') p.body += clothes(inks);
  }
  const [x, y] = parts.find(p => p.name === 'body')?.pin ?? [210, 350];
  if (outfit.wound) { const body = parts.find(p => p.name === 'body'), [wx, wy, size] = wears.pot ?? [x + 14, y - 56, 0.86, 0]; if (body) body.body += at([wx, wy, size * 1.1], () => wrapped(outfit.wound!)); }
  const extra = (name: string, place: Place, worn: Worn) => parts.push({ name, pin: [x, y], z: place[3], body: at(place, worn) });
  if (armour === 'unique.widows-kettle') extra('pot', wears.pot ?? [x + 22, y - 66, 0.86, 0.6], pot);
  if (armour === 'base.pack-coat') extra('pot', [x, y - 62, 0.82, 0.6], pouches);
  if (charm === 'base.yokes') extra('charm', wears.drum ?? [x - 104, y - 84, 1, -2.6], slungYokes);
  if (charm === 'base.drum') extra('charm', wears.drum ?? [x - 128, y - 62, 1, -2.6], backDrum);
  if (charm === 'base.lens') extra('charm', wears.lens ?? [x + 42, y - 16, 1, 0.8], beltLens);
  if (charm === 'unique.the-empty-banner') extra('charm', wears.banner ?? [x - 84, y - 24, 1, -2.8], backBanner);
  return parts.map(p => ({ name: p.name, picture: `${head}${part(p.name, p.pin, p.z, p.body)}</svg>` }));
}

/** The same in one picture. */
export function dressed(species: string, outfit: Outfit, side: 'warband' | 'enemy' = 'warband'): string {
  const parts = dressedParts(species, outfit, side).map(p => ({ ...split(p.picture).parts[0]!, head: split(p.picture).head }));
  return parts[0]!.head + [...parts].sort((a, b) => a.z - b.z).map(p => part(p.name, p.pin, p.z, p.body)).join('') + '</svg>';
}

/** What is known of someone on a page that shows more than a figure: the kind, the weapon and, for one who has gear, all it wears. */
export interface Known { kind: string; weapon: string | null; worn?: Outfit | null }
/** The kind with what it holds, as `figureOf` reads it. */
export const heldBy = ({ kind, weapon, worn }: Known): string => (worn ? armed(kind, worn.Weapon ? lookOf(worn.Weapon) : null) : weapon ? armed(kind, weapon) : kind);
/** The figure of anyone, dressed in what is known. */
export const figurePicture = (who: Known, side: 'warband' | 'enemy' = 'warband'): string => (who.worn ? dressed(who.kind, who.worn, side) : figureOf(heldBy(who)).draw(inksOf(side)));

const wholes = new Map<string, string>();
/** All of somebody, in everything they wear, as an image address. */
export function wholePicture(kind: string, worn: Outfit | null): string {
  const key = `${kind} ${worn?.wound ?? 0} ${(['Weapon', 'Armour', 'Charm'] as const).map(s => worn?.[s]?.fabled ?? worn?.[s]?.base ?? '').join()}`;
  let url = wholes.get(key);
  if (!url) wholes.set(key, (url = framed(dressed(kind, worn ?? {}), figureOf(kind).whole ?? [-30, -70, 580])));
  return url;
}
