import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { outDir: 'dist/app', target: 'es2023', rollupOptions: { input: ['index.html', 'embed/battle.html', 'embed/element.html'] } },
});
