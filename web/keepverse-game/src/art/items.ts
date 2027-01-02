import { part, picture, plainInks, rareRim, rimmed, type Inks } from './draw.ts';
import { antlerBrand, ashCloak, moonlitMantle, pinionMantle, quarryMail, starGrip, talonGrip, wyrmMaul } from './items/beasts.ts';
import { bledCoat, brambleCoat, splitRam, tuskRam } from './items/made.ts';
import { emberStaff, glassAnvil, hookAxe, longBow, longQuarrelBolt, loosed, theLongQuarrel, type Layers } from './items/weapons.ts';
import { coat, drum, lens, packCoat, plate, theEmptyBanner, widowsKettle, yokes, type Shown } from './items/worn.ts';

/** What the things in `made.ts` are made of. */

/** What a thing looks like lying on the shelf: 360 x 360. A weapon leans across it; `with` is laid under it. */
const leaning = (weapon: Layers, size: number, drop: number, under?: (c: Inks) => string): Shown => c => {
  const turn = `<g transform="translate(180 180) rotate(34) translate(0 ${drop}) scale(${size})">`;
  return (under ? part('under', [180, 180], -1, `<g transform="translate(180 180) rotate(-12) scale(${size})">${under(c)}</g>`) : '') + weapon(c).map((l, i) => part(`layer${i}`, [180, 180], i * 0.8, turn, l, '</g>')).join('');
};

/** A weapon as it is held: how it is fought with, and its drawing upright around the fist at 0,0. */
export interface Held { way: 'axe' | 'bow' | 'staff'; layers: Layers }
interface ItemArt { shown: Shown; held?: Held }
/** One entry per item. A named item is its own thing, whatever it is made from. */
const items: Record<string, ItemArt> = {
  'base.hook-axe': { shown: leaning(hookAxe, 0.84, 56), held: { way: 'axe', layers: hookAxe } }, 'base.long-bow': { shown: leaning(longBow, 0.72, 0, loosed), held: { way: 'bow', layers: longBow } }, 'base.ember-staff': { shown: leaning(emberStaff, 0.7, 76), held: { way: 'staff', layers: emberStaff } },
  'base.coat': { shown: coat }, 'base.plate': { shown: plate }, 'base.drum': { shown: drum }, 'base.lens': { shown: lens }, 'base.pack-coat': { shown: packCoat }, 'base.yokes': { shown: yokes },
  'base.tusk-ram': { shown: tuskRam }, 'base.split-ram': { shown: splitRam }, 'base.bramble-coat': { shown: brambleCoat }, 'base.bled-coat': { shown: bledCoat },
  'base.pinion-mantle': { shown: pinionMantle }, 'base.moonlit-mantle': { shown: moonlitMantle }, 'base.talon-grip': { shown: talonGrip }, 'base.star-grip': { shown: starGrip }, 'base.antler-brand': { shown: leaning(antlerBrand, 0.72, 66), held: { way: 'axe', layers: antlerBrand } }, 'base.ash-cloak': { shown: ashCloak },
  'base.wyrm-maul': { shown: leaning(wyrmMaul, 0.72, 70), held: { way: 'axe', layers: wyrmMaul } }, 'base.quarry-mail': { shown: quarryMail },
  'unique.glass-anvil': { shown: leaning(glassAnvil, 0.74, 66), held: { way: 'axe', layers: glassAnvil } }, 'unique.the-long-quarrel': { shown: leaning(theLongQuarrel, 0.68, 0, longQuarrelBolt), held: { way: 'bow', layers: theLongQuarrel } },
  'unique.widows-kettle': { shown: widowsKettle }, 'unique.the-empty-banner': { shown: theEmptyBanner },
};
/** What is worn or found. A named item has its own picture, whatever it is made from. */
export interface Thing { base: string; fabled?: string | null | undefined }
/** Another thing in its place would tell the player something that is not so. */
const undrawn = (id: string): never => { throw new Error(`nobody has drawn '${id}'`); };
/** The content id whose picture stands for this item. */
export const lookOf = ({ base, fabled }: Thing): string => (fabled && items[fabled] ? fabled : items[base] ? base : undrawn(base));
/** A weapon in the hand, by its id; null for anything that is not one. */
export const heldOf = (id: string): Held | null => items[id]?.held ?? null;
/** The whole item in colour, cut in layers for the stage. */
export const itemPicture = (thing: Thing, inks: Inks = plainInks): string => picture(360, 360, items[lookOf(thing)]!.shown(inks)).replace('viewBox="0 0 360 360"', 'viewBox="0 0 360 360" overflow="visible"');
const seen = new Map<string, string>();
/** The same as an image address, for anything that is not the stage. */
export const itemImage = (thing: Thing, rim = 'plain'): string => {
  const look = lookOf(thing), id = `${rim} ${look}`, [colour, glow] = rareRim[rim] ?? rareRim.plain!;
  let url = seen.get(id);
  if (!url) seen.set(id, (url = `data:image/svg+xml,${encodeURIComponent(rimmed(itemPicture(thing).replace('viewBox="0 0 360 360"', 'viewBox="-20 -46 404 412"'), colour, 5, glow))}`));
  return url;
};
