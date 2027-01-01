import { part, picture, plainInks, type Inks } from './draw.ts';
import { emberStaff, glassAnvil, hookAxe, longBow, longQuarrelBolt, loosed, theLongQuarrel, type Layers } from './items/weapons.ts';
import { coat, drum, lens, plate, theEmptyBanner, widowsKettle, type Shown } from './items/worn.ts';

/** What a thing looks like lying on the shelf: 360 x 360. A weapon leans across it; `with` is laid under it. */
const leaning = (weapon: Layers, size: number, drop: number, under?: (c: Inks) => string): Shown => c => {
  const turn = `<g transform="translate(180 180) rotate(34) translate(0 ${drop}) scale(${size})">`;
  return (under ? part('under', [180, 180], -1, `<g transform="translate(180 180) rotate(-12) scale(${size})">${under(c)}</g>`) : '') + weapon(c).map((l, i) => part(`layer${i}`, [180, 180], i * 0.8, turn, l, '</g>')).join('');
};

interface ItemArt { shown: Shown; held?: Layers }
/** One entry per item. A named item is its own thing, whatever it is made from. */
const items: Record<string, ItemArt> = {
  'base.hook-axe': { shown: leaning(hookAxe, 0.84, 56), held: hookAxe }, 'base.long-bow': { shown: leaning(longBow, 0.72, 0, loosed), held: longBow }, 'base.ember-staff': { shown: leaning(emberStaff, 0.7, 76), held: emberStaff },
  'base.coat': { shown: coat }, 'base.plate': { shown: plate }, 'base.drum': { shown: drum }, 'base.lens': { shown: lens },
  'unique.glass-anvil': { shown: leaning(glassAnvil, 0.74, 66), held: glassAnvil }, 'unique.the-long-quarrel': { shown: leaning(theLongQuarrel, 0.68, 0, longQuarrelBolt), held: theLongQuarrel },
  'unique.widows-kettle': { shown: widowsKettle }, 'unique.the-empty-banner': { shown: theEmptyBanner },
};
/** A server may name only what a fabled item is made from; each base has one fabled item, so that is enough to find it. */
const fabled: Record<string, string> = { 'base.hook-axe': 'unique.glass-anvil', 'base.long-bow': 'unique.the-long-quarrel', 'base.coat': 'unique.widows-kettle', 'base.drum': 'unique.the-empty-banner' };

export interface Thing { base: string; rarity?: string | undefined }
/** The content id whose picture stands for this item. */
export const lookOf = ({ base, rarity }: Thing): string => (rarity === 'fabled' ? fabled[base] : undefined) ?? (items[base] ? base : 'base.hook-axe');
export const heldOf = (thing: Thing): Layers | null => items[lookOf(thing)]!.held ?? null;
/** The whole item in colour, cut in layers for the stage. */
export const itemPicture = (thing: Thing, inks: Inks = plainInks): string => picture(360, 360, items[lookOf(thing)]!.shown(inks)).replace('viewBox="0 0 360 360"', 'viewBox="0 0 360 360" overflow="visible"');
const seen = new Map<string, string>();
/** The same as an image address, for anything that is not the stage. */
export const itemImage = (thing: Thing): string => {
  const id = lookOf(thing);
  let url = seen.get(id);
  if (!url) seen.set(id, (url = `data:image/svg+xml,${encodeURIComponent(itemPicture(thing).replace('viewBox="0 0 360 360"', 'viewBox="-10 -36 384 392"'))}`));
  return url;
};
export const itemIds = Object.keys(items);
