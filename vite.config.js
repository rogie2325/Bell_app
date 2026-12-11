import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// The no-login Bell Live demo (/demo/live/try) is built in only where it can't
// reach real users: the dev server, Vercel preview builds, or a build with no
// Supabase settings. A production build with Supabase leaves it out entirely.
function liveDemoOn(command, mode) {
  if (command === 'serve') return true
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  if (env.VERCEL_ENV === 'production') return false
  return env.VERCEL_ENV === 'preview' || !env.VITE_SUPABASE_URL
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  define: { __BELL_LIVE_DEMO__: JSON.stringify(liveDemoOn(command, mode)) },
  // DEMO_HTTP=1 serves plain http: localhost is already a secure context for camera and mic
  plugins: process.env.DEMO_HTTP ? [react()] : [react(), basicSsl()],
  base: '/',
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
}))
