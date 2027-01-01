import { defineConfig } from 'vite';

// base './' so the built dist/ folder works from any sub-path (itch.io, GitHub Pages).
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 900 },
});
