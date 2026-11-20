import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Essential for Tone.js and Workers
  server: {
    proxy: {
      '/api': {
        target: 'https://kalimba-hero.steffen-klaue.workers.dev',
        changeOrigin: true
      }
    },
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }
  }
})