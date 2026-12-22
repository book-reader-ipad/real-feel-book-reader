import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png', 'samples/**/*'],
      manifest: {
        name: 'Folio — Private Book Reader',
        short_name: 'Folio',
        description:
          'A private, local-first book reader for iPad and web. Open PDF, EPUB, and TXT files directly on device with zero account or upload.',
        theme_color: '#F7F5F0',
        background_color: '#F7F5F0',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        // Precache woff2 (supported by every modern browser/iPad) and skip duplicate legacy .woff files
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,mjs,pdf,epub,txt}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/\.(?:mjs|js|css|pdf|epub|txt|png|svg|woff2)$/i],
      },
    }),
  ],
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'pdfjs', test: /node_modules[\\/]pdfjs-dist/ },
            { name: 'epubjs', test: /node_modules[\\/](epubjs|jszip)/ },
          ],
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
});
