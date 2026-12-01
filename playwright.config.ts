import { defineConfig } from '@playwright/test';

/**
 * Tests de bout en bout sur le build de production (`vite preview`).
 * Utilise le Chrome installÃ© sur le poste (`channel: 'chrome'`) : aucun navigateur Ã  tÃ©lÃ©charger.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.resultats',
  fullyParallel: true,
  // Certains tests parcourent 9 pages (polices web chargées depuis Google Fonts) : 30 s ne suffisent pas sous charge.
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    // Toujours reconstruire : rÃ©utiliser un serveur dÃ©jÃ  lancÃ© testerait un build pÃ©rimÃ©.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
