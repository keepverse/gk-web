import { BufferGeometry, CanvasTexture, ExtrudeGeometry, LinearMipmapLinearFilter, Path, Shape, SRGBColorSpace, Vector2, type Texture } from 'three';
import { trace } from './trace.ts';

/** World units per drawing unit. A 500-unit figure stands about 2.3 high; a hex is 2 tall. */
export const SCALE = 1 / 215;

/** One card cut from a picture: real outline, real thickness, its drawing on the face. */
export interface Card { name: string; z: number; pin: readonly [number, number]; geometry: BufferGeometry; map: Texture }
export interface Cutout { width: number; height: number; cards: Card[] }

export interface CutStyle {
  /** Width of the paper edge left around the drawing. */
  margin: number;
  /** Card thickness, in drawing units. */
  thick: number;
  paper: string;
  /** Pixels per drawing unit. */
  detail: number;
}
const plain: CutStyle = { margin: 6, thick: 9, paper: '#fdf6e4', detail: 1.3 };

const made = new Map<string, Promise<Cutout>>();

/** Cuts a picture into cards. Groups marked `data-part` become separate cards; a picture without them is one card.
 *  The origin is the bottom centre of the picture's box. Results are shared, so never dispose them. */
export function cut(picture: string, style: Partial<CutStyle> = {}): Promise<Cutout> {
  const s = { ...plain, ...style };
  const key = `${s.margin}|${s.thick}|${s.paper}|${s.detail}|${picture}`;
  let result = made.get(key);
  if (!result) made.set(key, (result = make(picture, s)));
  return result;
}

async function make(picture: string, style: CutStyle): Promise<Cutout> {
  const root = new DOMParser().parseFromString(picture, 'image/svg+xml').documentElement;
  const [, , width = 0, height = 0] = (root.getAttribute('viewBox') ?? '').split(' ').map(Number);
  const parts = [...root.querySelectorAll('[data-part]')];
  const write = new XMLSerializer();
  const defs = [...root.querySelectorAll('defs')].map(d => write.serializeToString(d)).join('');
  const sources = parts.length
    ? parts.map(p => ({ name: p.getAttribute('data-part')!, z: Number(p.getAttribute('data-z')), pin: p.getAttribute('data-pin')!.split(',').map(Number) as [number, number], body: defs + write.serializeToString(p) }))
    : [{ name: 'body', z: 0, pin: [width / 2, height] as [number, number], body: root.innerHTML }];
  const cards = await Promise.all(sources.map(async source => {
    const { canvas, left, top } = await raster(source.body, width, height, style);
    return { name: source.name, z: source.z, pin: [(source.pin[0] - width / 2) * SCALE, (height - source.pin[1]) * SCALE] as const, ...card(canvas, left, top, width, height, style) };
  }));
  return { width: width * SCALE, height: height * SCALE, cards };
}

/** Draws one part with its paper edge, cropped to what is there. `left` and `top` are in drawing units. */
async function raster(body: string, width: number, height: number, { margin, paper, detail }: CutStyle) {
  const pad = Math.max(30, Math.max(width, height) * 0.5), w = width + pad * 2, h = height + pad * 2;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w} ${h}" width="${Math.round(w * detail)}" height="${Math.round(h * detail)}">${body}</svg>`)}`;
  await image.decode();
  const whole = sketch(image.width, image.height);
  whole.drawImage(image, 0, 0);
  const box = bounds(whole.getImageData(0, 0, image.width, image.height), Math.ceil(margin * detail) + 4);
  // Stamp the drawing around itself and fill the result: an even paper edge.
  const edge = sketch(box.width, box.height);
  const stamp = (dx: number, dy: number) => edge.drawImage(whole.canvas, box.x, box.y, box.width, box.height, dx, dy, box.width, box.height);
  for (let i = 0; i < 24; i++) stamp(Math.cos((i / 24) * Math.PI * 2) * margin * detail, Math.sin((i / 24) * Math.PI * 2) * margin * detail);
  edge.globalCompositeOperation = 'source-in';
  edge.fillStyle = paper;
  edge.fillRect(0, 0, box.width, box.height);
  edge.globalCompositeOperation = 'source-over';
  stamp(0, 0);
  return { canvas: edge.canvas, left: box.x / detail - pad, top: box.y / detail - pad };
}

