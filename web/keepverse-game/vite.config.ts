import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // `npm run play` talks to a running Keepverse.Server.
  server: { proxy: { '/api': process.env['KEEPVERSE_URL'] ?? 'http://127.0.0.1:5090' } },
  build: { outDir: 'dist/app', target: 'es2023', rollupOptions: { input: ['index.html', 'embed/battle.html', 'embed/element.html'] } },
});
