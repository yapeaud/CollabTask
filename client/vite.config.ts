import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Port autorisé par le serveur (FRONTEND_URLS) et utilisé dans les liens des emails
    port: 5173,
    strictPort: true,
    // En développement, /api est transmis à l'API Express : le front et l'API
    // partagent la même origine, donc le cookie de refresh token fonctionne sans CORS
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
