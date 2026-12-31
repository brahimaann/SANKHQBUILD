import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  root: import.meta.dirname,
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/archive/**'] } },
  build: {
    manifest: true,
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
});
