import { cuts, flat, line, picture, shape } from './draw.ts';

type Dice = () => number;
const r = Math.round;

/** A ridge of hills as wide as the book. `teeth` makes it mountains. */
export function ridge(dice: Dice, fill: string, light: string, height: number, teeth: number): string {
  const w = 1000, n = 7 + r(dice() * 2);
  let d = `M0 300L0 ${r(300 - height * 0.5)}`, marks = '', x = 0, y = 300 - height * 0.5;
  for (let i = 1; i <= n; i++) {
    const nx = (i / n) * w, mid = (x + nx) / 2 + (dice() - 0.5) * 40, top = 300 - height * (0.62 + dice() * 0.38), ny = 300 - height * (0.3 + dice() * 0.28);
    if (teeth) {
      d += `L${r(mid - 26)} ${r(top + 30)}L${r(mid)} ${r(top)}L${r(mid + 18)} ${r(top + 34)}L${r(nx)} ${r(ny)}`;
      marks += flat(`M${r(mid)} ${r(top)}L${r(mid - 26)} ${r(top + 30)}L${r(mid - 44)} ${r(top + 62)}L${r(mid - 16)} ${r(top + 48)}L${r(mid - 4)} ${r(top + 72)}L${r(mid + 6)} ${r(top + 44)}Z`, light) + cuts([mid + 8, top + 36, mid + 16, top + 120], [nx - 24, ny - 8, nx - 30, ny + 50], 5, 4, light, 4);
    } else {
      d += `Q${r(mid)} ${r(top - height * 0.1)} ${r(nx)} ${r(ny)}`;
      marks += cuts([x + 20, y + 20, x + 40, y + 70], [nx - 20, ny + 16, nx - 34, ny + 70], 9, 3, light, 6);
    }
    x = nx; y = ny;
  }
  return picture(w, 300, flat(`${d}L1000 300Z`, fill), marks);
}

export function pine(dice: Dice, fill: string, light: string): string {
  let d = 'M100 0', back = '', marks = '';
  const tiers = 5;
  for (let i = 1; i <= tiers; i++) {
    const y = i * 62, w = 20 + i * 14 + dice() * 8, notch = w * 0.5;
    d += `L${r(100 + w)} ${r(y + 14)}L${r(100 + notch)} ${r(y)}`;
    back = `L${r(100 - notch)} ${r(y)}L${r(100 - w)} ${r(y + 14)}${i > 1 ? '' : ''}` + back;
    marks += cuts([100 - w * 0.2, y - 34, 100 - w * 0.75, y + 4], [100 + w * 0.1, y - 30, 100 + w * 0.05, y + 4], 4, 3, light);
  }
  return picture(200, 400, flat('M90 300L112 300L116 400L86 400Z', '#4a3230'), flat(`${d}${back}Z`, fill), marks);
}

export const keep = (fill: string, light: string, window: string) => picture(420, 420,
  flat('M40 420L40 210L30 210L30 168L48 168L48 184L64 184L64 168L82 168L82 184L98 184L98 168L116 168L116 210L106 210L106 260L150 260L150 120L138 120L138 76L156 76L156 94L174 94L174 76L194 76L194 94L214 94L214 76L232 76L232 120L220 120L220 240L262 240L262 250L286 244L292 170L282 170L330 84L378 170L368 170L376 420Z', fill),
  cuts([48, 220, 48, 400], [96, 220, 96, 400], 5, 4, light), cuts([158, 130, 158, 400], [210, 130, 210, 400], 5, 4, light), cuts([300, 180, 300, 400], [360, 180, 364, 400], 5, 4, light), cuts([330, 96, 300, 162], [338, 104, 362, 162], 5, 4, light),
  flat('M176 150C176 138 194 138 194 150L194 176L176 176ZM64 236C64 226 80 226 80 236L80 258L64 258ZM320 206C320 194 338 194 338 206L338 232L320 232Z', window), line('M330 84L330 36', fill, 6), flat('M332 38C350 30 362 48 384 38L376 54L386 68C364 74 350 58 332 66Z', window));

export const moon = () => picture(260, 260, shape('M130 10A120 120 0 1 1 129 10Z', '#ffe9b0', 0), flat('M130 10A120 120 0 0 1 130 250A150 150 0 0 0 130 10Z', '#f6c877'), cuts([150, 40, 190, 200], [206, 70, 220, 170], 5, 4, '#e2a552', 20));

export const cloud = (dice: Dice) => picture(360, 130, flat(`M20 118C-6 100 14 70 44 76C40 ${r(40 + dice() * 10)} 92 28 108 56C124 ${r(8 + dice() * 14)} 196 6 208 50C236 26 282 40 280 72C316 62 352 84 338 112C300 124 80 126 20 118Z`, '#fff3da'), cuts([60, 100, 120, 104], [70, 84, 150, 92], 3, 3, '#dcb98e'), cuts([180, 100, 280, 106], [190, 76, 262, 86], 4, 3, '#dcb98e'));

export const fern = (dice: Dice, fill: string, light: string) => {
  let out = '';
  for (let i = 0; i < 7; i++) {
    const a = -76 + i * 25 + dice() * 8, l = 210 - Math.abs(i - 3) * 22;
    let leaf = `M0 0L0 ${-l}`, d = '';
    for (let k = 1; k < 9; k++) { const y = -l * (k / 9), s = 44 * (1 - k / 10); d += `M0 ${r(y)}Q${r(s * 0.7)} ${r(y - 22)} ${r(s)} ${r(y - 26)}Q${r(s * 0.4)} ${r(y - 2)} 0 ${r(y + 9)}ZM0 ${r(y)}Q${r(-s * 0.7)} ${r(y - 22)} ${r(-s)} ${r(y - 26)}Q${r(-s * 0.4)} ${r(y - 2)} 0 ${r(y + 9)}Z`; }
    out += `<g transform="translate(200 250) rotate(${r(a)})">${line(leaf, fill, 9)}${flat(d, fill)}${line(`M0 -20L0 ${-l + 10}`, light, 2.5)}</g>`;
  }
  return picture(400, 250, out);
};
