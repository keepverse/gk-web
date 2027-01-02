import { h } from './dom.ts';
import { chance } from './motion.ts';

/** The rim of a sheet cut by hand: a polygon that fits any size. `torn` is rougher than `cut`. */
export function rim(seed: number, kind: 'cut' | 'torn' = 'cut', corner = 0): string {
  const next = chance(seed);
  const torn = kind === 'torn';
  const steps = torn ? 26 : 5;
  const deep = torn ? 5 : 2.4;
  const at = (k: number) => `${(k * 100).toFixed(2)}%`;
  const near = () => `${(next() * deep).toFixed(1)}px`;
  const far = () => `calc(100% - ${(next() * deep).toFixed(1)}px)`;
  const points: string[] = [];
  const along = (from: number, put: (k: number) => string) => {
    for (let i = from; i < steps; i++) {
      const k = i / steps;
      points.push(put(k + (i ? (next() - 0.5) / steps * 0.7 : 0)));
    }
  };
  const c = corner ? `${corner}px` : '0px';
  const o = corner ? `calc(100% - ${corner}px)` : '100%';
  if (corner) points.push(`0px ${c}`, `${c} 0px`);
  along(corner ? 1 : 0, k => `${at(k)} ${near()}`);
  if (corner) points.push(`${o} 0px`, `100% ${c}`);
  along(corner ? 1 : 0, k => `${far()} ${at(k)}`);
  if (corner) points.push(`100% ${o}`, `${o} 100%`);
  along(corner ? 1 : 0, k => `${at(1 - k)} ${far()}`);
  if (corner) points.push(`${c} 100%`, `0px ${o}`);
  along(corner ? 1 : 0, k => `${near()} ${at(1 - k)}`);
  return `polygon(${points.join(',')})`;
}

export interface SheetStyle { seed?: number; kind?: 'cut' | 'torn'; corner?: number; className?: string; tag?: 'div' | 'button' | 'li' | 'section' }

/** A piece of paper with a second sheet under it and a real shadow. Content goes on top. */
export function sheet(style: SheetStyle, ...children: (Node | string | null)[]): HTMLElement {
  const seed = style.seed ?? 1;
  return h(style.tag ?? 'div', { class: `sheet ${style.className ?? ''}`, ...(style.tag === 'button' ? { type: 'button' } : {}) },
    h('i', { class: 'sheet-under', style: `clip-path:${rim(seed + 91, style.kind, style.corner)}` }),
    h('i', { class: 'sheet-face', style: `clip-path:${rim(seed, style.kind, style.corner)}` }),
    h('div', { class: 'sheet-on' }, ...children));
}

/** A picture as plain pixels. A rim inside an SVG is worked out again in every frame in which the picture moves. */
export function painted(src: string, w: number, high: number, style: string): { card: HTMLCanvasElement; ready: Promise<void> } {
  const k = Math.min(2.5, Math.max(1, (innerHeight * devicePixelRatio * 0.58) / high)), card = h('canvas', { width: Math.round(w * k), height: Math.round(high * k), style }), image = new Image();
  image.src = src;
  return { card, ready: image.decode().then(() => card.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, card.width, card.height), () => undefined) };
}

let grain: string | null = null;
/** Paper fibre, drawn once per page load. */
export function grainUrl(): string {
  if (grain) return grain;
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const c = canvas.getContext('2d')!;
  const next = chance(7);
  const image = c.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = next() < 0.5 ? 0 : 255;
    image.data[i] = image.data[i + 1] = v; image.data[i + 2] = v * 0.9;
    image.data[i + 3] = next() * 13;
  }
  c.putImageData(image, 0, 0);
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = next() < 0.5 ? `rgba(90,60,20,${0.05 + next() * 0.09})` : `rgba(255,255,255,${0.1 + next() * 0.2})`;
    c.lineWidth = 0.5 + next() * 0.7;
    const x = next() * size, y = next() * size, a = next() * 7, l = 4 + next() * 15;
    for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]] as const) {
      c.beginPath(); c.moveTo(x + dx, y + dy);
      c.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + next() * 3, y + dy + Math.sin(a) * l * 0.5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l);
      c.stroke();
    }
  }
  return (grain = canvas.toDataURL());
}
