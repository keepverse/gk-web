import displayLatin from '@fontsource/grenze-gotisch/files/grenze-gotisch-latin-700-normal.woff2?url';
import displayVietnamese from '@fontsource/grenze-gotisch/files/grenze-gotisch-vietnamese-700-normal.woff2?url';
import textLatin from '@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2?url';
import textVietnamese from '@fontsource/alegreya-sans/files/alegreya-sans-vietnamese-500-normal.woff2?url';
import boldLatin from '@fontsource/alegreya-sans/files/alegreya-sans-latin-800-normal.woff2?url';
import boldVietnamese from '@fontsource/alegreya-sans/files/alegreya-sans-vietnamese-800-normal.woff2?url';

const latin = 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+2212,U+2215';
const vietnamese = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9,U+20AB';
let loading: Promise<unknown> | null = null;

/** Fonts belong to the document, not to a shadow root, so they are added from here once. */
export function loadFonts(): Promise<unknown> {
  return (loading ??= Promise.all(([
    ['Grenze Gotisch', displayLatin, '700', latin], ['Grenze Gotisch', displayVietnamese, '700', vietnamese],
    ['Alegreya Sans', textLatin, '500', latin], ['Alegreya Sans', textVietnamese, '500', vietnamese],
    ['Alegreya Sans', boldLatin, '800', latin], ['Alegreya Sans', boldVietnamese, '800', vietnamese],
  ] as const).map(([family, url, weight, unicodeRange]) => {
    const face = new FontFace(family, `url(${url})`, { weight, unicodeRange, display: 'swap' });
    document.fonts.add(face);
    return face.load().catch(() => null);
  })));
}
