import { resolve } from 'node:path';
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
      includeAssets: ['assets/img/*.png', 'assets/icon.svg'],
      manifest: {
        name: "The Realm's Herald — Mancos&Dragons",
        short_name: "Realm's Herald",
        description:
          'Suite modular Local-First de herramientas narrativas y documentos diegéticos para Dungeon Masters.',
        theme_color: '#121417',
        background_color: '#121417',
        display: 'standalone',
        lang: 'es',
        icons: [
          {
            src: 'assets/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src/core'),
      '@shared': resolve(__dirname, 'src/shared'),
      '@modules': resolve(__dirname, 'src/modules'),
      '@app': resolve(__dirname, 'src/app'),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          data: ['dexie', 'zod', 'dompurify'],
        },
      },
    },
  },
});
