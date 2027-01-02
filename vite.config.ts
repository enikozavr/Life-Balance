import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/Life-Balance/' : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Life Balance',
        short_name: 'Life Balance',
        lang: 'uk',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#090909',
        theme_color: '#171717',
        icons: [{ src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }]
      },
      workbox: { navigateFallback: 'index.html', globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'], cleanupOutdatedCaches: true }
    })
  ]
});
