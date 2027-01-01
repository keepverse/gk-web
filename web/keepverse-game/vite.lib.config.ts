import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

const screens = readdirSync('src/screens');

/** One file per screen for a foreign host, plus the shell, the kit and the fixture. Shared code is split out. */
export default defineConfig({
  build: {
    outDir: 'dist/lib', target: 'es2023',
    lib: { formats: ['es'], entry: { ...Object.fromEntries(screens.map(s => [s, `src/screens/${s}/index.ts`])), game: 'src/shell/index.ts', kit: 'src/kit/index.ts', fixture: 'src/fixture/index.ts', remote: 'src/remote/index.ts' } },
  },
});
