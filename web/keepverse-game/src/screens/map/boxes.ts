/** A part of the picture in CSS pixels: `x` is its middle, `y` its top. */
export interface Box { x: number; y: number; w: number; h: number }
/** How much two of them cover one another, in square pixels. */
export const shared = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export function around(boxes: readonly Box[]): Box {
  const left = Math.min(...boxes.map(b => b.x - b.w / 2)), right = Math.max(...boxes.map(b => b.x + b.w / 2)), top = Math.min(...boxes.map(b => b.y)), low = Math.max(...boxes.map(b => b.y + b.h));
  return { x: (left + right) / 2, y: top, w: right - left, h: low - top };
}
/** Where a slip of this size lies best beside what it tells of: over it, at a side or under it, in the picture, never on it
 *  (`about`) and as little as can be on what else one wants to see (`others`). */
export function beside(size: { w: number; h: number }, about: readonly Box[], others: readonly Box[], picture: { w: number; h: number }, gap = 8): Box {
  const a = around(about), middle = a.y + a.h / 2 - size.h / 2, put = (x: number, y: number): Box => ({ ...size, x: Math.max(size.w / 2 + gap, Math.min(picture.w - size.w / 2 - gap, x)), y: Math.max(gap, Math.min(picture.h - size.h - gap, y)) });
  const places = [put(a.x, a.y - size.h - gap), put(a.x + (a.w + size.w) / 2 + gap, middle), put(a.x - (a.w + size.w) / 2 - gap, middle), put(a.x, a.y + a.h + gap)];
  const cost = (p: Box) => about.reduce((n, b) => n + shared(p, b) * 6, 0) + others.reduce((n, b) => n + shared(p, b), 0);
  return places.map((p, i) => ({ p, cost: cost(p) + i * 400 })).sort((m, n) => m.cost - n.cost)[0]!.p;
}
