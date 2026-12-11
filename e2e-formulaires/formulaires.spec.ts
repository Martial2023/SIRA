import { THEMES_IDS } from '../src/api/contrats-publics';
import { erreur, expect, GESTIONNAIRE, ORG, test, UTILISATEUR, type Reponse } from './api-simulee';

/**
 * Tous les formulaires de la PWA et de Studio, en mode connecté (API simulée, fidèle à NestJS).
 * Pour chaque formulaire : données réellement envoyées, une seule requête par validation,
 * message affiché pour chaque réponse serveur (succès, refus, limite, panne, coupure réseau),
 * et jamais de succès annoncé sans confirmation du serveur.
 */

const PANNES: { nom: string; reponse: Reponse; message: string }[] = [
  { nom: '429 trop de tentatives', reponse: erreur(429, undefined, 'ThrottlerException: Too Many Requests'), message: 'Trop de tentatives.' },
  { nom: '500 erreur serveur', reponse: erreur(500, undefined, 'Internal server error'), message: 'Le service rencontre un problème.' },
  { nom: 'coupure réseau', reponse: 'coupure', message: 'Connexion impossible.' },
];

/* ------------------------------------------------------------------ PWA : connexion */

test.describe('PWA — connexion', () => {
  test('envoie e-mail (sans espaces) et mot de passe, une seule requête, puis ouvre la page demandée', async ({ page, api }) => {
    api.sur('POST /auth/connexion', () => {
      api.session = UTILISATEUR;
      return { status: 200, body: UTILISATEUR };
    });
    await page.goto('/app/connexion?suite=%2Fapp%2Fannuaire');
    await page.getByLabel('Adresse e-mail').fill('  aicha@example.org  ');
    await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse2026');
    await page.getByRole('button', { name: 'Se connecter' }).dblclick();
    await expect(page).toHaveURL(/\/app\/annuaire$/);
    expect(api.envoyees('/auth/connexion', 'POST').map((r) => r.corps)).toEqual([{ email: 'aicha@example.org', motDePasse: 'MotDePasse2026' }]);
  });

  test('champs invalides : aucune requête envoyée', async ({ page, api }) => {
    await page.goto('/app/connexion');
    await page.getByLabel('Adresse e-mail').fill('pas-une-adresse');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('Saisissez une adresse e-mail valide.')).toBeVisible();
    await expect(page.getByText('Saisissez votre mot de passe.')).toBeVisible();
    expect(api.envoyees('/auth/connexion')).toHaveLength(0);
  });

  const refus: { nom: string; reponse: Reponse; message: string }[] = [
    { nom: '401 identifiants incorrects', reponse: erreur(401, 'IDENTIFIANTS_INVALIDES', 'Adresse e-mail ou mot de passe incorrect.'), message: 'Adresse e-mail ou mot de passe incorrect.' },
    { nom: '403 e-mail non vérifié', reponse: erreur(403, 'EMAIL_NON_VERIFIE', 'Adresse e-mail à confirmer.'), message: 'Adresse e-mail à confirmer.' },
    ...PANNES,
  ];
  for (const cas of refus) {
    test(`réponse ${cas.nom} : message clair, aucune session`, async ({ page, api }) => {
      api.sur('POST /auth/connexion', cas.reponse);
      await page.goto('/app/connexion');
      await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
      await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse2026');
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page.getByText(cas.message)).toBeVisible();
      await expect(page).toHaveURL(/\/app\/connexion/);
      await expect(page.getByRole('button', { name: 'Se connecter' })).toBeEnabled();
    });
  }
});

/* ------------------------------------------------------------------ PWA : inscription */

