import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 6000 }, server: { hmr: false, fs: { strict: false } } });
