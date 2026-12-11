import { defineConfig } from '@playwright/test';

/**
 * Tests de TOUS les formulaires, frontend construit en mode « integration » (API attendue sur /api),
 * avec des réponses serveur SIMULÉES par Playwright (aucune base de données, aucun backend lancé).
 * Les réponses imitent exactement celles de NestJS (codes HTTP, corps, corps vides) : on vérifie ce que
 * chaque formulaire envoie et ce qu'il affiche pour chaque réponse possible (succès, refus, panne, coupure).
 * Le relais /api pointe vers un port fermé : une requête oubliée par les simulations échoue au lieu
 * d'atteindre un vrai serveur.
 * Lancement : `npm run test:e2e:formulaires`.
 */
const FRONT = 'http://localhost:5176';

export default defineConfig({
  testDir: './e2e-formulaires',
  outputDir: './e2e-formulaires/.resultats',
  fullyParallel: true,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { channel: 'chrome', baseURL: FRONT, locale: 'fr-FR' },
  webServer: {
    command: 'npx vite build --mode integration --outDir dist-formulaires && npx vite preview --outDir dist-formulaires --port 5176 --strictPort',
    url: FRONT,
    env: { C4A_API_CIBLE: 'http://127.0.0.1:9' },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
