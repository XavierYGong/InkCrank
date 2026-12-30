import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: ['chrome114', 'safari16.4', 'firefox118'],
    assetsInlineLimit: 80000,
    chunkSizeWarningLimit: 850,
  },
})
