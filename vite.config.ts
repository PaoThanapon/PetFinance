import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallbackDenylist: [/^\/__\//],
      },
      manifest: {
        name: 'PetFinance',
        short_name: 'PetFinance',
        description: 'จดรายจ่าย หารบิล และเลี้ยงแมวด้วยกันสองคน',
        lang: 'th',
        display: 'standalone',
        start_url: '/',
        background_color: '#ffbd38',
        theme_color: '#ffbd38',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/*.test.ts'], fileParallelism: false },
})
