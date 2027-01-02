import { cuts, dot, flat, line, picture, shape } from './draw.ts';
import type { FigureArt } from './figures.ts';
import { landOf, standing } from './land.ts';

const ink = '#1b1830';
/** What one foot of each leaves on the ground, as the path of a shape 64 x 64 that points the way it went. Who has none is a
 *  mistake in the content or here. */
const prints: Record<string, string> = {
  // Broad and deep, cloven to the point.
  'species.bramble-boar': 'M9 30C1 20 2 4 20 4C40 5 56 18 64 30ZM9 34L64 34C56 46 40 59 20 60C2 60 1 44 9 34Z',
  // Long and narrow, like two leaves.
  'species.ash-hart': 'M6 30C-2 22 2 13 14 14C34 16 50 23 64 30ZM6 34L64 34C50 41 34 48 14 50C2 51 -2 42 6 34Z',
  // No foot at all: two ridges of what it pushed aside, and the plates between them.
  'species.quarry-wyrm': 'M0 2C14 10 22 -2 36 6C48 12 54 0 64 6L64 18C52 14 44 22 32 16C20 12 12 20 0 14ZM4 24L18 24L24 32L18 40L4 40L10 32ZM34 24L48 24L54 32L48 40L34 40L40 32ZM0 50C12 44 20 52 32 48C44 42 52 50 64 46L64 58C54 64 48 52 36 58C22 66 14 54 0 62Z',
  'species.gryphon': 'M22 26L54 6L62 12L34 31L64 29L64 36L34 34L62 52L54 58L22 38L1 35L1 29Z',
};
export function printOf(species: string): string {
  const d = prints[species];
  if (!d) throw new Error(`There are no tracks drawn for '${species}'.`);
  return d;
}
/** A piece of ground somebody has crossed, for a card: as many rows as they made. */
export function trackPicture(species: string, rows: number): string {
  const d = printOf(species), step = 236 / rows;
  return picture(360, 320, shape('M14 150C10 70 76 24 176 22C280 20 352 74 348 156C346 246 270 300 176 298C80 296 18 238 14 150Z', '#b98f5f', 8), flat('M60 250C110 284 250 288 312 226C300 272 246 298 176 298C124 296 84 280 60 250Z', '#8a5f3c'),
    ...Array.from({ length: rows }, (_, i) => [0, 1, 2].map(k => `<path transform="translate(${44 + k * 92 + (i % 2) * 34} ${44 + step * (i + 0.5) - 32}) scale(1.05)" d="${d}" fill="#2c1622"/>`).join('')));
}

/** A raven on a post, and hung from it what the ground there is going to be. */
const omen = (lays: string, seed = 7) => picture(360, 480, `<ellipse cx="180" cy="462" rx="82" ry="15" fill="#4a3340"/>`, line('M180 460L180 120', ink, 26), line('M180 460L180 120', '#6d4a3a', 15), line('M82 158L278 150', ink, 20), line('M82 158L278 150', '#8a5f45', 10), line('M116 158L112 196M244 152L248 196', ink, 7),
  landOf(lays).tile(() => (seed = (seed * 16807) % 2147483647) / 2147483647).replace(/<svg [^>]*>/, '<svg x="76" y="180" width="208" height="208" viewBox="0 0 200 200">'), line('M180 184L267 233L267 335L180 384L93 335L93 233Z', ink, 11),
  shape('M52 128L112 76C124 34 166 8 208 20C222 -4 262 0 268 30L304 48L268 60C262 108 222 138 172 136L120 128L84 150Z', '#2a2440', 7), flat('M118 92C150 110 196 108 226 78C218 112 186 128 150 124Z', '#5a4f80'), dot(244, 30, 6.5, '#ffd35c'), cuts([96, 104, 72, 132], [128, 104, 106, 134], 3, 4, '#5a4f80'));
export const omenArt = (lays: string): FigureArt => standing(() => omen(lays));
/** Where somebody sleeps: bent stalks over a hollow. */
const den = () => picture(420, 250, `<ellipse cx="210" cy="224" rx="196" ry="24" fill="#6d4630"/>`, shape('M22 226C22 112 104 40 210 40C316 40 398 112 398 226Z', '#a88447', 9), flat('M210 40C316 40 398 112 398 226L300 226C326 150 290 84 210 40Z', '#7b5a31'), shape('M122 228C122 156 160 118 210 118C260 118 298 156 298 228Z', '#2b1a26', 8),
  cuts([56, 214, 130, 70], [160, 110, 200, 46], 6, 8, '#e0c179', 12), cuts([364, 214, 290, 70], [262, 110, 222, 46], 6, 8, '#4f3a22', -12),
  cuts([10, 196, 34, 238], [96, 206, 104, 244], 6, 9, '#6f8a3e', 5), cuts([326, 206, 318, 244], [410, 196, 386, 238], 6, 9, '#6f8a3e', -5));
export const denArt: FigureArt = standing(den);