test.describe('PWA — création de compte', () => {
  const remplir = async (page: import('@playwright/test').Page) => {
    await page.getByLabel('Prénom').fill(' Aïcha ');
    await page.getByLabel('Nom', { exact: true }).fill('Bello');
    await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse2026');
    for (const box of await page.getByRole('checkbox').all()) await box.check();
  };

  test('envoie uniquement identité, e-mail, mot de passe et consentements ; affiche ce que le serveur a fait', async ({ page, api }) => {
    api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: false } });
    await page.goto('/app/inscription');
    await remplir(page);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Votre compte est créé')).toBeVisible();
    // Le serveur n'a envoyé aucun e-mail : l'écran ne doit pas le prétendre.
    await expect(page.getByText(/lien de confirmation a été envoyé/)).toHaveCount(0);
    expect(api.envoyees('/auth/inscription', 'POST').map((r) => r.corps)).toEqual([
      { prenom: 'Aïcha', nom: 'Bello', email: 'aicha@example.org', motDePasse: 'motdepasse2026', consentements: { conditions: true, confidentialite: true } },
    ]);
  });

  test('si le serveur a envoyé l’e-mail de vérification, l’écran le dit', async ({ page, api }) => {
    api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: true } });
    await page.goto('/app/inscription');
    await remplir(page);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Vérifiez votre adresse e-mail').first()).toBeVisible();
  });

  const refus: { nom: string; reponse: Reponse; message: string }[] = [
    { nom: '409 adresse déjà utilisée', reponse: erreur(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cette adresse.'), message: 'Un compte existe déjà avec cette adresse.' },
    { nom: '400 validation serveur', reponse: { status: 400, body: { statusCode: 400, message: 'Le mot de passe est trop courant.' } }, message: 'Le mot de passe est trop courant.' },
    ...PANNES,
  ];
  for (const cas of refus) {
    test(`réponse ${cas.nom} : message clair, saisie conservée`, async ({ page, api }) => {
      api.sur('POST /auth/inscription', cas.reponse);
      await page.goto('/app/inscription');
      await remplir(page);
      await page.getByRole('button', { name: 'Créer mon compte' }).click();
      await expect(page.getByText(cas.message)).toBeVisible();
      await expect(page.getByLabel('Adresse e-mail')).toHaveValue('aicha@example.org');
      await expect(page.getByText('Votre compte est créé')).toHaveCount(0);
    });
  }
});

/* ------------------------------------------------------------------ PWA : mot de passe oublié */

test.describe('PWA — mot de passe oublié et réinitialisation', () => {
  test('202 du serveur (corps vide, comme NestJS) : demande acceptée, sans prétendre qu’un e-mail est parti', async ({ page, api }) => {
    api.sur('POST /auth/mot-de-passe/oubli', { status: 202 });
    await page.goto('/app/mot-de-passe-oublie');
    await page.getByLabel('Adresse e-mail').fill(' aicha@example.org ');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByText('Connexion impossible.')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /demande|boîte e-mail/i }).or(page.getByText(/demande (a été )?(bien )?(reçue|enregistrée)/i)).first()).toBeVisible();
    // Aucun service d'envoi n'est configuré côté serveur : ne pas affirmer qu'un e-mail « vient d'être envoyé ».
    await expect(page.getByText(/vient d’y être envoyé/)).toHaveCount(0);
    expect(api.envoyees('/auth/mot-de-passe/oubli', 'POST').map((r) => r.corps)).toEqual([{ email: 'aicha@example.org' }]);
  });

  test('202 avec e-mail réellement envoyé : l’écran invite à consulter la boîte e-mail', async ({ page, api }) => {
    api.sur('POST /auth/mot-de-passe/oubli', { status: 202, body: { emailEnvoye: true } });
    await page.goto('/app/mot-de-passe-oublie');
    await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByText('Consultez votre boîte e-mail')).toBeVisible();
  });

  for (const cas of PANNES) {
    test(`réponse ${cas.nom} : message clair`, async ({ page, api }) => {
      api.sur('POST /auth/mot-de-passe/oubli', cas.reponse);
      await page.goto('/app/mot-de-passe-oublie');
      await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
      await page.getByRole('button', { name: 'Envoyer le lien' }).click();
      await expect(page.getByText(cas.message)).toBeVisible();
    });
  }

  test('lien reçu (?jeton=…) : choix d’un nouveau mot de passe, envoyé au serveur', async ({ page, api }) => {
    api.sur('POST /auth/mot-de-passe/reinitialisation', { status: 204 });
    await page.goto('/app/mot-de-passe-oublie?jeton=jeton-de-test-0123456789abcdef');
    // Le jeton ne reste pas dans l'adresse (historique, en-tête Referer)
    await expect(page).toHaveURL(/\/app\/mot-de-passe-oublie$/);
    await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('NouveauMdp2026');
    await page.getByLabel('Confirmer le mot de passe').fill('NouveauMdp2026');
    await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(page.getByText(/mot de passe (a été )?(modifié|changé)/i).first()).toBeVisible();
    expect(api.envoyees('/auth/mot-de-passe/reinitialisation', 'POST').map((r) => r.corps)).toEqual([{ jeton: 'jeton-de-test-0123456789abcdef', motDePasse: 'NouveauMdp2026' }]);
  });

  test('lien expiré : 400 JETON_INVALIDE expliqué', async ({ page, api }) => {
    api.sur('POST /auth/mot-de-passe/reinitialisation', erreur(400, 'JETON_INVALIDE', 'Lien invalide ou expiré.'));
    await page.goto('/app/mot-de-passe-oublie?jeton=jeton-perime-0123456789abcdef');
    await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('NouveauMdp2026');
    await page.getByLabel('Confirmer le mot de passe').fill('NouveauMdp2026');
    await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(page.getByText('Lien expiré ou déjà utilisé.')).toBeVisible();
  });
});

