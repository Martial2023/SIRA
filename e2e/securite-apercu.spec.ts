import { expect, test } from '@playwright/test';

/**
 * Version publiée (build normal, port 4173) : le mode aperçu est inexistant
 * et ne peut être activé ni par l'URL, ni par un cookie, ni par le stockage du navigateur.
 */
test.describe('Version publiée — mode aperçu impossible à activer', () => {
  test('aucune bannière, routes d’aperçu inconnues, écrans privés protégés', async ({ page, context }) => {
    await context.addCookies([{ name: 'c4a.apercu.profil', value: 'ong-approuvee', url: 'http://localhost:4173' }]);
    await page.addInitScript(() => {
      sessionStorage.setItem('c4a.apercu.profil', 'ong-approuvee');
      localStorage.setItem('c4a.apercu.profil', 'ong-approuvee');
      localStorage.setItem('mode', 'apercu');
    });
    await page.goto('/?mode=apercu&apercu=1');
    await page.locator('h1').waitFor();
    await expect(page.getByText(/MODE APERÇU|Aperçu développeur|Profil fictif/)).toHaveCount(0);

    for (const chemin of ['/apercu/moderation?mode=apercu', '/catalogue']) {
      await page.goto(chemin);
      await expect(page).toHaveURL('/');
    }
    await page.goto('/studio/espace?mode=apercu');
    await expect(page).toHaveURL(/\/studio\/connexion\?suite=%2Fstudio%2Fespace/);
    await page.goto('/app/profil?apercu=1');
    await expect(page).toHaveURL(/\/app\/(onboarding|connexion)\?suite=%2Fapp%2Fprofil/);
  });
});
