import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** Parcours d'entrée sur la version PUBLIQUE : aucune connexion ne doit aboutir tant que le backend n'existe pas. */

test.describe('PWA — parcours d’entrée', () => {
  test('« Ouvrir Care4All » : onboarding en 4 écrans puis connexion', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Ouvrir Care4All/ }).first().click();
    await expect(page).toHaveURL(/\/app\/onboarding\?suite=%2Fapp$/);
    const progress = page.getByRole('progressbar', { name: 'Progression de la présentation' });
    for (let i = 1; i <= 3; i++) {
      await expect(progress).toHaveAttribute('aria-valuenow', String(i));
      await page.getByRole('button', { name: 'Suivant' }).click();
    }
    await expect(progress).toHaveAttribute('aria-valuenow', '4');
    await page.getByRole('button', { name: 'Se connecter ou créer un compte' }).click();
    await expect(page).toHaveURL(/\/app\/connexion\?suite=%2Fapp$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('l’onboarding est facultatif et n’est plus imposé une fois vu', async ({ page }) => {
    await page.goto('/app/onboarding');
    await page.getByRole('button', { name: 'Passer' }).click();
    await expect(page).toHaveURL(/\/app\/connexion/);
    await page.goto('/app');
    await expect(page).toHaveURL(/\/app\/connexion\?suite=%2Fapp$/);
  });

  test('accéder à Sira demande une connexion, puis ramène vers /app/sira', async ({ page }) => {
    await page.goto('/#sira');
    await page.getByRole('button', { name: 'Accéder à Sira' }).click();
    await expect(page).toHaveURL(/\/app\/onboarding\?suite=%2Fapp%2Fsira$/);
    await page.getByRole('button', { name: 'Passer' }).click();
    await expect(page).toHaveURL(/\/app\/connexion\?suite=%2Fapp%2Fsira$/);
    await expect(page.getByText('Connectez-vous pour accéder à Sira')).toBeVisible();
  });

  test('aucun écran privé n’est accessible sans compte', async ({ page }) => {
    for (const path of ['/app', '/app/sira', '/app/sante-conseils', '/app/campagnes', '/app/profil', '/app/annuaire']) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/app\/(onboarding|connexion)\?suite=/);
    }
  });

  test('Aide & Protection reste accessible sans compte', async ({ page }) => {
    await page.goto('/app/aide');
    await expect(page).toHaveURL('/app/aide');
    await expect(page.getByRole('button', { name: 'Sortie rapide immédiate' })).toBeVisible();
  });

  test('connexion : validation des champs, chargement, puis aucun accès accordé', async ({ page }) => {
    await page.goto('/app/connexion?suite=%2Fapp');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('Saisissez une adresse e-mail valide.')).toBeVisible();
    await expect(page.getByText('Saisissez votre mot de passe.')).toBeVisible();

    await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
    await page.getByLabel('Mot de passe', { exact: true }).fill('un-mot-de-passe');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('button', { name: /Connexion…/ })).toBeVisible();
    await expect(page.getByText('La connexion n’est pas encore disponible.')).toBeVisible();
    await expect(page).toHaveURL(/\/app\/connexion/);
  });

  test('afficher / masquer le mot de passe', async ({ page }) => {
    await page.goto('/app/connexion');
    const champ = page.getByLabel('Mot de passe', { exact: true });
    await champ.fill('secret123');
    await expect(champ).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Afficher le mot de passe' }).click();
    await expect(champ).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Masquer le mot de passe' }).click();
    await expect(champ).toHaveAttribute('type', 'password');
  });

  test('inscription : prénom, nom, e-mail, mot de passe robuste, deux consentements', async ({ page }) => {
    await page.goto('/app/inscription');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    for (const msg of ['Indiquez votre prénom.', 'Indiquez votre nom.', 'Saisissez une adresse e-mail valide.', 'Au moins 8 caractères, dont une lettre et un chiffre.', 'Vous devez accepter les conditions d’utilisation.', 'Vous devez accepter la politique de confidentialité.']) {
      await expect(page.getByRole('alert').filter({ hasText: msg })).toBeVisible();
    }
    await page.getByLabel('Prénom').fill('Aïcha');
    await page.getByLabel('Nom', { exact: true }).fill('Bello');
    await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse');
    await page.getByLabel('Confirmer le mot de passe').fill('autre');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('Au moins 8 caractères, dont une lettre et un chiffre.').last()).toBeVisible();
    await expect(page.getByText('Les deux mots de passe ne correspondent pas.')).toBeVisible();
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse2026');
    // Documents légaux : ouverts dans une fenêtre, sans perdre la saisie
    await page.getByRole('button', { name: 'conditions d’utilisation' }).click();
    await expect(page.getByRole('dialog', { name: 'Conditions d’utilisation' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByLabel('Prénom')).toHaveValue('Aïcha');
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await expect(page.getByText('La création de compte n’est pas encore disponible.')).toBeVisible();
    // Aucune donnée de santé demandée
    await expect(page.getByText(/maladie|traitement|groupe sanguin|séropositi/i)).toHaveCount(0);
  });

  test('mot de passe oublié : lien depuis la connexion, validation, message honnête', async ({ page }) => {
    await page.goto('/app/connexion');
    await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
    await expect(page).toHaveURL('/app/mot-de-passe-oublie');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByText('Saisissez une adresse e-mail valide.')).toBeVisible();
    await page.getByLabel('Adresse e-mail').fill('aicha@example.org');
    await page.getByRole('button', { name: 'Envoyer le lien' }).click();
    await expect(page.getByText('La réinitialisation n’est pas encore disponible.')).toBeVisible();
    await page.getByRole('link', { name: 'Retour à la connexion' }).click();
    await expect(page).toHaveURL('/app/connexion');
  });

  test('session expirée : message explicite et destination conservée', async ({ page }) => {
    await page.goto('/app/connexion?raison=session-expiree&suite=%2Fapp%2Fcampagnes');
    await expect(page.getByText('Votre session a expiré.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute('href', '/app/inscription?suite=%2Fapp%2Fcampagnes');
  });
});

