import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The dev server forwards /api to the Spring Boot backend so the browser sees
// one origin and the SSE stream works without CORS headaches.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8090',
        changeOrigin: true,
      },
    },
  },
})
