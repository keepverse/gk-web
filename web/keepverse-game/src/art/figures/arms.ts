import { cuts, flat, line, part, shape, type Inks } from '../draw.ts';
import type { Held } from '../items.ts';
import { held, nocked } from './held.ts';

/** How human arms are dressed. `wide` hangs from the wrist like a robe, `plate` is steel with an elbow cap. */
export interface Sleeve { cut: 'tight' | 'wide' | 'plate'; fill: string; deep: string; /** Its edge at the wrist. */ trim: string; hand: string; /** The gaps between the fingers. */ fingers?: string }
/** Where the near shoulder is, and how a body differs from a plain one. */
export interface Build { at: readonly [number, number]; size?: number; /** From the near shoulder to the far one. */ wide?: number; /** Degrees the weapon leans, for an axe and for a staff. */ lean?: readonly [number, number]; /** Degrees both arms are lifted with a bow. */ lift?: number; /** Degrees the near arm is raised with anything else. */ raise?: number; /** Whether the far arm shows beside the body. */ far?: boolean; grip?: number }

const fist = (s: Sleeve, d: string, lines: string) => shape(d, s.hand, 5) + line(lines, s.fingers ?? '#1b1830', 3.5);
/** The arms of a figure with its feet on the page, for any weapon or none: parts `arm` and `arm2`, or `bow` and `draw`. */
export function arms(weapon: Held | null, c: Inks, s: Sleeve, { at: [x, y], size = 1, wide = 46, lean = [20, 8], lift = 0, raise = 0, far = true, grip = 1 }: Build): string {
  const here = (dx: number, dy: number, turn: number, ...content: string[]) => `<g transform="translate(${x + dx} ${y + dy}) rotate(${turn}) scale(${size})">${content.join('')}</g>`;
  if (weapon?.way === 'bow') {
    const sleeve = s.cut === 'wide'
      ? shape('M8 24L98 40C94 70 80 92 58 110C36 92 16 62 8 24Z', s.deep) + line('M98 40C94 70 80 92 58 110', s.trim, 6) : '';
    return part('bow', [x + wide, y + 4], 2, here(wide, 4, -lift, sleeve, shape('M-10 -10C6 -22 26 -14 34 0L108 12C122 16 122 40 108 42L22 40C-2 34 -18 12 -10 -10Z', s.fill), cuts([26, 6, 94, 20], [22, 26, 90, 32], 2, 3.4, s.deep),
        s.cut === 'plate' ? shape('M28 -6C42 -12 52 0 50 16C48 36 36 44 24 40Z', s.deep, 5) + shape('M78 2L104 2L106 50L80 48Z', s.fill, 5) + line('M90 4L91 48', s.deep, 4) : shape('M88 6L106 8L106 44L88 43Z', s.trim, 4.5),
        held(weapon, c, 120, 26, 3, { pull: [-146, 2], size: grip }), fist(s, 'M100 10L126 6L138 20L134 40L114 48L98 40Z', 'M114 20L134 20M114 32L134 32')))
      + part('draw', [x, y + 2], 3, here(0, 2, -lift, nocked(c, 24, 182 - 46 + wide, 30), s.cut === 'wide' ? shape('M-38 34C-50 74 -40 112 -14 136C10 116 26 86 30 52Z', s.deep) + line('M-38 34C-50 74 -40 112 -14 136', s.trim, 6) : '',
        shape('M-18 -8C0 -22 22 -10 22 8L0 42L30 22C46 20 50 42 36 48L-14 78C-42 78 -40 30 -18 -8Z', s.fill), cuts([-8, 2, -18, 56], [8, 6, -4, 50], 2, 4, s.deep), s.cut === 'plate' ? shape('M-36 40C-38 22 -20 20 -8 34C-2 48 -10 70 -24 70C-34 66 -36 52 -36 40Z', s.deep, 5) : '', fist(s, 'M16 20L40 16L48 30L42 46L22 48L12 36Z', 'M26 28L44 26M26 38L44 36')));
  }
  const behind = far ? part('arm2', [x + wide, y + 2], -1.4, here(wide, 2, 0, shape('M-14 -12C6 -20 24 -8 26 12L36 52L16 102L-6 94L8 52Z', s.deep), fist({ ...s, fingers: 'none' }, 'M-6 88L18 96L16 120L0 130L-12 114Z', ''))) : '';
  const turn = lean[weapon?.way === 'staff' ? 1 : 0];
  return behind + part('arm', [x, y], 2, here(0, 0, -raise, held(weapon, c, 104, 81, turn + raise, { size: grip * (weapon?.way === 'axe' ? 0.94 : 1) }),
    s.cut === 'wide' ? shape('M-24 3C-18 -21 16 -21 26 1L48 42L98 56C110 62 108 86 96 92L74 92C80 116 74 140 60 158C32 138 -4 92 -18 44C-22 26 -26 14 -24 3Z', s.fill) + cuts([-8, 0, 30, 112], [14, 0, 56, 96], 4, 4, s.deep, 4) + line('M74 92C80 116 74 140 60 158', s.trim, 7)
    : shape('M-24 3C-18 -21 16 -21 26 1L50 51L96 61C110 67 108 93 94 95L30 91C2 81 -20 39 -24 3Z', s.fill) + flat('M-12 37C8 69 44 75 96 77C106 81 104 95 94 95L30 91C10 83 -4 61 -12 37Z', s.deep) + cuts([-10, -3, 4, 39], [12, -5, 28, 41], 3, 4, s.deep)
      + (s.cut === 'plate' ? shape('M10 62C6 42 30 34 44 48C54 62 48 90 32 94C18 92 12 78 10 62Z', s.deep, 5) + shape('M66 46L92 54L90 102L62 98Z', s.fill, 5) + line('M79 51L76 99', s.deep, 4) : shape('M62 51L82 55L80 97L58 95Z', s.trim, 5)),
    fist(s, 'M88 61L112 57L126 71L124 93L108 105L86 99Z', 'M104 73L124 73M104 85L124 87')));
}