/* ------------------------------------------------------------------ Studio : connexion et candidature */

test.describe('Studio — connexion', () => {
  const remplir = async (page: import('@playwright/test').Page) => {
    await page.goto('/studio/connexion');
    await page.getByLabel('E-mail professionnel').fill('gestion@ong-test.org');
    await page.getByLabel('Mot de passe').fill('MotDePasse2026');
    await page.getByRole('main').getByRole('button', { name: 'Se connecter' }).click();
  };

  test('succès : une requête, ouverture de l’espace de l’organisation', async ({ page, api }) => {
    api.sur('POST /auth/connexion', () => {
      api.session = GESTIONNAIRE;
      return { status: 200, body: GESTIONNAIRE };
    });
    api.sur('GET /studio/moi', { status: 200, body: { membre: { id: GESTIONNAIRE.id, nom: 'Mariam', role: 'proprietaire' }, organisation: ORG, notificationsNonLues: 0 } });
    await remplir(page);
    await expect(page).toHaveURL(/\/studio\/espace/);
    expect(api.envoyees('/auth/connexion', 'POST').map((r) => r.corps)).toEqual([{ email: 'gestion@ong-test.org', motDePasse: 'MotDePasse2026' }]);
  });

  for (const cas of [
    { nom: '401 identifiants incorrects', reponse: erreur(401, 'IDENTIFIANTS_INVALIDES', 'x'), message: 'Adresse e-mail ou mot de passe incorrect.' },
    ...PANNES,
  ]) {
    test(`réponse ${cas.nom} : message clair, aucun accès`, async ({ page, api }) => {
      api.sur('POST /auth/connexion', cas.reponse);
      await remplir(page);
      await expect(page.getByText(cas.message)).toBeVisible();
      await expect(page).toHaveURL(/\/studio\/connexion/);
    });
  }
});

