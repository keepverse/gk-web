import { blurred, figureOf, groundOf, homeOf, iconOf, inksOf, numberIconOf, picture, ridge, rimmed, shape, shaded, vignette } from '#art';
import { chance, elementOf, h, rim, svg, type Say } from '#kit';
import type { CreatureView } from '#port';

export const url = (markup: string) => `data:image/svg+xml,${encodeURIComponent(markup)}`;
export const pic = (name: string, src: string, style = '') => h('img', { class: name, src, alt: '', draggable: 'false', style });
/** A seed from an id, so that a creature always stands in the same land. */
export const seedOf = (id: string) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);

/** Degrees per part, as the poses of the figures have them; one that is not named rests. */
type Joints = Readonly<Record<string, number>>;
export interface Beast { root: HTMLElement; /** Its cards are painted. */ ready: Promise<unknown>; pose(to: Joints): void }

/** A picture as plain pixels. A rim inside an SVG is worked out again in every frame in which the picture moves. */
function painted(src: string, w: number, high: number, style: string): { card: HTMLCanvasElement; ready: Promise<void> } {
  const k = Math.min(2.5, Math.max(1, (innerHeight * devicePixelRatio * 0.58) / high)), card = h('canvas', { width: Math.round(w * k), height: Math.round(high * k), style }), image = new Image();
  image.src = src;
  return { card, ready: image.decode().then(() => card.getContext('2d', { willReadFrequently: true })!.drawImage(image, 0, 0, card.width, card.height), () => undefined) };
}

/** The figure as the cards it is cut in, each turning at its pin. */
function beast(kind: string): Beast {
  const art = figureOf(kind), drawing = svg(art.draw(inksOf('enemy')));
  // Only a browser knows how far a drawing reaches, and only of one that is in the page.
  const probe = h('div', { style: 'position:absolute;visibility:hidden' }, drawing); document.body.append(probe);
  const real = drawing.getBBox(), room = 26, box = { x: Math.floor(real.x - room), y: Math.floor(real.y - room), w: Math.ceil(real.width + room * 2), h: Math.ceil(real.height + room * 2) };
  probe.remove();
  const parts = [...drawing.querySelectorAll<SVGGElement>(':scope > g[data-part]')], pinOf = (g: SVGGElement) => (g.dataset['pin'] ?? '0,0').split(',').map(Number) as [number, number];
  const put = ([x, y]: readonly [number, number]) => [((x - box.x) / box.w) * 100, ((y - box.y) / box.h) * 100].map(v => `${v.toFixed(2)}%`) as [string, string];
  const hip = put(pinOf(parts.find(g => g.dataset['part'] === 'body') ?? parts[0]!));
  const joints = parts.map((g, i) => {
    const name = g.dataset['part']!, [x, y] = put(pinOf(g)), cards = picture(box.w, box.h, new XMLSerializer().serializeToString(g)).replace(/viewBox="[^"]*"/, `viewBox="${box.x} ${box.y} ${box.w} ${box.h}"`);
    const { card, ready } = painted(url(rimmed(cards, '#fdf5e3', 7)), box.w, box.h, `transform-origin:${x} ${y};--sway:${art.sway[name] ?? 0}deg;--beat:${(3.1 + i * 0.37).toFixed(2)}s`);
    return { name, ready, low: name === 'legs' && !art.hover, root: h('i', { class: 'joint', style: `--z:${g.dataset['z'] ?? i};--x:${x};--y:${y}` }, card) };
  });
  const root = h('div', { class: `beast${art.hover ? ' flies' : ''}`, style: `aspect-ratio:${box.w}/${box.h};--wide:${(box.w / box.h).toFixed(3)};--hx:${hip[0]};--hy:${hip[1]}` }, ...joints.map(j => j.root));
  // The stage counts turns the other way round.
  return { root, ready: Promise.all(joints.map(j => j.ready)), pose: to => { root.style.setProperty('--reach', String(to['reach'] ?? 0)); for (const j of joints) { j.root.style.setProperty('--own', `${-(to[j.name] ?? 0)}deg`); j.root.style.setProperty('--lean', j.low ? '0deg' : `${-(to['lean'] ?? 0)}deg`); } } };
}

/** The ground it stands on, printed with the marks of its land: small far away, large before the eye. */
function floor(kind: string, ground: string): string {
  const d = chance(seedOf(kind) + 5), land = homeOf(kind), chip = groundOf(ground).chip, out = [shape(`M-10 34Q120 10 300 24T640 16T910 26L910 320L-10 320Z`, chip, 5), `<path d="M-10 120Q260 84 470 118T910 104L910 320L-10 320Z" fill="${land.deep}" opacity=".3"/>`, `<path d="M-10 214Q220 176 480 212T910 196L910 320L-10 320Z" fill="${land.deep}" opacity=".42"/>`];
  const set: [number, number][] = [];
  for (let tries = 0; tries < 500 && set.length < 40; tries++) {
    const y = 52 + d() * 240, x = d() * 900, size = 0.34 + (y / 300) * 0.85;
    if (set.every(([a, b]) => Math.hypot((a - x) * 0.8, (b - y) * 1.7) > 66 * size)) { set.push([x, y]); out.push(`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${size.toFixed(2)})">${land.mark(d, 0, 0)}</g>`); }
  }
  return picture(900, 300, ...out).replace('<svg', '<svg preserveAspectRatio="xMidYMin slice"');
}

