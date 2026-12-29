import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = '/Texture-pack/';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'DENDY CLASSIC',
        short_name: 'DENDY',
        description: 'Твоя 8-битная игровая коллекция',
        theme_color: '#11131b',
        background_color: '#11131b',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        icons: [{ src: `${base}icon.svg`, sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,webmanifest}'],
        navigateFallback: `${base}index.html`
      }
    })
  ],
  build: { outDir: 'dist', sourcemap: true }
});
