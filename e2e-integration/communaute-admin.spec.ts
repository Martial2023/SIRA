import { expect, test, type Page } from '@playwright/test';
import { MOT_DE_PASSE_TEST } from './preparer-base';

/**
 * Communauté (PWA) et console d'administration (application séparée, `/admin/`), dans un vrai navigateur :
 * React → NestJS → base de test. Aucune session fabriquée : chaque connexion passe par un formulaire.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
});

async function connexionPwa(page: Page, email: string, suite: string) {
  await page.goto(suite);
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE_TEST);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(new RegExp(suite.replace('?', '\\?')), { timeout: 30_000 });
}

async function connexionConsole(page: Page, email: string) {
  await page.goto('/admin/');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE_TEST);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

const TITRE = 'Moustiquaire imprégnée : combien de temps dure-t-elle ?';

test('Communauté → signalement → masquage par la modération dans la console', async ({ browser }) => {
  // 1. Une citoyenne pose une question : pseudonyme demandé, coordonnées refusées
  const citoyenne = await browser.newPage();
  await citoyenne.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
  await connexionPwa(citoyenne, 'citoyen@care4all.test', '/app/communaute');
  await citoyenne.getByRole('button', { name: 'Poser une question' }).click();
  await citoyenne.getByRole('combobox', { name: /^Thème/ }).selectOption('paludisme');
  await citoyenne.getByLabel('Votre question (titre)').fill(TITRE);
  await citoyenne.getByLabel('Détails').fill('Écrivez-moi : aicha@example.com');
  await citoyenne.getByRole('button', { name: 'Publier' }).click();
  const modale = citoyenne.getByRole('dialog', { name: 'Choisissez un pseudonyme' });
  await expect(modale).toBeVisible();
  // Prénom du compte (« Aïcha ») sans accent : refusé quand même
  await modale.getByLabel('Pseudonyme').fill('Aicha');
  await modale.getByRole('button', { name: /Enregistrer/ }).click();
  await expect(modale.getByRole('alert')).toContainText('prénom ou votre nom');
  await modale.getByLabel('Pseudonyme').fill('Etoile.du.matin');
  await modale.getByRole('button', { name: /Enregistrer/ }).click();
  await expect(citoyenne.getByRole('alert')).toContainText('adresses e-mail');
  await citoyenne.getByLabel('Détails').fill('Ma moustiquaire a deux ans, est-elle encore efficace ?');
  await citoyenne.getByRole('button', { name: 'Publier' }).click();
  await expect(citoyenne.getByRole('heading', { level: 1, name: TITRE })).toBeVisible();
  await expect(citoyenne.getByText('Etoile.du.matin').first()).toBeVisible();
  await expect(citoyenne.getByText('Citoyenne (test)')).toHaveCount(0);

  // 2. Un autre membre la signale
  const membre = await browser.newPage();
  await membre.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
  await connexionPwa(membre, 'ong.attente@care4all.test', '/app/communaute');
  await membre.getByRole('button', { name: new RegExp(TITRE.slice(0, 20)) }).click();
  await membre.getByRole('button', { name: 'Signaler' }).click();
  const signalement = membre.getByRole('dialog', { name: 'Signaler ce message' });
  await signalement.getByLabel(/publicit/i).check();
  await signalement.getByRole('button', { name: 'Envoyer le signalement' }).click();
  await expect(membre.getByText(/signalement a été transmis/)).toBeVisible();

  // 3. Le modérateur la masque depuis la console séparée
  const moderation = await browser.newPage();
  await connexionConsole(moderation, 'moderateur@care4all.test');
  await moderation.getByRole('tab', { name: 'Communauté' }).click();
  const carte = moderation.getByRole('listitem').filter({ hasText: TITRE });
  await expect(carte).toContainText('Etoile.du.matin');
  await expect(carte).not.toContainText('Citoyenne (test)');
  moderation.once('dialog', (d) => d.accept('Signalement fondé'));
  await carte.getByRole('button', { name: 'Masquer' }).click();
  await expect(carte).toHaveCount(0);

  // 4. La question n'est plus publique
  await membre.goto('/app/communaute');
  await expect(membre.getByText(/Aucune question pour l’instant/)).toBeVisible();
});

test('Console : accès refusé sans rôle, onglets limités pour le relecteur santé', async ({ page }) => {
  await connexionConsole(page, 'citoyen@care4all.test');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await connexionConsole(page, 'relecteur@care4all.test');
  await expect(page.getByRole('tab')).toHaveText(['Contenus santé'], { timeout: 30_000 });
});