function card(canvas: HTMLCanvasElement, left: number, top: number, width: number, height: number, { thick, detail, paper }: CutStyle) {
  const cw = canvas.width, ch = canvas.height;
  // Outlines are traced at half size: smooth enough, four times cheaper.
  const half = sketch(Math.ceil(cw / 2), Math.ceil(ch / 2));
  half.drawImage(canvas, 0, 0, half.canvas.width, half.canvas.height);
  const pixels = half.getImageData(0, 0, half.canvas.width, half.canvas.height);
  const alpha = new Uint8Array(pixels.width * pixels.height), { data } = pixels;
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
  const place = ([x, y]: readonly [number, number]) => new Vector2((((x + 0.5) * 2) / detail + left - width / 2) * SCALE, (height - top - ((y + 0.5) * 2) / detail) * SCALE);
  const shapes = trace(alpha, pixels.width, pixels.height).map(({ rim, holes }) => {
    const s = new Shape(rim.map(place));
    s.holes.push(...holes.map(h => new Path(h.map(place))));
    return s;
  });
  const bevel = 1.6 * SCALE;
  const geometry = new ExtrudeGeometry(shapes, { depth: thick * SCALE - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 });
  geometry.translate(0, 0, -(thick * SCALE) / 2 + bevel);
  geometry.clearGroups();
  // The drawing is projected straight through. Its outermost ring is bare paper, so the cut edge is paper too.
  const at = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < at.count; i++) uv.setXY(i, ((at.getX(i) / SCALE + width / 2 - left) * detail) / cw, 1 - ((height - at.getY(i) / SCALE - top) * detail) / ch);
  return { geometry, map: paint(canvas, paper) };
}

/** The room a figure takes in its drawing, in world units at size 1: from its middle line to both sides, and up. */
export function extent(cutout: Cutout): { left: number; right: number; top: number } {
  const e = { left: Infinity, right: -Infinity, top: 0 };
  for (const { geometry } of cutout.cards) { geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox!; e.left = Math.min(e.left, min.x); e.right = Math.max(e.right, max.x); e.top = Math.max(e.top, max.y); }
  return e;
}

/** A canvas as a colour texture. `under` fills clear pixels so that edges never show a dark fringe. */
export function paint(canvas: HTMLCanvasElement, under?: string): CanvasTexture {
  if (under) {
    const c = canvas.getContext('2d')!;
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = under;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  map.minFilter = LinearMipmapLinearFilter;
  return map;
}

export function sketch(width: number, height: number): CanvasRenderingContext2D {
  return Object.assign(document.createElement('canvas'), { width: Math.max(1, width), height: Math.max(1, height) }).getContext('2d', { willReadFrequently: true })!;
}

function bounds({ data, width, height }: ImageData, room: number) {
  // From the outside in, so a small drawing on a large sheet costs only its empty margin.
  const inRow = (y: number) => { for (let i = y * width * 4 + 3, end = i + width * 4; i < end; i += 4) if (data[i]! >= 8) return true; return false; };
  let y1 = 0, y2 = height - 1;
  while (y1 < y2 && !inRow(y1)) y1++;
  while (y2 > y1 && !inRow(y2)) y2--;
  const inColumn = (x: number) => { for (let i = (y1 * width + x) * 4 + 3, end = (y2 * width + x) * 4 + 3; i <= end; i += width * 4) if (data[i]! >= 8) return true; return false; };
  let x1 = 0, x2 = width - 1;
  while (x1 < x2 && !inColumn(x1)) x1++;
  while (x2 > x1 && !inColumn(x2)) x2--;
  x1 = Math.max(0, x1 - room); y1 = Math.max(0, y1 - room);
  return { x: x1, y: y1, width: Math.max(1, Math.min(width, x2 + room) - x1), height: Math.max(1, Math.min(height, y2 + room) - y1) };
}
