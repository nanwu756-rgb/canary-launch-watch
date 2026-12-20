import { defineConfig } from 'vite'

export default defineConfig({
  worker: { format: 'es' },
  build: { rollupOptions: { input: ['index.html','room.html','pilot.html','moderator.html','signal.html','src/signal-element.js'],
    output: {entryFileNames: chunk=>chunk.name==='signal-element'?'assets/canary-signal.js':'assets/[name]-[hash].js'} }, assetsInlineLimit: 0, target: 'es2022', chunkSizeWarningLimit: 2000 },
  preview: { headers: {
    'Content-Security-Policy': "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; form-action 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff'
  } }
})
