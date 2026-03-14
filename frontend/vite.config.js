import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Backend URL for proxy (set by root dev script when backend uses alternate port)
const backendUrl = process.env.VITE_BACKEND_URL || 'http://localhost:3001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
      },
    },
  },
})
