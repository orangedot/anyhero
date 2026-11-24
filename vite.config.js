import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Production origin. Override while DNS is being set up:
//   VITE_API_ORIGIN=https://your-worker.workers.dev npm run dev
const API_ORIGIN = process.env.VITE_API_ORIGIN || 'https://anyhero.org'

export default defineConfig({
  plugins: [react()],
  // Essential for Tone.js and Workers
  server: {
    proxy: {
      '/api': {
        target: API_ORIGIN,
        changeOrigin: true
      }
    },
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }
  }
})
