import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Served from https://zvictory.github.io/hifz-daftari/, so every URL is relative to that base.
export default defineConfig({
  base: '/hifz-daftari/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable.png'],
      manifest: {
        name: 'Hifz daftari',
        short_name: 'Hifz',
        description: 'Kunlik sabaq, sabqi va manzil daftari',
        lang: 'uz',
        start_url: '/hifz-daftari/',
        scope: '/hifz-daftari/',
        display: 'standalone',
        background_color: '#0e4a40',
        theme_color: '#0e4a40',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // quran-uthmani.txt (1.4 MB) and lugat/lugat.json (0.6 MB) are precached so the mushaf text and the
        // dictionary work offline from the first visit.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,txt}', 'lugat/*.json'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin.includes('fonts.g'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'fonts' },
          },
          {
            // The 604 mushaf page images (~60 MB) are not precached: each is kept after its first view.
            urlPattern: ({ url }) => url.pathname.includes('/mushaf/'),
            handler: 'CacheFirst',
            options: { cacheName: 'mushaf', expiration: { maxEntries: 604 } },
          },
        ],
      },
    }),
  ],
});
