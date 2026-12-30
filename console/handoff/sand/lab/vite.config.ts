import { defineConfig } from 'vite';
export default defineConfig({ base: './', root: __dirname, build: { outDir: '/tmp/sand-dist', emptyOutDir: true } });
