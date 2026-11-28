import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// `vite build --mode web` makes a single-file website build (fonts from Google Fonts,
// no lazy chunks). The default build is the Android (Capacitor) app with bundled fonts.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      'app-fonts': fileURLToPath(new URL(mode === 'web' ? './src/fonts-web.css' : './src/fonts.css', import.meta.url)),
    },
  },
  build: mode === 'web'
    ? { outDir: 'dist-web', assetsInlineLimit: 100000000, cssCodeSplit: false, rollupOptions: { output: { inlineDynamicImports: true } } }
    : {},
}));
