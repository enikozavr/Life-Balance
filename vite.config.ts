import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ base: process.env.GITHUB_ACTIONS ? '/Life-Balance/' : '/', plugins: [react(), tailwindcss(), VitePWA({ registerType: 'prompt', includeAssets: ['icons/apple-touch-icon.png'], manifest: { name: 'Life Balance', short_name: 'Life Balance', lang: 'uk', start_url: './', scope: './', display: 'standalone', background_color: '#f6f7f5', theme_color: '#f6f7f5', icons: [{src:'icons/icon-192.png',sizes:'192x192',type:'image/png'},{src:'icons/icon-512.png',sizes:'512x512',type:'image/png'}] }, workbox: { navigateFallback: 'index.html', globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'], cleanupOutdatedCaches: true } })], test: { environment: 'jsdom', setupFiles: './tests/setup.ts' } });
