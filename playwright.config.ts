import { defineConfig } from '@playwright/test';

/**
 * Tests de bout en bout sur des builds de production (`vite preview`), avec le Chrome installé (`channel: 'chrome'`).
 *
 * Deux versions sont servies :
 * - « publique » (port 4173) : la version réellement publiée — les espaces privés exigent une connexion,
 *   qui n'aboutit jamais tant que le backend n'est pas branché ;
 * - « apercu » (port 4174, `--mode apercu`) : version développeur jamais publiée, où les écrans protégés
 *   sont visibles pour tester leur interface (bannière permanente).
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.resultats',
  fullyParallel: true,
  // Certains tests parcourent 9 pages (polices web chargées depuis Google Fonts) : 30 s ne suffisent pas sous charge.
  timeout: 60_000,
  // Écrans chargés à la demande : sous la charge de la suite complète, 5 s ne suffisent pas toujours
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { channel: 'chrome' },
  projects: [
    {
      name: 'publique',
      testIgnore: /(stabilisation|espace|pwa-lot-a|pwa-lot-b|pwa-lot-c|apercu-profils)\.spec\.ts/,
      use: { baseURL: 'http://localhost:4173' },
    },
    {
      name: 'apercu',
      testMatch: /(stabilisation|espace|pwa-lot-a|pwa-lot-b|pwa-lot-c|apercu-profils)\.spec\.ts/,
      use: { baseURL: 'http://localhost:4174' },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      // Toujours reconstruire : réutiliser un serveur déjà lancé testerait un build périmé.
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npx vite build --mode apercu --outDir dist-apercu && npx vite preview --mode apercu --outDir dist-apercu --port 4174 --strictPort',
      url: 'http://localhost:4174',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
