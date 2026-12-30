import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  root: import.meta.dirname,
  build: {
    manifest: true,
    rollupOptions: {
      input: {
        console: import.meta.dirname + '/index.html',
        atlas: import.meta.dirname + '/atlas.html',
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
});
