import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { splash } from './src/pemuat.js'
import { firebaseConfig } from './src/firebaseConfig.js'

const appVersion = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12)
  || process.env.GITHUB_SHA?.slice(0, 12)
  || 'local'

export default defineConfig({
  plugins: [react(), {
    name: 'layar-pemuatan',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('<!--pemuat-->', () => splash).replace('/*pemuat-css*/', () => ['src/baru/lari.css', 'src/pemuat.css'].map(f => readFileSync(f, 'utf8')).join('\n')),
    },
  }, {
    name: 'firebase-auth-init',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'firebase-init.json',source:JSON.stringify(firebaseConfig)})
    },
  }],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (id.includes('firebase')) return 'firebase-vendor';
          if (id.includes('recharts') || id.includes('d3-')) return 'charts-vendor';
          if (id.includes('pdfjs-dist')) return 'pdf-vendor';
          if (/\/node_modules\/(mathjs|typed-function|complex\.js|fraction\.js|decimal\.js|seedrandom|tiny-emitter|escape-latex|javascript-natural-sort)\//.test(id)) return 'calculator-vendor';
          return 'vendor';
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
