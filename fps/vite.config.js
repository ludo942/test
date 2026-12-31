import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'esnext', assetsInlineLimit: 0, chunkSizeWarningLimit: 6000 }, server: { hmr: false, fs: { strict: false } } });
