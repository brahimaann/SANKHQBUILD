import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  root: import.meta.dirname,
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
