import { defineConfig } from 'vite';

const screens = ['title', 'creation', 'camp', 'contracts', 'battle', 'drop', 'hero', 'tree'];

export default defineConfig({
  base: './',
  // `npm run play` talks to a running Keepverse.Server.
  server: { proxy: { '/api': process.env['KEEPVERSE_URL'] ?? 'http://127.0.0.1:5090' } },
  build: { outDir: 'dist/app', target: 'es2023', rollupOptions: { input: ['index.html', 'embed/element.html', ...screens.map(s => `embed/${s}.html`)] } },
});
