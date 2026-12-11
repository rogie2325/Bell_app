import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  // DEMO_HTTP=1 serves plain http: localhost is already a secure context for camera and mic
  plugins: process.env.DEMO_HTTP ? [react()] : [react(), basicSsl()],
  base: '/',
  // the /videos drafts page ships in preview and local builds, never production
  define: { __PROMO_PREVIEW__: JSON.stringify(process.env.VERCEL_ENV !== 'production') },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  optimizeDeps: {
    include: ['@livekit/components-react', '@livekit/components-styles']
  },
  server: {
    // build output must not trigger a reload of the open dev page
    watch: { ignored: ['**/dist/**'] },
    host: '0.0.0.0',
    port: 5174,
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '8e85e271b721.ngrok-free.app',
      '.ngrok-free.app'
    ],
    proxy: {
      '/api': {
        target: process.env.BELL_API_URL || 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  },
})