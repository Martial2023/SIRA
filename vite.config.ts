import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Mode B « intégration » (`npm run dev:integration`) : le frontend appelle `/api`, relayé ici vers NestJS.
 * Navigateur, frontend et API partagent ainsi la même origine : le cookie de session reste HttpOnly + SameSite=Lax,
 * sans CORS. Cible modifiable par C4A_API_CIBLE (tests e2e sur un autre port).
 */
const relaisApi = { '/api': { target: process.env.C4A_API_CIBLE ?? 'http://127.0.0.1:3000', changeOrigin: false } }

/**
 * Console d'administration : application séparée (`admin/index.html`), servie en développement sur `/admin/`
 * et construite à part (`npm run build:admin` → `dist-admin/`). Elle n'entre jamais dans `dist/` (version publique) ;
 * seule la construction d'intégration (tests sur la base de test) l'embarque à côté de l'application.
 */
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: { proxy: relaisApi },
  preview: { proxy: relaisApi },
  ...(mode === 'admin' ? { build: { outDir: 'dist-admin', rollupOptions: { input: 'admin/index.html' } } } : {}),
  // Tests d'intégration (React → NestJS → base de test) : la console est construite avec l'application pour être testée.
  ...(mode === 'integration' ? { build: { rollupOptions: { input: { main: 'index.html', admin: 'admin/index.html' } } } } : {}),
}))
