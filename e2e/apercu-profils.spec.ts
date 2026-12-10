import { expect, test, type Page } from '@playwright/test';

/**
 * MODE APERÇU (build `--mode apercu`, port 4174) : profils fictifs et règles d'accès simulées.
 * Aucune requête serveur, aucun jeton : le profil ne change que l'affichage de l'aperçu.
 */

async function choisirProfil(page: Page, libelle: string) {
  await page.goto('/');
  const choix = page.getByRole('note', { name: 'Mode aperçu' }).getByRole('combobox');
  await Promise.all([page.waitForEvent('load'), choix.selectOption({ label: libelle })]);
}

test.describe('Mode aperçu — profils fictifs', () => {
  test('bannière permanente « MODE APERÇU — DONNÉES FICTIVES » et profil par défaut « Développeur »', async ({ page }) => {
    for (const chemin of ['/', '/app', '/studio', '/studio/espace']) {
      await page.goto(chemin);
      const bandeau = page.getByRole('note', { name: 'Mode aperçu' });
      await expect(bandeau).toContainText('MODE APERÇU — DONNÉES FICTIVES');
      await expect(bandeau.getByRole('combobox')).toHaveValue('libre');
    }
  });

  test('visiteur non connecté : les protections normales s’appliquent', async ({ page }) => {
    await choisirProfil(page, 'Visiteur non connecté');
    await page.goto('/app/profil');
    await expect(page).toHaveURL(/\/app\/(onboarding|connexion)\?suite=%2Fapp%2Fprofil/);
    await page.goto('/studio/espace');
    await expect(page).toHaveURL(/\/studio\/connexion\?suite=%2Fstudio%2Fespace/);
  });

  test('citoyen : PWA accessible avec un prénom fictif, espace Studio refusé', async ({ page }) => {
    await choisirProfil(page, 'Citoyen');
    await page.goto('/app');
    await expect(page.getByText('Aïcha (fictif)').first()).toBeVisible();
    await page.goto('/studio/espace');
    await expect(page).toHaveURL('/studio/connexion');
  });

  test('ONG en attente : redirigée vers le suivi, étapes fictives', async ({ page }) => {
    await choisirProfil(page, 'ONG en attente de vérification');
    await page.goto('/studio/espace');
    await expect(page).toHaveURL('/studio/suivi');
    await expect(page.getByText('En cours (fictif)')).toBeVisible();
  });

  for (const [profil, organisation] of [
    ['Gestionnaire d’ONG approuvée', 'ONG Lumière Communautaire (fictive)'],
    ['Expert de santé approuvé', 'Dr Sénan — santé publique (fictif)'],
    ['Structure sanitaire approuvée', 'Centre de santé Les Palmiers (fictif)'],
  ]) {
    test(`${profil} : espace Studio avec organisation fictive, enregistrement toujours honnête`, async ({ page }) => {
      await choisirProfil(page, profil);
      await page.goto('/studio/espace');
      await expect(page.getByText(organisation).first()).toBeVisible();
      await expect(page.getByText('Organisation vérifiée').first()).toBeVisible();
      await page.goto('/studio/espace/page');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  }

  test('modérateur : prototype de modération isolé ; refusé aux autres profils', async ({ page }) => {
    await choisirProfil(page, 'Modérateur (prototype)');
    await page.getByRole('link', { name: 'Prototype de modération' }).click();
    await expect(page).toHaveURL('/apercu/moderation');
    await expect(page.getByText(/Données 100 % fictives/)).toBeVisible();
    await choisirProfil(page, 'Citoyen');
    await page.goto('/apercu/moderation');
    await expect(page).toHaveURL('/');
  });
});