test.describe('Studio — candidature', () => {
  const remplir = async (page: import('@playwright/test').Page) => {
    await page.goto('/studio/inscription');
    await page.getByRole('radio', { name: /ONG & Associations/ }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Nom complet').fill('Responsable Test');
    await page.getByLabel('E-mail professionnel').fill('contact@ong-test.org');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse-solide-2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse-solide-2026');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Nom de l’organisation').fill('ONG Test');
    await page.getByLabel('Votre fonction').fill('Coordinatrice');
    await page.getByLabel('Ville').fill('Cotonou');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.locator('input[type=file]').setInputFiles([{ name: 'recepisse.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }]);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole('heading', { name: 'Vérifier et soumettre' })).toBeVisible();
  };

  test('mot de passe : même règle que le serveur (une lettre et un chiffre)', async ({ page }) => {
    await page.goto('/studio/inscription');
    await page.getByRole('radio', { name: /ONG & Associations/ }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse-sans-chiffre');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Au moins 8 caractères, dont une lettre et un chiffre.').first()).toBeVisible();
  });

  test('quatre engagements obligatoires : rien n’est envoyé sans eux', async ({ page, api }) => {
    await remplir(page);
    await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
    await expect(page.getByText('Acceptez les conditions d’utilisation et la politique de confidentialité.')).toBeVisible();
    await expect(page.getByText('Les deux engagements sont nécessaires pour soumettre.')).toBeVisible();
    expect(api.envoyees('/studio/candidatures')).toHaveLength(0);
  });

  test('succès : dossier et justificatif envoyés une seule fois, confirmation affichée', async ({ page, api }) => {
    const corps: string[] = [];
    api.sur('POST /studio/candidatures', (req) => {
      corps.push(req.postDataBuffer()?.toString('latin1') ?? '');
      return { status: 201, body: { organisationId: ORG.id, statut: 'soumis', emailVerificationEnvoye: true } };
    });
    await remplir(page);
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: /Soumettre ma candidature/ }).dblclick();
    await expect(page.getByRole('heading', { name: 'Candidature envoyée' })).toBeVisible();
    await expect(page.getByText(/Un lien de confirmation a été envoyé à contact@ong-test\.org/)).toBeVisible();
    expect(corps).toHaveLength(1);
    for (const [champ, valeur] of [['profil', 'ong'], ['nom', 'Responsable Test'], ['email', 'contact@ong-test.org'], ['organisation', 'ONG Test'], ['conditions', 'true'], ['confidentialite', 'true'], ['exactitude', 'true'], ['examen', 'true']]) {
      expect(corps[0]).toMatch(new RegExp(`name="${champ}"\\r\\n\\r\\n${valeur}\\r\\n`));
    }
    expect(corps[0]).toMatch(/name="justificatifs"; filename="recepisse\.pdf"/);
  });

  test('succès sans e-mail envoyé : l’écran ne prétend pas qu’un lien est parti', async ({ page, api }) => {
    api.sur('POST /studio/candidatures', { status: 201, body: { organisationId: ORG.id, statut: 'soumis', emailVerificationEnvoye: false } });
    await remplir(page);
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
    await expect(page.getByRole('heading', { name: 'Candidature envoyée' })).toBeVisible();
    await expect(page.getByText(/lien de confirmation a été envoyé/)).toHaveCount(0);
  });

  for (const cas of [
    { nom: '409 adresse déjà utilisée', reponse: erreur(409, 'EMAIL_DEJA_UTILISE', 'x'), message: /Un compte existe déjà avec cette adresse/ },
    { nom: '400 fichier refusé par le serveur', reponse: erreur(400, 'FICHIER_REFUSE', 'Fichier refusé (PDF, JPG ou PNG uniquement) : recepisse.pdf'), message: /Fichier refusé \(PDF, JPG ou PNG uniquement\) : recepisse\.pdf/ },
    { nom: '413 fichier trop lourd', reponse: erreur(413, undefined, 'File too large'), message: /Un fichier dépasse 10 Mo/ },
    { nom: '500 erreur serveur', reponse: erreur(500, undefined, 'x'), message: /votre dossier n’a pas été enregistré/ },
    { nom: 'coupure réseau', reponse: 'coupure' as Reponse, message: /votre dossier n’a pas été envoyé/ },
  ]) {
    test(`réponse ${cas.nom} : échec annoncé, saisie conservée`, async ({ page, api }) => {
      api.sur('POST /studio/candidatures', cas.reponse);
      await remplir(page);
      for (const box of await page.getByRole('checkbox').all()) await box.check();
      await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
      await expect(page.getByText(cas.message)).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Candidature envoyée' })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Vérifier et soumettre' })).toBeVisible();
    });
  }
});

/* ------------------------------------------------------------------ PWA : e-mail de confirmation */

