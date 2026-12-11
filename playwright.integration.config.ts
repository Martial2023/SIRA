import { defineConfig } from '@playwright/test';

/**
 * MODE B — tests de bout en bout React → NestJS → PostgreSQL (base de TEST `care4all_test`, api/.env.test).
 * Lancement : `npm run test:e2e:integration` (PostgreSQL doit être démarré).
 * - API NestJS compilée, sur le port 3100 ;
 * - frontend construit en mode « integration », servi sur le port 5174 ; `/api` est relayé vers l'API.
 * Les comptes de test sont recréés avant la suite (global-setup), avec un mot de passe propre aux tests.
 */
const API = 'http://127.0.0.1:3100';
const FRONT = 'http://localhost:5174';

export default defineConfig({
  testDir: './e2e-integration',
  outputDir: './e2e-integration/.resultats',
  globalSetup: './e2e-integration/preparer-base.ts',
  // Une seule base partagée : les tests s'exécutent un par un pour rester déterministes.
  workers: 1,
  // Délais larges : la base peut être distante (Neon, Frankfurt) et la connexion internet lente.
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  use: { channel: 'chrome', baseURL: FRONT },
  webServer: [
    {
      command: 'npx nest build && npx dotenv -e .env.test -- node dist/main.js',
      cwd: './api',
      url: `${API}/api/sante`,
      // Variables vides : Prisma ne complète pas avec api/.env (réglages de développement) ; .env.test reste la seule source.
      env: { PORT: '3100', ORIGINES_AUTORISEES: FRONT, LIMITE_AUTH_PAR_MINUTE: '1000', CONFIRMATION_TEST_AUTO_SECONDES: '', SMTP_URL: '', EMAIL_EXPEDITEUR: '', URL_APPLICATION: '' },
      reuseExistingServer: false,
      // Démarrage : l'API attend une base distante joignable (/api/sante en 200) ; réseau parfois très lent.
      timeout: 600_000,
    },
    {
      command: 'npx vite build --mode integration --outDir dist-integration && npx vite preview --outDir dist-integration --port 5174 --strictPort',
      url: FRONT,
      env: { C4A_API_CIBLE: API },
      reuseExistingServer: false,
      // Démarrage : l'API attend une base distante joignable (/api/sante en 200) ; réseau parfois très lent.
      timeout: 600_000,
    },
  ],
});