test.describe('PWA — onboarding (Lot A)', () => {
  test('4 écrans : titres et messages du cahier des charges, étapes numérotées', async ({ page }) => {
    await page.goto('/app/onboarding');
    const ecrans = [
      ['Bienvenue sur Care4All', 'Votre santé, notre engagement commun.'],
      ['Comprendre sa santé, sans tabou', 'Des conseils simples pour mieux connaître son corps et prévenir les risques.'],
      ['Des initiatives près de vous', 'Découvrez des campagnes, des professionnels et des actions de santé solidaires.'],
      ['Découvrez Sira', 'Votre alliée pour vous informer, vous orienter et trouver les bonnes ressources.'],
    ];
    for (const [i, [titre, message]] of ecrans.entries()) {
      await expect(page.getByRole('heading', { level: 1, name: titre })).toBeVisible();
      await expect(page.getByText(message)).toBeVisible();
      await expect(page.getByText(`Étape 0${i + 1}`)).toBeVisible();
      if (i < 3) await page.getByRole('button', { name: 'Suivant' }).click();
    }
    // Dernier écran : uniquement l'illustration officielle de Sira
    await expect(page.getByRole('img', { name: /Illustration officielle de Sira/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Écran précédent' })).toBeVisible();
  });

  test('clavier (flèches) et reprise de l’étape après rechargement', async ({ page }) => {
    await page.goto('/app/onboarding');
    await expect(page.getByRole('heading', { level: 1, name: 'Bienvenue sur Care4All' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { level: 1, name: 'Comprendre sa santé, sans tabou' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { level: 1, name: 'Des initiatives près de vous' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Des initiatives près de vous' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('heading', { level: 1, name: 'Comprendre sa santé, sans tabou' })).toBeVisible();
  });

  test('écran de lancement affiché seulement pendant un chargement réel', async ({ page }) => {
    // Ralentit le téléchargement du module d'entrée : l'écran de lancement doit apparaître, puis céder la place
    await page.route(/PwaEntree-.*\.js$/, async (route) => {
      await new Promise((r) => setTimeout(r, 1200));
      await route.continue();
    });
    await page.goto('/app/onboarding');
    await expect(page.getByText('La santé plus proche de chacun')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Bienvenue sur Care4All' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('La santé plus proche de chacun')).toHaveCount(0);
  });

  for (const width of [320, 390, 768, 1440]) {
    test(`${width}px : onboarding sans débordement, boutons visibles`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/app/onboarding');
      await page.locator('h1').waitFor();
      expect(await elementsDebordants(page)).toEqual([]);
      await expect(page.getByRole('button', { name: 'Suivant' })).toBeInViewport();
      await expect(page.getByRole('button', { name: 'Passer' })).toBeInViewport();
    });
  }
});

test.describe('Care4All Studio — parcours', () => {
  test('« Découvrir Care4All Studio » ouvre la présentation publique', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Découvrir Care4All Studio' }).first().click();
    await expect(page).toHaveURL('/studio');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('acteurs de santé');
  });

  test('« Rejoindre Studio » ouvre le parcours de candidature', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page.locator('header').getByRole('button', { name: 'Rejoindre Studio' }).click();
    await expect(page).toHaveURL('/studio/inscription');
  });

  test('candidature : 5 étapes validées, soumission sans envoi réel', async ({ page }) => {
    await page.goto('/studio/inscription');
    const progress = page.getByRole('progressbar', { name: 'Progression de la candidature' });
    await expect(progress).toHaveAttribute('aria-valuenow', '1');

    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Choisissez un profil pour continuer.')).toBeVisible();
    await page.getByRole('radio', { name: /ONG & Associations/ }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(progress).toHaveAttribute('aria-valuenow', '2');

    await page.getByLabel('Nom complet').fill('Responsable Démo');
    await page.getByLabel('E-mail professionnel').fill('adresse-invalide');
    await page.getByLabel('Mot de passe', { exact: true }).fill('motdepasse-solide-2026');
    await page.getByLabel('Confirmer le mot de passe').fill('motdepasse-solide-2026');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Saisissez une adresse e-mail professionnelle valide.')).toBeVisible();
    await page.getByLabel('E-mail professionnel').fill('contact@ong-demo.org');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(progress).toHaveAttribute('aria-valuenow', '3');

    await page.getByLabel('Nom de l’organisation').fill('ONG Démo');
    await page.getByLabel('Votre fonction').fill('Coordinatrice');
    await page.getByLabel('Ville').fill('Cotonou');
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(progress).toHaveAttribute('aria-valuenow', '4');

    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByText('Ajoutez au moins un justificatif.')).toBeVisible();
    await page.locator('input[type=file]').setInputFiles([
      { name: 'recepisse.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
      { name: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') },
    ]);
    await expect(page.getByText(/Fichier refusé .*virus\.exe/)).toBeVisible();
    await expect(page.getByText('recepisse.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(progress).toHaveAttribute('aria-valuenow', '5');

    await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
    await expect(page.getByText('Les deux engagements sont nécessaires pour soumettre.')).toBeVisible();
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: /Soumettre ma candidature/ }).click();
    await expect(page.getByRole('button', { name: /Envoi du dossier…/ })).toBeVisible();
    await expect(page.getByText('La soumission n’est pas encore disponible.')).toBeVisible();
    await expect(progress).toHaveAttribute('aria-valuenow', '5');
  });

  test('aucun accès direct aux espaces ONG, Expert, Structure ni au suivi', async ({ page }) => {
    for (const path of ['/studio/espace', '/studio/espace/page', '/studio/espace/campagnes', '/studio/espace/equipe', '/studio/suivi']) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/studio\/connexion\?suite=/);
    }
    await page.goto('/studio/espace/ong');
    await expect(page).toHaveURL('/');
    await page.goto('/studio/apercu/ong');
    await expect(page).toHaveURL('/');
  });

  test('connexion Studio : aucun accès accordé', async ({ page }) => {
    await page.goto('/studio/connexion');
    await page.getByLabel('E-mail professionnel').fill('contact@ong-demo.org');
    await page.getByLabel('Mot de passe').fill('motdepasse');
    await page.locator('form').getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByText('La connexion Studio n’est pas encore disponible.')).toBeVisible();
    await expect(page).toHaveURL('/studio/connexion');
  });
});

test.describe('Responsive des nouveaux écrans', () => {
  test('1440px : les largeurs maximales Tailwind sont respectées (formulaires centrés)', async ({ page }) => {
    // Régression : une règle CSS globale hors couche (`* { max-width: 100% }`) annulait toutes les classes max-w-*.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app/connexion');
    const largeur = await page.locator('main').evaluate((el) => el.getBoundingClientRect().width);
    expect(largeur).toBeLessThanOrEqual(512);
    await page.goto('/');
    const conteneur = await page.locator('#top').evaluate((el) => el.getBoundingClientRect().width);
    expect(conteneur).toBeLessThanOrEqual(1344); // Hero : conteneur de la maquette (1280 px de contenu)
  });

  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    test(`${width}px : aucun débordement horizontal`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ['/app/onboarding', '/app/connexion', '/app/inscription', '/studio', '/studio/inscription', '/studio/connexion']) {
        await page.goto(path);
        await page.locator('h1').first().waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `débordement sur ${path}`).toBeLessThanOrEqual(0);
      }
    });
  }
});