test.describe('PWA — confirmation d’adresse e-mail', () => {
  const JETON = 'jeton-verification-0123456789abcdef';

  test('lien reçu : confirmation sur action explicite, jeton retiré de l’adresse', async ({ page, api }) => {
    api.sur('POST /auth/email/verification', { status: 204 });
    await page.goto(`/app/verifier-email?jeton=${JETON}`);
    await expect(page).toHaveURL(/\/app\/verifier-email$/);
    expect(api.envoyees('/auth/email/verification')).toHaveLength(0); // rien d'automatique
    await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
    await expect(page.getByText('Adresse e-mail confirmée').first()).toBeVisible();
    expect(api.envoyees('/auth/email/verification', 'POST').map((r) => r.corps)).toEqual([{ jeton: JETON }]);
  });

  test('lien expiré : message clair', async ({ page, api }) => {
    api.sur('POST /auth/email/verification', erreur(400, 'JETON_INVALIDE', 'x'));
    await page.goto(`/app/verifier-email?jeton=${JETON}`);
    await page.getByRole('button', { name: 'Confirmer mon adresse' }).click();
    await expect(page.getByText('Lien expiré ou déjà utilisé.')).toBeVisible();
    await expect(page.getByText(/nouveau lien de confirmation/)).toBeVisible();
  });

  test('lien incomplet : aucune requête', async ({ page, api }) => {
    await page.goto('/app/verifier-email');
    await expect(page.getByText('Lien de confirmation incomplet').first()).toBeVisible();
    expect(api.envoyees('/auth/email/verification')).toHaveLength(0);
  });

  for (const [emailEnvoye, message] of [[true, /Un nouveau lien de confirmation vient d’être envoyé/], [false, /L’envoi d’e-mails n’est pas encore activé/]] as const) {
    test(`connexion refusée (adresse non confirmée) : renvoi du lien, ${emailEnvoye ? 'e-mail envoyé' : 'aucun service d’envoi'}`, async ({ page, api }) => {
      api.sur('POST /auth/connexion', erreur(403, 'EMAIL_NON_VERIFIE', 'Adresse e-mail à confirmer.'));
      api.sur('POST /auth/email/verification/renvoi', { status: 202, body: { emailEnvoye } });
      await page.goto('/app/connexion');
      await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
      await page.getByLabel('Mot de passe', { exact: true }).fill('MotDePasse2026');
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await page.getByRole('button', { name: 'Renvoyer le lien de confirmation' }).click();
      await expect(page.getByText(message)).toBeVisible();
      expect(api.envoyees('/auth/email/verification/renvoi', 'POST').map((r) => r.corps)).toEqual([{ email: 'aicha@example.org' }]);
    });
  }
});

/* ------------------------------------------------------------------ Studio : éditeur de page */

