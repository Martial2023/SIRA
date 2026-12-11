import { expect, test, type Page } from '@playwright/test';
import { MOT_DE_PASSE_TEST, sqlTest, table } from './preparer-base';

/**
 * Chaîne complète React → NestJS → PostgreSQL (base de test), dans un vrai navigateur.
 * Aucune session n'est fabriquée : chaque connexion passe par le formulaire et le serveur.
 */

test.beforeEach(async ({ page }) => {
  // L'onboarding a déjà été vu : une page privée mène directement à la connexion.
  await page.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
});

async function connexionPwa(page: Page, email: string, motDePasse = MOT_DE_PASSE_TEST) {
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

async function connexionStudio(page: Page, email: string) {
  await page.goto('/studio/connexion');
  await page.getByLabel('E-mail professionnel').fill(email);
  await page.getByLabel('Mot de passe').fill(MOT_DE_PASSE_TEST);
  // L'en-tête du Studio a aussi un bouton « Se connecter » : on vise celui du formulaire.
  await page.getByRole('main').getByRole('button', { name: 'Se connecter' }).click();
}


test('A. création réelle d’un compte puis connexion avec ce compte', async ({ page }) => {
  await page.goto('/app/inscription');
  await page.getByLabel('Prénom').fill('Awa');
  await page.getByLabel('Nom', { exact: true }).fill('Nouvelle');
  await page.getByLabel('Adresse e-mail').fill('awa.pw@care4all.test');
  await page.getByLabel('Mot de passe', { exact: true }).fill('Bonjour2026');
  await page.getByLabel('Confirmer le mot de passe').fill('Bonjour2026');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('heading', { name: 'Votre compte est créé' })).toBeVisible();

  // Même adresse une seconde fois : refus réel du serveur
  await page.goto('/app/inscription');
  await page.getByLabel('Prénom').fill('Awa');
  await page.getByLabel('Nom', { exact: true }).fill('Doublon');
  await page.getByLabel('Adresse e-mail').fill('awa.pw@care4all.test');
  await page.getByLabel('Mot de passe', { exact: true }).fill('Bonjour2026');
  await page.getByLabel('Confirmer le mot de passe').fill('Bonjour2026');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Un compte existe déjà avec cette adresse.')).toBeVisible();

  await page.goto('/app/connexion');
  await connexionPwa(page, 'awa.pw@care4all.test', 'Bonjour2026');
  await expect(page).toHaveURL('/app');
});

test('C. mot de passe incorrect : refus, aucune session', async ({ page, context }) => {
  await page.goto('/app/connexion');
  await connexionPwa(page, 'citoyen@care4all.test', 'Mauvais-mot-1');
  await expect(page.getByText('Adresse e-mail ou mot de passe incorrect.')).toBeVisible();
  expect((await context.cookies()).find((c) => c.name === 'c4a_session')).toBeUndefined();
});

test('B, D, I, J. connexion, destination initiale, session maintenue après actualisation et nouvel onglet', async ({ page, context }) => {
  await page.goto('/app/profil');
  await expect(page).toHaveURL(/\/app\/connexion\?suite=%2Fapp%2Fprofil/);
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page).toHaveURL('/app/profil');
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();

  const cookie = (await context.cookies()).find((c) => c.name === 'c4a_session');
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
  expect(await page.evaluate(() => document.cookie)).not.toContain('c4a_session');
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))).not.toMatch(/c4a_session|jeton|token/i);

  await page.reload();
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();

  const onglet = await context.newPage();
  await onglet.goto('/app');
  await expect(onglet).toHaveURL('/app');
  await expect(onglet.getByText(/Aïcha/).first()).toBeVisible();
});

test('E, F, G. déconnexion réelle, ancien cookie inutilisable, reconnexion sans perte de données', async ({ page, context }) => {
  await page.goto('/app/connexion?suite=%2Fapp%2Fprofil');
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();
  const ancien = (await context.cookies()).find((c) => c.name === 'c4a_session')!;

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL('/app/connexion');
  expect((await context.cookies()).find((c) => c.name === 'c4a_session')).toBeUndefined();
  await page.goto('/app/profil');
  await expect(page).toHaveURL(/\/app\/connexion/);

  // F. Le cookie révoqué, réinjecté, ne rouvre rien
  await context.addCookies([ancien]);
  expect((await page.request.get('/api/moi')).status()).toBe(401);
  await page.goto('/app/profil');
  await expect(page).toHaveURL(/\/app\/connexion/);

  // G. Reconnexion
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page).toHaveURL('/app/profil');
  await expect(page.getByText('Aïcha Citoyenne (test)')).toBeVisible();
});

test('H. session expirée : retour à la connexion avec message, destination conservée', async ({ page }) => {
  await page.goto('/app/connexion?suite=%2Fapp%2Fsante-conseils');
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page).toHaveURL('/app/sante-conseils');
  // Un jour dans le passé : insensible à un léger décalage d'horloge entre ce poste et le serveur de base.
  sqlTest(`UPDATE ${table('Session')} SET "expireLe" = now() - interval '1 day' WHERE "revoqueeLe" IS NULL AND "utilisateurId" = (SELECT id FROM ${table('Utilisateur')} WHERE email = 'citoyen@care4all.test');`);
  await page.reload();
  await expect(page).toHaveURL(/\/app\/connexion\?raison=session-expiree&suite=%2Fapp%2Fsante-conseils/);
  await expect(page.getByText('Votre session a expiré.')).toBeVisible();
});