/** The way a charge will take, printed on the ground. */
const track = () => picture(620, 110, ...[0, 1, 2, 3, 4, 5].map(i => `<path d="M${14 + i * 100} 16L${58 + i * 100} 16L${104 + i * 100} 56L${44 + i * 100} 98L${0 + i * 100} 98L${52 + i * 100} 56Z" fill="#a52a48" stroke="#5c1230" stroke-width="4" stroke-linejoin="round" opacity="${1 - i * 0.13}"/>`)).replace('<svg', '<svg preserveAspectRatio="none"');

/** Who they are: the creature large in its land, and the one thing to know about it. */
export function portrait(c: CreatureView, say: Say): { root: HTMLElement; beast: Beast } {
  const seed = seedOf(c.kind), d = chance(seed), land = homeOf(c.kind), b = beast(c.kind), poses = figureOf(c.kind).poses;
  const layer = (near: number, ...content: HTMLElement[]) => h('div', { class: 'far-off', style: `--near:${near}` }, ...content);
  const stands = (ground: string, x: number, y: number, wide: number) => pic('patch', url(vignette(ground, d)), `left:${x}%;bottom:${y}%;width:${wide}%`), tuft = groundOf(land.grounds[0] ?? 'ground.brush').props.at(-1)?.draw, [first = 'ground.brush', second = first] = land.grounds;
  // What everyone can do is told last; a skill of its own is what to know.
  const own = c.skills.filter(s => s.id !== 'skill.strike'), special = own.length ? own : c.skills, runs = special.some(s => s.tags.includes('Travel'));
  const view = h('div', { class: 'land', 'aria-hidden': 'true', style: `--ink-of:${land.ink};--pale:${land.pale};--deep:${land.deep}` },
    h('div', { class: 'view' }, h('i', { class: 'sky' }), layer(0.2, h('i', { class: 'sun' })), layer(0.35, pic('hills', url(blurred(ridge(d, land.ink, land.pale, 250, 1), 2)))), layer(0.6, pic('hills low', url(ridge(d, land.deep, land.ink, 170, 0)))),
      layer(0.9, pic('floor', url(floor(c.kind, 'ground.brush' === first || second === 'ground.brush' ? 'ground.brush' : first)))), layer(1.1, stands(second, 60, 33, 42), stands(first, -8, 34, 40), stands(first, 78, 20, 34)), runs ? layer(1.4, pic('track', url(track()))) : h('i', null)),
    b.root, tuft ? h('div', { class: 'far-off fore', style: '--near:3' }, pic('tuft', url(shaded(tuft(d), 2, 5, 3, 0.5)), 'left:-4%;width:17%'), pic('tuft', url(shaded(tuft(d), 2, 5, 3, 0.5)), 'left:38%;width:10%'), pic('tuft', url(shaded(tuft(d), 2, 5, 3, 0.5)), 'right:-1%;width:13%')) : null);
  const skill = (s: (typeof special)[number], i: number) => h('li', { class: 'knack' }, h('i', { class: 'under', style: `clip-path:${rim(seed + i + 60, 'torn')}` }), h('i', { class: 'face', style: `clip-path:${rim(seed + i + 61, 'torn')}` }),
    h('i', { class: 'disc', style: `--el:${elementOf(s.tags).ink}` }, svg(iconOf(s.id, s.tags))), h('h2', null, s.name), h('p', null, s.text));
  const knacks = h('ul', { class: 'knacks' }, ...special.slice(0, 2).map(skill));
  knacks.addEventListener('pointerenter', () => { b.pose(poses.ready ?? {}); view.classList.add('alert'); });
  knacks.addEventListener('pointerleave', () => { b.pose({}); view.classList.remove('alert'); });
  const iconFor = (name: string) => { const s = c.skills.find(x => x.name === name); return s ? iconOf(s.id, s.tags) : numberIconOf(name.toLowerCase()); };
  const root = h('section', { class: 'who', 'aria-labelledby': 'who' },
    h('header', null, h('h1', { id: 'who' }, c.name), h('p', null, c.text)),
    h('div', { class: 'stage' }, view, knacks, h('ul', { class: 'facts' }, ...c.facts.map((f, i) => h('li', { style: `--turn:${[-1.2, 0.8, -0.5, 1][i % 4]}deg` }, h('i', { style: `clip-path:${rim(seed + i + 80)}` }), svg(iconFor(f.name)), h('span', null, h('b', null, f.value), h('small', null, f.name)))))),
    h('p', { class: `habit${c.habit ? '' : ' unsure'}` }, c.habit ?? say('compendium.watch', { n: c.watched.days, of: c.watched.of })));
  return { root, beast: b };
}
