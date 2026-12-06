import { defineConfig } from 'vite';

// base './' so the build runs from any path (a subfolder, a preview link, the home server).
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } });
