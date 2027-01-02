import { cuts, dot, flat, line } from './draw.ts';

/** Pictures for skills, statuses and grounds: 64 x 64, drawn in `currentColor` with paper-coloured cuts. */
const P = 'var(--cut, #fdf5e3)';
const I = 'currentColor';
const icon = (...content: string[]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${content.join('')}</svg>`;
const bar = (d: string, w = 6) => line(d, I, w);

const wax = [flat('M31 5C42 3 47 11 53 15C60 21 57 30 58 37C58 47 50 51 44 56C36 61 25 58 17 55C8 51 7 42 5 34C4 24 10 19 15 12C20 6 25 7 31 5Z', I), line('M32 13A19 19 0 1 1 31.9 13', P, 3), line('M24 35C24 24 40 24 40 35C40 42 29 43 26 38M27 26C31 20 44 23 43 35', P, 4)].join('');
const icons: Record<string, string> = {
  'skill.strike': icon(flat('M8 62L2 56L36 20L43 27Z', I), flat('M32 14C40 0 58 0 62 14C66 28 58 42 46 48C50 36 46 26 34 24Z', I), flat('M30 16C20 12 12 18 10 30C18 24 26 24 32 28Z', I), cuts([48, 8, 46, 22], [58, 16, 52, 30], 3, 1.6, P)),
  'skill.cinder-sweep': icon(flat('M4 46C6 20 28 4 60 8C44 12 34 20 32 32C40 26 50 24 60 26C46 32 36 42 34 58C22 62 6 60 4 46Z', I), flat('M14 46C16 34 24 26 36 20C28 30 26 38 28 48C24 54 14 54 14 46Z', P)),
  'skill.rime-lance': icon(flat('M2 62L40 18L46 24ZM36 12L62 2L52 28L44 26L46 20Z', I), bar('M10 26L24 40M12 40L24 40L24 28M38 44L52 56M38 56L40 44L52 42', 4)),
  'skill.forked-spark': icon(flat('M36 0L10 34L26 34L14 64L54 24L36 26L48 0Z', I), cuts([34, 8, 22, 28], [40, 8, 30, 26], 2, 1.6, P)),
  'skill.shoulder-charge': icon(flat('M24 10C36 2 56 10 60 30C62 46 52 60 38 60L30 44L18 46L26 34L16 26L28 24Z', I), bar('M2 18L16 18M2 32L12 32M2 46L14 46', 5), cuts([40, 16, 46, 48], [50, 20, 54, 42], 3, 1.8, P)),
  // A tusk, and the dust of a run.
  'skill.boars-run': icon(flat('M18 62C44 62 62 44 62 18C62 8 58 2 52 0C56 24 44 40 22 42C14 43 10 50 12 56C13 60 15 62 18 62Z', I), bar('M2 14L26 14M2 26L18 26M8 2L30 2', 5), cuts([30, 48, 48, 34], [34, 54, 54, 34], 3, 1.8, P)),
  // The ground, open from end to end.
  'skill.fault-line': icon(flat('M0 22L18 26L22 18L36 26L44 16L64 20L64 6L46 2L30 8L14 4L0 10Z', I), flat('M0 42L16 36L24 46L38 36L46 44L64 34L64 56L44 62L28 56L12 62L0 56Z', I), bar('M8 31L60 27', 3), cuts([12, 44, 20, 56], [50, 46, 56, 54], 3, 1.8, P)),
  'skill.hookline': icon(bar('M4 8C20 8 22 22 30 30', 5), flat('M28 24L40 36C48 44 46 54 36 54C28 54 26 46 30 42C16 44 16 62 36 63C56 62 60 44 46 30L36 18Z', I), flat('M24 48L32 38L38 46Z', I)),
  'skill.slipstep': icon(bar('M4 56C10 24 36 18 46 34', 5), flat('M36 30L60 26L52 50Z', I), bar('M2 40L12 40M10 26L20 28', 4)),
  'skill.stone-oath': icon(flat('M8 8C24 10 40 10 56 8C58 32 52 52 32 63C12 52 6 32 8 8Z', I), flat('M32 17L36 28L47 32L36 36L32 50L28 36L17 32L28 28Z', P)),
  'skill.rally': icon(flat('M10 2L16 2L16 62L10 62Z', I), flat('M18 6C34 0 42 14 60 6L52 22L60 38C42 46 34 32 18 38Z', I), cuts([24, 14, 50, 14], [24, 30, 48, 30], 3, 1.8, P)),
  'skill.red-thread': icon(bar('M6 54C22 30 4 20 22 12C40 6 46 26 32 32C20 38 26 54 42 48C52 44 52 36 60 34', 5), flat('M46 4L62 2L58 18Z', I)),
  // What a people is born with.
  'skill.set-spears': icon(bar('M6 62L16 22M24 62L28 18M42 62L38 18M60 62L50 22', 5), flat('M19 4L26 20L17 26L9 21ZM30 0L36 14L29 22L22 15ZM35 0L42 15L36 22L29 14ZM46 4L56 21L48 26L39 20Z', I), flat('M4 44L60 44L60 52L4 52Z', I), line('M10 48L54 48', P, 2.4)),
  'skill.pin-down': icon(flat('M10 42C10 32 20 30 30 32C44 34 60 42 60 54L60 60L8 60Z', I), bar('M54 2L30 46', 5), flat('M50 0L62 2L60 14L52 18L46 8Z', I), line('M33 41L28 50', P, 4), bar('M14 22L4 16M18 14L12 6', 4)),
  'skill.break-off': icon(flat('M62 6C40 2 20 8 10 26C20 22 26 22 30 24C18 28 12 36 10 46C20 40 28 38 34 40C28 44 24 50 24 58C40 54 58 40 62 6Z', I), cuts([52, 14, 30, 22], [50, 28, 36, 42], 3, 2, P), bar('M2 52L14 62M2 62L8 56', 4)),
  'skill.take-the-blow': icon(flat('M26 14C40 16 52 16 62 12C64 36 58 54 42 63C28 56 22 38 26 14Z', I), flat('M44 24L47 34L56 37L47 41L44 52L40 41L32 37L40 34Z', P), flat('M0 20L16 30L10 32L18 44L4 36L8 34Z', I), flat('M10 4L22 20L16 22L20 30L4 18L12 16Z', I)),
  'skill.wheel': icon(bar('M12 54C0 34 14 10 36 12C50 14 56 26 54 38', 7), flat('M40 34L62 34L54 56Z', I), flat('M22 40C22 32 38 32 38 40C38 46 36 50 34 54L28 54L28 50L26 50C24 48 22 46 22 40Z', I)),
  'skill.spill': icon(flat('M22 2L46 12L42 18C48 30 40 42 28 38C16 34 14 20 22 10L18 8Z', I), line('M24 20C26 26 30 30 36 30', P, 3), flat('M14 36C18 44 20 46 20 50C20 56 8 56 8 50C8 46 10 44 14 36Z', I), flat('M2 58C14 50 26 62 38 56C48 50 56 54 62 58L62 64L2 64Z', I)),
  'skill.wash': icon(flat('M32 0C38 12 46 18 46 28C46 38 40 42 32 42C24 42 18 38 18 28C18 18 26 12 32 0Z', I), line('M26 26C26 32 28 35 33 35', P, 3), bar('M4 16L12 22M60 16L52 22M6 36L14 34M58 36L50 34', 4), flat('M2 52C12 46 22 56 32 51C42 46 52 56 62 50L62 62L2 62Z', I)),
  'skill.heave': icon(flat('M8 62L8 40C8 30 16 28 20 34L24 20C26 14 34 16 32 24L30 36C40 34 46 40 44 48C42 58 34 62 26 62Z', I), flat('M38 2L54 4L60 18L50 28L36 22L32 10Z', I), cuts([44, 8, 42, 20], [54, 10, 50, 22], 2, 2, P), bar('M58 36L62 44M46 34L48 38', 4)),
  'skill.shed-brambles': icon(line('M4 56C14 30 30 58 40 30S58 10 60 6', I, 8), flat('M18 42L8 30L26 36ZM34 44L46 54L42 36ZM40 28L28 16L46 20ZM54 16L64 24L62 8Z', I), dot(24, 22, 6, I), dot(54, 42, 7, I), flat('M2 58C14 50 26 62 38 56C48 50 56 54 62 58L62 64L2 64Z', I)),
  'skill.light': icon(flat('M34 2C44 14 50 22 44 34C40 42 26 44 20 36C14 28 20 22 22 14C26 18 28 22 28 26C34 20 36 12 34 2Z', I), flat('M32 38C26 36 26 30 32 26C36 30 38 36 32 38Z', P), flat('M4 54L22 46L32 52L44 46L60 54L44 63L20 63Z', I), line('M14 55L24 58M36 58L50 54', P, 2.6)),
  'skill.trade-places': icon(flat('M14 2C20 2 24 8 22 14L26 30L4 30L8 14C6 8 8 2 14 2Z', I), flat('M50 34C56 34 60 40 58 46L62 62L40 62L44 46C42 40 44 34 50 34Z', I), bar('M32 10C46 8 52 14 52 22', 5), flat('M44 18L62 18L53 30Z', I), bar('M32 54C18 56 12 50 12 42', 5), flat('M2 46L20 46L11 34Z', I)),
  'skill.dragonfire': icon(flat('M0 12C10 2 24 2 32 10L44 16L30 20L44 26C34 34 18 36 8 30C2 26 -2 18 0 12Z', I), flat('M17 13A3 3 0 1 0 23 13A3 3 0 1 0 17 13Z', P), flat('M34 24C48 22 60 30 64 42C58 38 54 38 52 40C58 46 58 56 50 62C50 54 46 50 40 50C42 56 38 62 30 62C32 54 28 50 22 48C34 46 38 36 34 24Z', I), flat('M40 32C48 34 52 40 52 46C46 42 42 42 38 44C42 40 42 36 40 32Z', P)),
  'skill.wing-beat': icon(flat('M30 50C24 34 12 22 0 20C2 8 14 2 24 8C22 20 26 30 32 38C38 30 42 20 40 8C50 2 62 8 64 20C52 22 40 34 34 50Z', I), line('M8 17C18 20 26 30 31 42M56 17C46 20 38 30 33 42', P, 2.6), bar('M4 44C10 40 16 44 20 50M60 44C54 40 48 44 44 50M14 60C22 54 42 54 50 60', 4)),
  'skill.name-the-judged': icon(flat('M32 64A24 12 0 1 1 32.1 64ZM32 58A16 7 0 1 0 31.9 58Z', I), flat('M28 0L36 0L37 34L44 34L32 50L20 34L27 34Z', I), line('M32 6L32 32', P, 2.6), bar('M12 10L18 20M52 10L46 20', 4)),
  'status.set-spears': icon(bar('M10 62L22 20M32 62L32 18M54 62L42 20', 6), flat('M27 2L32 18L22 26L13 18ZM32 0L40 14L32 24L24 14ZM37 2L51 18L42 26L32 18Z', I)),
  'status.sealed': icon(wax),
  'skill.seal': icon(bar('M1 44L20 38M44 26L63 18', 6), wax),
  'mark.sealed': icon(wax),
  'mark.captive': icon(line('M32 6C52 6 58 20 56 30C54 44 42 48 32 48C22 48 10 44 8 30C6 20 12 6 32 6Z', I, 6), line('M26 48C28 54 36 54 40 48M24 50L12 62M42 50L54 62', I, 6)),
  'status.pinned': icon(bar('M32 26L32 62', 6), flat('M32 2L46 14L46 28L32 20L18 28L18 14Z', I), flat('M8 54C20 46 44 46 56 54L56 62L8 62Z', I), line('M32 48L32 58', P, 3)),
  'status.covered': icon(flat('M32 2A30 30 0 1 1 31.9 2Z', I), line('M32 12A20 20 0 1 1 31.9 12M32 14L32 50M14 32L50 32', P, 4)),
  'status.burning': icon(flat('M32 64C12 64 6 44 16 30C22 24 24 16 22 8C32 12 34 20 34 26C40 18 40 8 36 0C54 10 60 30 56 44C52 58 44 64 32 64Z', I), flat('M32 58C22 58 20 46 28 38C30 46 36 44 36 36C44 42 46 58 32 58Z', P)),
  'status.bleeding': icon(flat('M32 2C42 20 54 32 52 46C50 58 42 63 32 63C22 63 14 58 12 46C10 32 22 20 32 2Z', I), cuts([24, 34, 24, 52], [32, 40, 32, 56], 2, 2.4, P)),
  'status.chilled': icon(bar('M32 4L32 60M8 18L56 46M56 18L8 46M24 8L32 16L40 8M24 56L32 48L40 56', 6)),
  'status.charged': icon(flat('M36 0L10 34L26 34L14 64L54 24L36 26L48 0Z', I)),
  'status.staggered': icon(flat('M32 2L38 22L58 14L44 30L62 42L40 40L36 62L28 42L6 50L20 34L2 20L24 24Z', I)),
  'status.leaderless': icon(bar('M6 10C18 10 20 24 26 30M58 54C46 54 44 40 38 34', 7), flat('M30 12L36 24L30 28L40 40L34 52L24 36L30 32L22 20Z', I), bar('M8 54L18 44M46 20L56 10', 5)),
  'status.ward': icon(flat('M8 8C24 10 40 10 56 8C58 32 52 52 32 63C12 52 6 32 8 8Z', I), flat('M18 18C26 20 38 20 46 18C46 34 42 44 32 51C22 44 18 34 18 18Z', P)),
  'status.burdened': icon(flat('M8 26C6 20 9 17 14 17L30 17C35 17 38 20 36 26L40 54C40 59 37 62 32 62L12 62C7 62 4 59 4 54Z', I), line('M8 32C16 38 28 38 36 32M14 34L14 44M30 34L30 44', P, 3.4), flat('M34 10L46 10L46 0L64 14L46 28L46 18L34 18Z', I)),
  'mark.move': icon(flat('M14 2L36 2C36 18 40 26 54 32C62 36 62 46 60 50L12 50ZM10 54L60 54L60 61L10 61Z', I), cuts([20, 10, 20, 40], [30, 10, 32, 40], 3, 1.8, P)),
  'mark.falls': icon(flat('M32 2C12 2 4 16 6 30C8 40 14 42 16 46L16 56L48 56L48 46C50 42 56 40 58 30C60 16 52 2 32 2Z', I), flat('M14 26C16 18 28 20 28 30C26 38 14 36 14 26ZM50 26C48 18 36 20 36 30C38 38 50 36 50 26ZM29 42L32 36L35 42Z', P), line('M24 48L24 56M32 48L32 56M40 48L40 56', P, 3)),
  // A pack, and one that is put down.
  // What weighs, and what takes up room: a weight with its ring, and a chest of four drawers.
  'mark.load': icon(flat('M32 2C40 2 46 8 46 16C46 18 45.500 20 45 22L50 22L60 60L4 60L14 22L19 22C18.500 20 18 18 18 16C18 8 24 2 32 2ZM32 9C28 9 25 12 25 16C25 18.500 26 20.500 27.500 22L36.500 22C38 20.500 39 18.500 39 16C39 12 36 9 32 9Z', I), line('M22 42L42 42', P, 5)),
  'mark.slots': icon(flat('M4 8L60 6L60 58L4 60Z', I), flat('M10 14L29 13L29 30L10 30ZM35 13L54 12L54 30L35 30ZM10 36L29 36L29 53L10 54ZM35 36L54 36L54 52L35 53Z', P), line('M16 20L23 20M41 20L48 20M16 43L23 43M41 43L48 43', I, 4)),
  'mark.craved': icon(flat('M32 2L41 22L62 24L46 38L51 60L32 48L13 60L18 38L2 24L23 22Z', I)),
  'mark.pack': icon(flat('M16 22C14 16 18 12 24 12L40 12C46 12 50 16 48 22L52 52C52 58 48 62 42 62L22 62C16 62 12 58 12 52Z', I), flat('M12 10C10 4 14 1 20 1L44 1C50 1 54 4 52 10C50 15 14 15 12 10Z', I), line('M17 32C26 38 38 38 47 32M24 34L24 44M40 34L40 44', P, 3.4)),
  'mark.down': icon(flat('M32 30L17 14L26 14L26 0L38 0L38 14L47 14Z', I), flat('M14 36C18 34 24 34 27 36L32 41L37 36C40 34 46 34 50 36L56 54C57 60 54 62 50 62L14 62C10 62 7 60 8 54Z', I), line('M15 48C26 54 38 54 49 48', P, 3.2)),
  'mark.hold': icon(flat('M10 2L54 2L54 10L50 10C50 26 40 28 36 32C40 36 50 38 50 54L54 54L54 62L10 62L10 54L14 54C14 38 24 36 28 32C24 28 14 26 14 10L10 10Z', I), flat('M22 14L42 14C40 22 34 24 32 28C30 24 24 22 22 14ZM22 54C24 46 32 44 32 38C32 44 40 46 42 54Z', P)),
  'mark.leave': icon(flat('M4 4L34 4L34 14L14 14L14 50L34 50L34 60L4 60Z', I), flat('M24 26L42 26L42 12L62 32L42 52L42 38L24 38Z', I)),
  'mark.end': icon(flat('M4 8C18 2 28 6 32 12C36 6 46 2 60 8L60 54C46 48 36 52 32 60C28 52 18 48 4 54Z', I), line('M32 14L32 54', P, 3), cuts([12, 18, 26, 18], [12, 40, 26, 42], 4, 1.5, P), flat('M40 24L52 32L40 40Z', P)),
  'mark.back': icon(flat('M26 2L26 16C48 14 62 28 60 60C52 44 42 38 26 40L26 54L2 28Z', I)),
  'mark.reach': icon(flat('M4 14L12 14L12 50L4 50ZM52 14L60 14L60 50L52 50Z', I), bar('M16 32L48 32', 6), flat('M26 20L26 44L12 32ZM38 20L38 44L52 32Z', I)),
  'mark.no': icon(flat('M32 2A30 30 0 1 1 31.9 2ZM32 12A20 20 0 1 0 32.1 12Z', I), line('M15 15L49 49', I, 10)),
  'mark.play': icon(flat('M14 6L58 32L14 58Z', I)),
  'mark.skip': icon(flat('M4 8L30 32L4 56ZM28 8L54 32L28 56ZM54 8L62 8L62 56L54 56Z', I)),
  'mark.health': icon(flat('M32 60C10 44 2 32 4 18C6 4 24 2 32 16C40 2 58 4 60 18C62 32 54 44 32 60Z', I), cuts([14, 14, 12, 32], [24, 12, 24, 40], 3, 1.8, P)),
  'mark.bodies': icon(flat('M32 6C40 6 44 14 42 22C40 30 24 30 22 22C20 14 24 6 32 6ZM14 60C12 42 20 32 32 32C44 32 52 42 50 60Z', I), flat('M11 16C17 16 19 22 18 27C17 32 7 32 5 27C4 22 6 16 11 16ZM1 56C0 42 6 36 13 36C9 42 8 50 8 56ZM53 16C59 16 61 22 60 27C59 32 48 32 46 27C45 22 48 16 53 16ZM63 56C64 42 58 36 51 36C55 42 56 50 56 56Z', I)),
  'mark.speed': icon(flat('M2 40C22 38 34 26 40 4C52 10 62 26 60 44C50 42 42 46 36 54C26 58 12 54 2 40Z', I), cuts([44, 16, 20, 44], [56, 34, 34, 50], 4, 1.8, P)),
  'mark.quill': icon(flat('M60 2C30 4 14 22 12 46L4 62L10 62L18 50C40 48 58 30 60 2Z', I), line('M52 12C36 22 26 34 18 48', P, 3)),
  // A rein nobody holds, a way that bends off on its own, and a heart with a blade in it.
  'mark.rein': icon(bar('M4 10C22 8 14 46 30 50C44 53 42 34 52 36', 7), bar('M52 36L62 30M52 36L63 38M52 36L60 46', 4)), 'mark.astray': icon(bar('M6 58C6 34 20 22 34 26C48 30 42 48 32 44C22 40 32 20 48 14', 7), flat('M40 2L62 8L50 26Z', I)),
  'mark.wild': icon(flat('M32 60C10 44 2 32 4 18C6 4 24 2 32 16C40 2 58 4 60 18C62 32 54 44 32 60Z', I), flat('M44 4L50 10L36 30L40 36L24 52L28 38L22 32Z', P)),
  'mark.pen': icon(flat('M58 4C40 6 22 20 14 42L8 58L12 60L20 44C40 42 56 26 58 4Z', I), line('M20 44L44 18', P, 3)),
  'mark.fast': icon(flat('M14 28L14 20C14 8 22 2 32 2C42 2 50 8 50 20L50 28L54 28L54 60L10 60L10 28ZM22 28L42 28L42 20C42 14 38 10 32 10C26 10 22 14 22 20Z', I), flat('M32 36C36 36 38 39 37 42C37 44 35 45 35 46L36 53L28 53L29 46C27 44 27 44 27 42C26 39 28 36 32 36Z', P)),
  'mark.left': icon(flat('M42 4L50 14L32 32L50 50L42 60L14 32Z', I)),
  'mark.right': icon(flat('M22 4L14 14L32 32L14 50L22 60L50 32Z', I)),
  'mark.sound': icon(flat('M4 22L16 22L34 6L34 58L16 42L4 42Z', I), bar('M42 20C48 26 48 38 42 44M50 12C62 24 62 40 50 52', 5)),
  'mark.music': icon(flat('M24 8L56 2L56 16L24 22Z', I), bar('M26 12L26 50M53 8L53 44', 6), `<ellipse cx="18" cy="51" rx="12" ry="9" transform="rotate(-18 18 51)" fill="${I}"/><ellipse cx="45" cy="45" rx="12" ry="9" transform="rotate(-18 45 45)" fill="${I}"/>`),
  'mark.silent': icon(flat('M4 22L16 22L34 6L34 58L16 42L4 42Z', I), bar('M42 22L60 42M60 22L42 42', 5)),
};

const byTag: Record<string, string> = { Fire: 'skill.cinder-sweep', Frost: 'skill.rime-lance', Storm: 'skill.forked-spark', Guard: 'skill.stone-oath', Order: 'skill.rally', Travel: 'skill.slipstep' };
/** Art by id; a skill without its own picture borrows one from its tags. */
export const iconOf = (id: string, tags: readonly string[] = []): string => icons[id] ?? icons[byTag[tags.find(t => byTag[t]) ?? ''] ?? 'skill.strike']!;

const ofNumber: Record<string, string> = { health: 'mark.health', hp: 'mark.health', armour: 'skill.stone-oath', move: 'mark.move', speed: 'mark.speed', load: 'mark.load', slots: 'mark.slots', bodies: 'mark.bodies', damage: 'skill.strike' };
/** The picture of one number, by its id: `hero/health`, `hero/skill.strike/damage`. A skill's number wears the skill. */
export const numberIconOf = (id: string): string => { const way = id.split('/'), skill = way.find(w => w.startsWith('skill.')); return icons[skill ?? ofNumber[way.at(-1)!] ?? 'mark.hold'] ?? icons['skill.strike']!; };

/** It has a picture of its own, so it can be told by that alone. */
export const isPictured = (id: string): boolean => id.split('/').some(w => w.startsWith('skill.')) || id.split('/').at(-1)! in ofNumber;

/** Flat ink per status, for badges and words on the field. */
const statusInk: Record<string, string> = { 'status.burdened': '#9c5a24', 'status.burning': '#ea4f24', 'status.bleeding': '#a52a48', 'status.chilled': '#359fce', 'status.charged': '#7c55dc', 'status.staggered': '#53647a', 'status.ward': '#c98d17', 'status.set-spears': '#3f6f4a', 'status.pinned': '#8a5a32', 'status.covered': '#2f6f9a', 'status.leaderless': '#6a4f86', 'status.sealed': '#a52a48' };
export const inkOf = (status: string): string => statusInk[status] ?? '#564d63';
