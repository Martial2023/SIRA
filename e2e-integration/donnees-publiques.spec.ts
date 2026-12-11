import { expect, request, test, type APIRequestContext, type Page } from '@playwright/test';
import { MOT_DE_PASSE_TEST } from './preparer-base';

/**
 * Lot S2 — écrans PWA branchés sur NestJS → base de test, dans un vrai navigateur.
 * Les données sont créées par l'API, avec les vrais rôles (organisation → modération → relecture) :
 * aucune donnée n'est injectée dans l'interface.
 */

const FRONT = 'http://localhost:5174';
const CAMPAGNE = 'Dépistage IST et VIH — test intégration';
const CONTENU = 'Paludisme : réflexes (test intégration)';
let slugCampagne = '';

async function client(email: string): Promise<APIRequestContext> {
  const c = await request.newContext({ baseURL: FRONT, extraHTTPHeaders: { Origin: FRONT } });
  const r = await c.post('/api/auth/connexion', { data: { email, motDePasse: MOT_DE_PASSE_TEST } });
  expect(r.status()).toBe(200);
  return c;
}
const ok = async (r: Promise<import('@playwright/test').APIResponse>) => {
  const res = await r;
  expect(res.ok(), `${res.url()} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return res.json();
};

test.beforeAll(async () => {
  // Treize appels API successifs vers une base distante : délai large sur une connexion lente.
  test.setTimeout(600_000);
  const ong = await client('ong.approuvee@care4all.test');
  const mod = await client('moderateur@care4all.test');
  const relecteur = await client('relecteur@care4all.test');
  const moi = await ok(ong.get('/api/studio/moi'));
  const org = moi.organisation.id as string;

  await ok(ong.put(`/api/studio/organisations/${org}/page`, {
    data: {
      identite: { nomPublic: 'ONG Lumière Communautaire', accroche: 'Prévention auprès des jeunes', couleurAccent: 'violet' },
      presentation: { description: 'Fiche de test d’intégration.', mission: '', histoire: '', objectifs: '', domaines: ['Dépistage'] },
      localisation: { pays: 'Bénin', ville: 'Cotonou', zonesAction: [] },
      contacts: { telephone: '+229 00 00 00 99', reseaux: [] },
      galerie: [],
    },
  }));
  await ok(ong.post(`/api/studio/organisations/${org}/page/soumission`));
  await ok(mod.patch(`/api/moderation/pages/${org}`, { data: { statut: 'publie' } }));

  const debut = new Date(Date.now() + 4 * 86_400_000);
  const c = await ok(ong.post(`/api/studio/organisations/${org}/campagnes`, {
    data: { titre: CAMPAGNE, description: 'Campagne créée par le test d’intégration.', type: 'depistage', theme: 'ist-vih', debut: debut.toISOString(), ville: 'Cotonou', lieu: 'Maison des jeunes', places: 30 },
  }));
  slugCampagne = c.slug;
  await ok(ong.post(`/api/studio/organisations/${org}/campagnes/${c.id}/soumission`));
  await ok(mod.patch(`/api/moderation/campagnes/${c.id}`, { data: { statut: 'publie' } }));

  const contenu = await ok(mod.post('/api/redaction/contenus', {
    data: { type: 'capsule', theme: 'paludisme', titre: CONTENU, resume: 'Contenu créé par le test d’intégration.', dureeMinutes: 2, sources: [{ titre: 'Source de test', editeur: 'Éditeur de test' }], diapositives: [{ titre: 'Diapositive', texte: 'Texte de test.' }] },
  }));
  await ok(mod.post(`/api/redaction/contenus/${contenu.id}/soumission`));
  await ok(relecteur.post(`/api/redaction/contenus/${contenu.id}/relecture`, { data: { fonction: 'Médecin (test)', avis: 'valide' } }));
  await ok(mod.patch(`/api/redaction/contenus/${contenu.id}/publication`, { data: { statut: 'publie' } }));
  await Promise.all([ong.dispose(), mod.dispose(), relecteur.dispose()]);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('c4a.onboarding.vu', '1'));
});

async function connexionCitoyen(page: Page, destination: string) {
  await page.goto(destination);
  await page.getByLabel('Adresse e-mail').fill('citoyen@care4all.test');
  await page.getByLabel('Mot de passe', { exact: true }).fill(MOT_DE_PASSE_TEST);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(new RegExp(destination.replace(/[?]/g, '\\?')));
}

test('8. accueil : données réelles, aucune erreur ni démonstration', async ({ page }) => {
  await connexionCitoyen(page, '/app');
  await expect(page.getByText(CAMPAGNE).first()).toBeVisible();
  await expect(page.getByText('Une erreur est survenue')).toHaveCount(0);
  await expect(page.getByText(/Démonstration|\[Démo\]|\(démo\)/)).toHaveCount(0);
});

test('4. annuaire : fiche publiée, contacts publics, filtre et état vide', async ({ page }) => {
  await connexionCitoyen(page, '/app/annuaire');
  await expect(page.getByText('Acteurs vérifiés et références publiques')).toBeVisible();
  await expect(page.getByText(/\[Démo\]|\[Fictif\]/)).toHaveCount(0);
  await page.getByRole('button', { name: /ONG Lumière Communautaire/ }).click();
  await expect(page).toHaveURL(/fiche=test-ong-lumiere-communautaire/);
  await expect(page.getByText('+229 00 00 00 99')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer la fiche' }).click();
  await page.getByLabel('Filtrer par ville').fill('Parakou');
  await expect(page.getByText('Aucun acteur trouvé')).toBeVisible();
});

test('2, 9. campagne : inscription confirmée par le serveur, persistante après actualisation', async ({ page }) => {
  await connexionCitoyen(page, '/app/campagnes');
  await expect(page.getByText('Campagnes publiées')).toBeVisible();
  await expect(page.getByText(/Données simulées|\(Démo\)/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Voir & s’inscrire' }).first().click();
  await expect(page.getByText('Campagne créée par le test d’intégration.')).toBeVisible();

  const confirmer = page.getByRole('button', { name: 'Confirmer mon inscription' });
  await expect(confirmer).toBeDisabled(); // consentement explicite requis
  await page.getByRole('checkbox').check();
  const reponse = page.waitForResponse((r) => r.url().includes('/inscription') && r.request().method() === 'POST');
  await confirmer.click();
  expect((await reponse).status()).toBe(201);
  await expect(page.getByText('Inscription enregistrée par Care4All.')).toBeVisible();

  const mes = await (await page.request.get('/api/moi/inscriptions')).json();
  expect(mes.map((i: { campagne: { titre: string } }) => i.campagne.titre)).toEqual([CAMPAGNE]);

  await page.reload();
  await expect(page.getByText('Inscrit·e').first()).toBeVisible();
  await page.goto('/app/profil');
  await expect(page.getByRole('link', { name: CAMPAGNE })).toBeVisible();
});

test('9. inscription refusée par le serveur : aucun succès annoncé', async ({ page }) => {
  await page.route('**/api/campagnes/*/inscription', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ statusCode: 409, code: 'COMPLET', message: 'Complet' }) }) : r.continue()));
  await connexionCitoyen(page, `/app/campagnes?campagne=${slugCampagne}`);
  await expect(page.getByRole('heading', { name: CAMPAGNE })).toBeVisible(); // lien stable
  const annuler = page.getByRole('button', { name: 'Annuler mon inscription' });
  if (await annuler.isVisible()) {
    await annuler.click();
    await expect(page.getByText('Inscription annulée.')).toBeVisible();
  }
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirmer mon inscription' }).click();
  await expect(page.getByText(/plus de place.*Rien n’a été enregistré/)).toBeVisible();
  await expect(page.getByText('Inscription enregistrée par Care4All.')).toHaveCount(0);
});

test('6. Santé & Conseils : contenu publié et relu', async ({ page }) => {
  await connexionCitoyen(page, '/app/sante-conseils');
  await expect(page.getByText(CONTENU).first()).toBeVisible();
  await page.getByText(CONTENU).first().click();
  await expect(page.getByText(/relu/i).first()).toBeVisible();
  await expect(page.getByText('Médecin (test)').first()).toBeVisible();
});

test('erreur serveur : message compréhensible et bouton Réessayer', async ({ page }) => {
  let echecs = 0;
  await page.route('**/api/public/campagnes?*', (r) => (echecs++ < 1 ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
  await connexionCitoyen(page, '/app/campagnes');
  await expect(page.getByText('Les campagnes n’ont pas pu être chargées.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Réessayer/ }).click();
  await expect(page.getByText(CAMPAGNE).first()).toBeVisible();
});