test('K. citoyen : espace professionnel refusé (interface et API)', async ({ page }) => {
  await connexionStudio(page, 'citoyen@care4all.test');
  await expect(page.getByRole('heading', { name: 'Accès réservé aux organisations' })).toBeVisible();
  expect((await page.request.get('/api/studio/moi')).status()).toBe(403);
});

test('L, M. gestionnaire d’ONG : son espace, enregistrement persistant ; autre ONG refusée', async ({ page }) => {
  await connexionStudio(page, 'ong.approuvee@care4all.test');
  await expect(page).toHaveURL('/studio/espace');
  await expect(page.getByText('ONG Lumière Communautaire (fictive)').first()).toBeVisible();

  await page.goto('/studio/espace/page');
  await page.getByLabel('Nom public').fill('Lumière — page de test');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Brouillon enregistré sur le serveur Care4All.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Nom public')).toHaveValue('Lumière — page de test');

  // M. Les données privées de l'ONG B restent inaccessibles, même en appelant l'API directement
  const moderateur = await page.request.get('/api/moderation/organisations');
  expect(moderateur.status()).toBe(403);
  const autre = await page.request.get('/api/moi').then((r) => r.json());
  expect(autre.organisations.map((o: { nom: string }) => o.nom)).toEqual(['ONG Lumière Communautaire (fictive)']);
});

test('M. accès direct à la page privée d’une autre ONG : 403', async ({ page }) => {
  await connexionStudio(page, 'ong.b@care4all.test');
  await expect(page).toHaveURL('/studio/espace');
  const idB = (await page.request.get('/api/studio/moi').then((r) => r.json())).organisation.id as string;
  await page.getByRole('button', { name: 'Menu du membre' }).click();
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL('/studio/connexion');

  await connexionStudio(page, 'ong.approuvee@care4all.test');
  await expect(page).toHaveURL('/studio/espace');
  const r = await page.request.get(`/api/studio/organisations/${idB}/page`);
  expect(r.status()).toBe(403);
});

test('N. ONG en attente : suivi uniquement', async ({ page }) => {
  await connexionStudio(page, 'ong.attente@care4all.test');
  await expect(page).toHaveURL('/studio/suivi');
  await expect(page.getByText('Association Horizon Santé (fictive)')).toBeVisible();
  await expect(page.getByText('En cours')).toBeVisible();
  await page.goto('/studio/espace/page');
  await expect(page).toHaveURL('/studio/suivi');
});

test('Expert et structure : chacun son espace', async ({ page }) => {
  for (const [email, nom] of [
    ['expert@care4all.test', 'Dr Sénan — santé publique (fictif)'],
    ['structure@care4all.test', 'Centre de santé Les Palmiers (fictif)'],
  ]) {
    await connexionStudio(page, email);
    await expect(page).toHaveURL('/studio/espace');
    await expect(page.getByText(nom).first()).toBeVisible();
  }
});

test('Q. changement d’utilisateur : aucune donnée du compte précédent', async ({ page }) => {
  await connexionStudio(page, 'ong.approuvee@care4all.test');
  await expect(page.getByText('ONG Lumière Communautaire (fictive)').first()).toBeVisible();
  await page.getByRole('button', { name: 'Menu du membre' }).click();
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL('/studio/connexion');

  await page.goto('/app/connexion?suite=%2Fapp%2Fprofil');
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();
  await expect(page.getByText(/Lumière|ong\.approuvee|Mariam/)).toHaveCount(0);
});

test('R. NestJS indisponible : pas de déconnexion, écran de reprise, puis retour à la normale', async ({ page }) => {
  await page.goto('/app/connexion?suite=%2Fapp%2Fprofil');
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();

  await page.route('**/api/moi', (r) => r.abort('connectionrefused'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Impossible de vérifier votre session' })).toBeVisible();
  await expect(page.getByText('Vous n’avez pas été déconnecté.')).toBeVisible();
  await expect(page).toHaveURL('/app/profil');

  await page.unroute('**/api/moi');
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('citoyen@care4all.test')).toBeVisible();
});

test('R. déconnexion non confirmée par le serveur : annoncée comme un échec', async ({ page }) => {
  await page.goto('/app/connexion?suite=%2Fapp%2Fprofil');
  await connexionPwa(page, 'citoyen@care4all.test');
  await page.route('**/api/auth/deconnexion', (r) => r.abort('connectionrefused'));
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByText(/La déconnexion n’a pas été confirmée par le serveur/)).toBeVisible();
  await expect(page).toHaveURL('/app/profil');
});

test('Redirection : une destination externe est ignorée', async ({ page }) => {
  await page.goto('/app/connexion?suite=https%3A%2F%2Fsite-externe.example');
  await connexionPwa(page, 'citoyen@care4all.test');
  await expect(page).toHaveURL('/app');
});
