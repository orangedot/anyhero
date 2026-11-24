import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_ORIGIN = process.env.VITE_API_ORIGIN || 'https://anyhero.org'

function inlineMainCssPlugin() {
  return {
    name: 'inline-main-css',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      if (!ctx || !ctx.bundle) return html
      let out = html
      for (const [fileName, asset] of Object.entries(ctx.bundle)) {
        if (asset.type === 'asset' && fileName.endsWith('.css')) {
          const escaped = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const re = new RegExp(`<link[^>]+href=["']/${escaped}["'][^>]*>`)
          if (re.test(out)) {
            out = out.replace(re, `<style>${asset.source}</style>`)
          }
        }
      }
      return out
    }
  }
}

export default defineConfig({
  plugins: [react(), inlineMainCssPlugin()],
  build: {
    sourcemap: true,
    modulePreload: {
      resolveDependencies(filename, deps) {
        return deps.filter((dep) => !dep.includes('three-vendor') && !dep.includes('StageCanvas'))
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('preload-helper')) {
            return 'react-vendor'
          }
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'react-vendor'
            }
            if (id.includes('/node_modules/three/')) {
              return 'three-vendor'
            }
            if (
              id.includes('/tone/') ||
              id.includes('/@tonejs/') ||
              id.includes('/ml5/')
            ) {
              return 'audio-vendor'
            }
          }
          if (
            id.includes('/src/utils/kalimbaAudio') ||
            id.includes('/src/utils/midiLoader')
          ) {
            return 'audio-vendor'
          }
        }
      }
    }
  },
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
