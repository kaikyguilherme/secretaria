import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // O manifest é declarado aqui; o plugin gera o manifest.webmanifest no build
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Clube CMC',
        short_name: 'Clube CMC',
        description: 'Clube do Centro Marechal Cantuária',
        theme_color: '#0D2818',
        background_color: '#0D2818',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});