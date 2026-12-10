import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Mode B « intégration » (`npm run dev:integration`) : le frontend appelle `/api`, relayé ici vers NestJS.
 * Navigateur, frontend et API partagent ainsi la même origine : le cookie de session reste HttpOnly + SameSite=Lax,
 * sans CORS. Cible modifiable par C4A_API_CIBLE (tests e2e sur un autre port).
 */
const relaisApi = { '/api': { target: process.env.C4A_API_CIBLE ?? 'http://127.0.0.1:3000', changeOrigin: false } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: relaisApi },
  preview: { proxy: relaisApi },
})
