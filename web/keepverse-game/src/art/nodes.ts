import { dot, flat, line } from './draw.ts';

/** The emblems of the tree, by content id: 64 x 64, one dark shape `i` with light cuts `c`, so they read when small. */
type Emblem = (i: string, c: string) => string;

/** How loud a node is drawn: `gift` is the first step of an arm, `turn` is a new way to play, `crown` is the end of an arm. */
export type NodeRank = 'seed' | 'gift' | 'turn' | 'crown';

const ring = (x: number, y: number, r: number, ink: string, w: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${ink}" stroke-width="${w}"/>`;
const turned = (angle: number, x: number, y: number, ...content: string[]) => `<g transform="rotate(${angle} ${x} ${y})">${content.join('')}</g>`;
const around = (count: number, draw: (k: number) => string, from = 0) => Array.from({ length: count }, (_, k) => turned(from + (k * 360) / count, 32, 32, draw(k))).join('');

const nodes: Record<string, { rank: NodeRank; draw: Emblem }> = {
  'centre': { rank: 'seed', draw: (i, c) => flat('M32 62C16 52 8 40 12 26L52 26C56 40 48 52 32 62Z', i) + flat('M8 24C8 14 18 10 32 10C46 10 56 14 56 24C48 29 16 29 8 24Z', i) + line('M32 12C32 6 35 3 40 2', i, 5) + line('M15 22C26 25 38 25 49 22', c, 2.5) + line('M23 32C22 42 26 50 32 55M41 32C42 40 40 46 37 50', c, 2.5) },

  // ---- Might
  'node.heavy-hands': { rank: 'gift', draw: (i, c) => flat('M14 20C14 12 22 10 25 15C26 8 35 7 37 13C40 7 48 9 48 16C54 14 58 19 57 26L54 42C52 48 47 51 42 51L42 62L18 62L18 51C10 48 6 40 8 33C9 29 13 28 16 30Z', i) + line('M26 17L26 29M37 15L37 29M48 18L47 29', c, 3) + line('M16 31L31 31C37 32 37 40 30 40L22 40', c, 3) + line('M19 54L41 54', c, 3) },
  'node.follow-through': { rank: 'turn', draw: (i, c) => flat('M3 22L26 22L26 9L50 32L26 55L26 42L3 42Z', i) + flat('M52 6L61 9L61 55L52 58Z', i) + line('M8 28L31 28M8 36L31 36', c, 3) + line('M52 22L61 24M52 42L61 40', c, 2.5) },
  'node.ram-the-wall': { rank: 'crown', draw: (i, c) => flat('M32 60C25 60 22 54 22 47L18 30C20 20 44 20 46 30L42 47C42 54 39 60 32 60Z', i)
    + line('M22 26C10 30 4 42 12 48C19 52 23 42 16 40', i, 7) + line('M42 26C54 30 60 42 52 48C45 52 41 42 48 40', i, 7) + line('M25 34L29 37M39 34L35 37', c, 3) + line('M29 52L32 54L35 52', c, 2.5)
    + flat('M30 2L35 2L33 10L38 15L31 20L32 13L27 10Z', i) + flat('M10 8L17 15L10 16ZM54 8L47 15L54 16Z', i) },
  'node.breakwater': { rank: 'turn', draw: (i, c) => flat('M30 4C38 7 50 7 59 4C61 24 57 42 45 52C34 44 29 26 30 4Z', i) + line('M45 11L45 41M36 20L54 20', c, 3)
    + flat('M2 60C4 40 10 27 24 26C20 30 20 34 23 37C17 37 15 42 19 46C26 52 40 50 50 56C54 58 58 60 62 60L62 63L2 63Z', i) + line('M8 56C10 48 13 44 15 43M20 56C27 54 34 55 42 58', c, 2.5) },

  // ---- Vigor
  'node.thick-blood': { rank: 'gift', draw: (i, c) => flat('M32 1C40 16 54 28 54 42C54 55 44 63 32 63C20 63 10 55 10 42C10 28 24 16 32 1Z', i) + flat('M32 55C20 47 17 42 18 36C20 30 28 30 32 37C36 30 44 30 46 36C47 42 44 47 32 55Z', c) },
  'node.answer-back': { rank: 'turn', draw: (i, c) => line('M54 20C48 6 26 3 14 16C4 28 8 48 24 55', i, 7) + flat('M62 12L57 32L42 20Z', i) + turned(38, 40, 42, flat('M37 20L43 20L44 46L36 46Z', i) + flat('M40 10L44 21L36 21Z', i) + flat('M29 46L51 46L51 51L29 51ZM37 51L43 51L43 62L37 62Z', i) + line('M40 22L40 42', c, 2)) },
  'node.bone-to-blade': { rank: 'crown', draw: (i, c) => turned(45, 32, 32, flat('M32 -10L40 4L39 34L25 34L24 4Z', i) + line('M32 0L32 30', c, 2.5) + flat('M18 33L46 33L46 39L18 39Z', i) + flat('M28 39L36 39L36 58C42 56 47 62 43 67C40 71 34 70 32 66C30 70 24 71 21 67C17 62 22 56 28 58Z', i) + line('M32 43L32 56', c, 2)) },
  'node.shared-scar': { rank: 'turn', draw: (i, c) => flat('M22 46C6 35 1 27 4 18C7 9 18 9 22 18C26 9 37 9 40 18C42 27 36 35 22 46Z', i) + flat('M44 62C32 54 28 48 30 41C32 35 41 35 44 41C47 35 56 35 58 41C60 48 56 54 44 62Z', i)
    + line('M8 20L52 56', c, 3) + line('M12 30L19 22M21 37L28 29M37 51L43 43', c, 2.6) },
  // A back that takes a rock for a feather.
  'node.ore-back': { rank: 'turn', draw: (i, c) => flat('M12 24L20 6L36 -2L52 6L58 22L46 30L24 31Z', i) + line('M24 10L34 4L36 16L26 20M44 10L50 20', c, 3) + flat('M6 62C4 48 12 38 24 36L46 36C56 40 60 50 58 62L46 62L46 52L42 62L22 62L18 52L18 62Z', i) + line('M24 42L24 52M32 42L32 56M40 42L40 52', c, 2.8) },

  // ---- Command
  'node.drilled': { rank: 'gift', draw: (i, c) => [[62, 6], [62, 27], [42, 2]].map(([x, y]) => turned(45, x!, y!, line(`M${x} ${y! + 12}L${x} ${y! + 54}`, i, 5) + flat(`M${x} ${y! - 2}L${x! + 8} ${y! + 13}L${x} ${y! + 19}L${x! - 8} ${y! + 13}Z`, i))).join('')
    + line('M2 22L38 22L38 43C38 53 30 60 20 65C10 60 2 53 2 43Z', c, 5) + flat('M2 22L38 22L38 43C38 53 30 60 20 65C10 60 2 53 2 43Z', i) + line('M8 30L17 38L13 44L24 56', c, 3.4) + line('M17 38L27 34', c, 3) },
  'node.quick-march': { rank: 'turn', draw: (i, c) => flat('M22 4L42 4L41 32C46 38 60 38 61 48L61 54L20 54Z', i) + flat('M19 57L61 57L61 62L19 62Z', i) + line('M24 12L40 12M30 40L36 34M37 45L42 39', c, 3) + flat('M20 14L2 8C3 15 7 20 13 22L5 22C7 28 12 31 20 32Z', i) + line('M2 42L14 42M6 52L14 52', i, 5) },
  'node.one-will': { rank: 'crown', draw: (i, c) => around(5, () => flat('M32 25L42 8L36 8L36 -4L28 -4L28 8L22 8Z', i) + line('M32 -1L32 15', c, 2.6)) + dot(32, 32, 9, i) + dot(32, 32, 4, c) },
  'node.crossed-lines': { rank: 'turn', draw: (i, c) => [45, -45].map(a => turned(a, 32, 32, flat('M29.5 2L34.5 2L34.5 62L29.5 62Z', i) + flat('M32 -10L40 6L24 6Z', i) + flat('M34 50L42 58L42 72L34 66ZM30 50L22 58L22 72L30 66Z', i))).join('') + dot(32, 32, 12, i) + ring(32, 32, 7.5, c, 2.6) + dot(32, 32, 2.6, c) },

  // ---- Agility
  'node.true-aim': { rank: 'gift', draw: (i, c) => dot(26, 34, 26, i) + ring(26, 34, 18.5, c, 4) + ring(26, 34, 9.5, c, 4) + line('M26 34L54 8', c, 10) + line('M26 34L56 6', i, 5) + flat('M50 0L62 0L62 12L52 18L44 18L44 10Z', i)
    + line('M48 34C54 44 60 48 60 55C60 62 55 66 48 66C41 66 36 62 36 55C36 48 42 44 48 34Z', c, 5) + flat('M48 34C54 44 60 48 60 55C60 62 55 66 48 66C41 66 36 62 36 55C36 48 42 44 48 34Z', i) + line('M42 55C42 58 44 60 47 60.5', c, 2.6) },
  'node.soft-step': { rank: 'turn', draw: (i, c) => flat('M32 30C44 30 53 42 51 53C49 62 39 60 32 58C25 60 15 62 13 53C11 42 20 30 32 30Z', i) + [[11, 28, -24], [24, 14, -8], [40, 14, 8], [53, 28, 24]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="10.5" transform="rotate(${a} ${x} ${y})" fill="${i}"/>`).join('') + line('M22 50C25 41 39 41 42 50', c, 3) },
  'node.open-season': { rank: 'crown', draw: (i, c) => flat('M32 63C26 62 25 54 23 48C21 42 18 39 11 37C17 33 23 34 27 36L37 36C41 34 47 33 53 37C46 39 43 42 41 48C39 54 38 62 32 63Z', i) + line('M28 42L29 46M36 42L35 46', c, 3)
    + line('M27 37C25 27 11 29 8 9M12 22L2 17M20 29L21 13M27 33L29 20', i, 5) + line('M37 37C39 27 53 29 56 9M52 22L62 17M44 29L43 13M37 33L35 20', i, 5) },
  'node.far-weather': { rank: 'turn', draw: (i, c) => flat('M14 34C2 34 0 20 11 17C12 6 27 2 33 11C42 4 55 10 53 20C64 22 63 35 52 35Z', i) + flat('M34 30L20 48L31 48L24 64L48 42L36 42L44 30Z', i) + line('M14 27C20 29 28 28 32 25', c, 3) + line('M37 33L29 44L39 45', c, 2.5) + line('M8 42L4 52M15 42L12 50M56 42L52 52', i, 4) },

  // ---- Ferocity
  'node.kindling-mind': { rank: 'gift', draw: (i, c) => flat('M12 62L14 48C4 40 2 24 12 13C22 2 42 2 50 14C54 20 53 26 56 32L61 40C61 43 57 43 55 43L55 50C54 55 48 55 42 54L42 62Z', i) + flat('M30 44C18 43 15 32 22 24C24 28 26 26 26 20C26 15 29 12 33 9C32 17 42 21 42 31C42 39 37 44 30 44Z', c) + flat('M30 41C25 40 25 33 30 29C31 33 36 33 35 37C34 40 32 41 30 41Z', i) },
  'node.wide-weather': { rank: 'turn', draw: (i, c) => flat('M32 12L49 22L49 42L32 52L15 42L15 22Z', i) + line('M33 33C32 28 39 28 39 33C39 40 27 40 26 32C26 23 38 20 43 27', c, 3.4) + around(6, () => flat('M32 -5L42 6L22 6Z', i), 30) },
  'node.flashpoint': { rank: 'crown', draw: (i, c) => flat('M32 -3L39 13L53 3L49 20L66 20L54 32L67 42L50 44L54 61L39 52L32 67L25 52L10 61L14 44L-3 42L10 32L-2 20L15 20L11 3L25 13Z', i) + flat('M32 51C21 50 19 40 25 32C27 36 30 34 29 27C29 22 32 19 34 16C34 24 44 29 44 38C44 46 39 51 32 51Z', c) + flat('M32 47C27 46 27 40 31 36C33 40 37 39 37 42C37 45 35 47 32 47Z', i) },
  'node.tempered': { rank: 'turn', draw: (i, c) => flat('M32 63C12 63 3 48 11 33C15 37 18 34 16 25C22 28 24 31 25 36L39 36C40 31 42 28 48 25C46 34 49 37 53 33C61 48 52 63 32 63Z', i) + flat('M32 -2L39 9L38 41L26 41L25 9Z', i) + line('M25 36L23 42M39 36L41 42', c, 2.5) + line('M32 6L32 36', c, 2.5) + flat('M17 42L47 42L47 48L17 48Z', c) + flat('M29 48L35 48L35 58L29 58Z', c) },
};

/** A node this table does not know yet: a plain leaf, drawn as loud as a new way to play. */
const unknown: { rank: NodeRank; draw: Emblem } = { rank: 'turn', draw: (i, c) => flat('M32 60C8 50 6 24 32 2C58 24 56 50 32 60Z', i) + line('M32 14L32 58M32 30L22 22M32 30L42 22M32 44L20 34M32 44L44 34', c, 3) };
export const nodeRankOf = (id: string): NodeRank => (nodes[id] ?? unknown).rank;
/** The bare emblem for other drawings. */
export const nodeEmblem = (id: string, ink: string, cut: string): string => (nodes[id] ?? unknown).draw(ink, cut);
/** The emblem as an icon for text pages, in `currentColor`. */
export const nodeIconOf = (id: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 72 72">${nodeEmblem(id, 'currentColor', 'var(--cut, #fdf5e3)')}</svg>`;