test.describe('Studio — éditeur de page publique', () => {
  const PAGE = `/studio/organisations/${ORG.id}/page`;
  const brouillon = (nomPublic = '') => ({
    organisationId: ORG.id,
    statut: 'brouillon',
    misAJourLe: '2026-12-11T10:00:00.000Z',
    contenu: {
      identite: { nomPublic, accroche: '', couleurAccent: 'violet' },
      presentation: { description: '', mission: '', histoire: '', objectifs: '', domaines: [] },
      localisation: { pays: 'Bénin', ville: '', zonesAction: [] },
      contacts: { reseaux: [] },
      galerie: [],
    },
  });
  test.beforeEach(async ({ api }) => {
    api.session = GESTIONNAIRE;
    api.sur('GET /studio/moi', { status: 200, body: { membre: { id: GESTIONNAIRE.id, nom: 'Mariam', role: 'proprietaire' }, organisation: ORG, notificationsNonLues: 0 } });
    api.sur(`GET ${PAGE}`, { status: 200, body: brouillon('Nom enregistré') });
  });

  test('charge le brouillon du serveur, enregistre la saisie (PUT) et confirme seulement après réponse', async ({ page, api }) => {
    api.sur(`PUT ${PAGE}`, (req) => ({ status: 200, body: { ...brouillon(), contenu: req.postDataJSON() } }));
    await page.goto('/studio/espace/page');
    await expect(page.getByLabel('Nom public')).toHaveValue('Nom enregistré');
    await page.getByLabel('Nom public').fill('ONG Test — page');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByText('Brouillon enregistré sur le serveur Care4All.')).toBeVisible();
    const envois = api.envoyees(PAGE, 'PUT');
    expect(envois).toHaveLength(1);
    expect((envois[0].corps as { identite: { nomPublic: string } }).identite.nomPublic).toBe('ONG Test — page');
  });

  for (const cas of [
    { nom: '400 refus de validation', reponse: { status: 400, body: { statusCode: 400, message: 'contacts.siteWeb doit être une URL https' } } as Reponse, message: /contacts\.siteWeb doit être une URL https/ },
    { nom: '500 erreur serveur', reponse: erreur(500, undefined, 'Internal server error'), message: /L’enregistrement a échoué|problème/ },
    { nom: 'coupure réseau', reponse: 'coupure' as Reponse, message: /L’enregistrement a échoué|connexion/i },
  ]) {
    test(`enregistrement : réponse ${cas.nom} → échec annoncé, saisie conservée`, async ({ page, api }) => {
      api.sur(`PUT ${PAGE}`, cas.reponse);
      await page.goto('/studio/espace/page');
      await expect(page.getByLabel('Nom public')).toHaveValue('Nom enregistré');
      await page.getByLabel('Nom public').fill('Saisie à conserver');
      await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
      await expect(page.getByRole('alert').filter({ hasText: cas.message })).toBeVisible();
      await expect(page.getByText('Brouillon enregistré sur le serveur Care4All.')).toHaveCount(0);
      await expect(page.getByLabel('Nom public')).toHaveValue('Saisie à conserver');
      await expect(page.getByText('Brouillon non enregistré')).toBeVisible();
    });
  }

  test('contact invalide : rien n’est envoyé', async ({ page, api }) => {
    await page.goto('/studio/espace/page');
    await expect(page.getByLabel('Nom public')).toHaveValue('Nom enregistré');
    await page.getByRole('tab', { name: /Contacts/ }).click();
    await page.getByLabel('Site officiel').fill('http://site-non-securise.org');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.getByText('Le lien doit commencer par https:// .')).toBeVisible();
    expect(api.envoyees(PAGE, 'PUT')).toHaveLength(0);
  });

  test('soumission avec champs obligatoires manquants : rien n’est envoyé', async ({ page, api }) => {
    await page.goto('/studio/espace/page');
    await expect(page.getByLabel('Nom public')).toHaveValue('Nom enregistré');
    await page.getByRole('button', { name: 'Soumettre pour validation' }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    expect(api.envoyees(`${PAGE}/soumission`)).toHaveLength(0);
  });

  test('brouillon impossible à charger : édition bloquée pour ne rien écraser', async ({ page, api }) => {
    api.sur(`GET ${PAGE}`, erreur(500, undefined, 'Internal server error'));
    await page.goto('/studio/espace/page');
    await expect(page.getByText(/L’édition reste bloquée/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enregistrer', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Soumettre pour validation' })).toBeDisabled();
    await expect(page.getByLabel('Nom public')).toBeDisabled();
    expect(api.envoyees(PAGE, 'PUT')).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ PWA : inscription à une campagne */

test.describe('PWA — inscription à une campagne', () => {
  const CAMPAGNE = {
    id: '00000000-0000-4000-8000-0000000000c1',
    slug: 'depistage-test-abc123',
    titre: 'Dépistage gratuit (test)',
    type: 'depistage',
    themeId: THEMES_IDS[0],
    ville: 'Cotonou',
    lieu: 'Centre de test',
    debut: '2027-01-15T08:00:00.000Z',
    gratuit: true,
    placesRestantes: 10,
    statut: 'publie',
    organisateur: { id: ORG.id, slug: 'ong-test', nom: ORG.nom, type: 'ong', verifie: true },
    description: 'Campagne fictive pour les tests.',
    pays: 'Bénin',
    places: 20,
    publieLe: '2026-12-01T00:00:00.000Z',
  };
  const INSCRIPTION = `/campagnes/${CAMPAGNE.id}/inscription`;
  test.beforeEach(async ({ api }) => {
    api.session = UTILISATEUR;
    api.sur('GET /public/campagnes', { status: 200, body: { elements: [CAMPAGNE], total: 1, page: 1, limite: 50, pages: 1 } });
    api.sur(`GET /public/campagnes/${CAMPAGNE.slug}`, { status: 200, body: CAMPAGNE });
    api.sur(`GET /public/campagnes/${CAMPAGNE.id}`, { status: 200, body: CAMPAGNE });
  });

  test('consentement obligatoire, puis inscription confirmée par le serveur (une seule requête)', async ({ page, api }) => {
    api.sur(`POST ${INSCRIPTION}`, { status: 201, body: { campagneId: CAMPAGNE.id, statut: 'confirmee', inscritLe: '2026-12-11T10:00:00.000Z', campagne: CAMPAGNE } });
    await page.goto(`/app/campagnes?campagne=${CAMPAGNE.slug}`);
    const bouton = page.getByRole('button', { name: 'Confirmer mon inscription' });
    await expect(bouton).toBeDisabled();
    await page.getByRole('checkbox', { name: /Je confirme vouloir réserver une place/ }).check();
    await bouton.dblclick();
    await expect(page.getByText('Inscription enregistrée par Care4All.')).toBeVisible();
    expect(api.envoyees(INSCRIPTION, 'POST')).toHaveLength(1);
  });

  for (const cas of [
    { nom: '409 complet', reponse: erreur(409, 'COMPLET', 'Plus de place'), message: 'Il n’y a plus de place pour cette campagne. Rien n’a été enregistré.' },
    { nom: '500 erreur serveur', reponse: erreur(500, undefined, 'x'), message: 'L’inscription n’a pas pu être enregistrée (connexion ou serveur). Réessayez dans un instant.' },
    { nom: 'coupure réseau', reponse: 'coupure' as Reponse, message: 'L’inscription n’a pas pu être enregistrée (connexion ou serveur). Réessayez dans un instant.' },
  ]) {
    test(`réponse ${cas.nom} : aucun succès annoncé`, async ({ page, api }) => {
      api.sur(`POST ${INSCRIPTION}`, cas.reponse);
      await page.goto(`/app/campagnes?campagne=${CAMPAGNE.slug}`);
      await page.getByRole('checkbox', { name: /Je confirme vouloir réserver une place/ }).check();
      await page.getByRole('button', { name: 'Confirmer mon inscription' }).click();
      await expect(page.getByText(cas.message)).toBeVisible();
      await expect(page.getByText('Inscription enregistrée par Care4All.')).toHaveCount(0);
    });
  }
});

/* ------------------------------------------------------------------ PWA : recherche et filtres */

test.describe('PWA — filtres de l’annuaire', () => {
  test('nom, pays et domaine sont transmis au serveur', async ({ page, api }) => {
    api.session = UTILISATEUR;
    await page.goto('/app/annuaire');
    await page.getByLabel('Rechercher par nom').fill('ABPF');
    await page.getByRole('button', { name: 'Togo', exact: true }).click();
    await page.getByLabel('Filtrer par domaine de santé').selectOption('Planification familiale');
    await expect
      .poll(() => api.requetes.filter((r) => r.chemin === '/public/annuaire').length)
      .toBeGreaterThan(0);
    await page.waitForTimeout(600);
    const derniere = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/api/public/annuaire')).pop());
    const q = new URL(derniere!).searchParams;
    expect(q.get('q')).toBe('ABPF');
    expect(q.get('pays')).toBe('Togo');
    expect(q.get('domaine')).toBe('Planification familiale');
  });
});

/* ------------------------------------------------------------------ PWA : Sira */

test.describe('PWA — saisie Sira', () => {
  test('un message vide n’est pas envoyé ; un message saisi apparaît dans la conversation', async ({ page, api }) => {
    api.session = UTILISATEUR;
    await page.goto('/app/sira');
    await page.getByRole('button', { name: 'Passer' }).click();
    const champ = page.getByLabel('Message pour Sira');
    await expect(champ).toBeVisible();
    const avant = await page.getByText('Bonjour Sira, test de saisie').count();
    await page.getByRole('button', { name: /Envoyer/ }).click();
    await champ.fill('Bonjour Sira, test de saisie');
    await champ.press('Enter');
    await expect(page.getByText('Bonjour Sira, test de saisie')).toHaveCount(avant + 1);
    await expect(champ).toHaveValue('');
  });
});

/* ------------------------------------------------------------------ Développement : confirmation automatique des comptes de test */

test.describe('Développement — confirmation automatique d’un compte de test', () => {
  const remplirInscription = async (page: import('@playwright/test').Page) => {
    await page.goto('/app/inscription');
    await page.getByLabel('Prénom').fill('Awa');
    await page.getByLabel('Nom', { exact: true }).fill('Test');
    await page.getByLabel('Adresse e-mail').fill('awa@care4all.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse2026');
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
  };

  test('annoncée par le serveur : attente, puis confirmation demandée au serveur et connexion proposée', async ({ page, api }) => {
    api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: 2 } } });
    api.sur('POST /auth/confirmation-test', { status: 204 });
    await remplirInscription(page);
    await expect(page.getByRole('heading', { name: 'Compte créé — confirmation de test en cours' })).toBeVisible();
    await expect(page.getByText(/aucun e-mail n’est envoyé/)).toBeVisible();
    await expect(page.getByText(/lien de confirmation a été envoyé/)).toHaveCount(0);
    expect(api.envoyees('/auth/confirmation-test')).toHaveLength(0); // rien avant la fin du délai
    await expect(page.getByRole('heading', { name: 'Adresse de test confirmée' })).toBeVisible({ timeout: 15_000 });
    expect(api.envoyees('/auth/confirmation-test', 'POST').map((r) => r.corps)).toEqual([{ email: 'awa@care4all.test', motDePasse: 'motdepasse2026' }]);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/\/app\/connexion/);
  });

  test('le serveur décide : « encore en attente » fait patienter, puis confirme', async ({ page, api }) => {
    let appels = 0;
    api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: 0 } } });
    api.sur('POST /auth/confirmation-test', () => (++appels === 1 ? { status: 409, body: { statusCode: 409, code: 'CONFIRMATION_EN_ATTENTE', message: 'x', resteSecondes: 2 } } : { status: 204 }));
    await remplirInscription(page);
    await expect(page.getByText(/Confirmation dans \d s/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Adresse de test confirmée' })).toBeVisible({ timeout: 15_000 });
    expect(appels).toBe(2);
  });

  for (const cas of [
    { nom: 'panne serveur', reponse: erreur(500, undefined, 'x') },
    { nom: 'coupure réseau', reponse: 'coupure' as Reponse },
  ]) {
    test(`échec (${cas.nom}) : message et bouton « Réessayer »`, async ({ page, api }) => {
      let appels = 0;
      api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: 1 } } });
      api.sur('POST /auth/confirmation-test', () => (++appels === 1 ? cas.reponse : { status: 204 }));
      await remplirInscription(page);
      await expect(page.getByText('La confirmation de test a échoué.')).toBeVisible({ timeout: 15_000 });
      await page.getByRole('button', { name: 'Réessayer' }).click();
      await expect(page.getByRole('heading', { name: 'Adresse de test confirmée' })).toBeVisible();
    });
  }

  test('sans annonce du serveur (adresse ordinaire) : aucune confirmation automatique tentée', async ({ page, api }) => {
    api.sur('POST /auth/inscription', { status: 201, body: { emailVerificationEnvoye: false } });
    await remplirInscription(page);
    await expect(page.getByText('Votre compte est créé')).toBeVisible();
    await page.waitForTimeout(1500);
    expect(api.envoyees('/auth/confirmation-test')).toHaveLength(0);
  });

  test('candidature Studio : adresse confirmée, organisation toujours en attente de vérification', async ({ page, api }) => {
    api.sur('POST /studio/candidatures', { status: 201, body: { organisationId: ORG.id, statut: 'soumis', emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: 1 } } });
    api.sur('POST /auth/confirmation-test', { status: 204 });
    await page.goto('/studio/inscription');
    await page.getByRole('radio', { name: /ONG & Associations/ }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Nom complet').fill('Responsable Test');
    await page.getByLabel('E-mail professionnel').fill('ong@care4all.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse-solide-2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse-solide-2026');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByLabel('Nom de l’organisation').fill('ONG Test');
    await page.getByLabel('Votre fonction').fill('Coordinatrice');
    await page.getByLabel('Ville').fill('Cotonou');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.locator('input[type=file]').setInputFiles([{ name: 'recepisse.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') }]);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole('heading', { name: 'Vérifier et soumettre' })).toBeVisible();
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
    await expect(page.getByRole('heading', { name: 'Candidature envoyée' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Adresse de test confirmée' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/L’organisation reste en attente de vérification/)).toBeVisible();
  });
});
