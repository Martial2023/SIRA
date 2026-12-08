import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/**
 * Espace professionnel ONG — exécuté sur la version « aperçu développeur » (port 4174),
 * seule version où l'espace protégé est visible sans session. Aucun faux compte n'y est connecté.
 */

test.describe('Espace Studio (aperçu développeur)', () => {
  test('bannière d’aperçu et aucune organisation inventée', async ({ page }) => {
    await page.goto('/studio/espace');
    await expect(page.getByText(/Aperçu développeur/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bienvenue dans votre espace' })).toBeVisible();
    await expect(page.getByText('Statut de vérification indisponible : service non connecté')).toBeVisible();
    await expect(page.getByText('Organisation non chargée')).toBeVisible();
    await expect(page.getByText(/Organisation vérifiée|Vérifiée/)).toHaveCount(0);
  });

  test('carte « Votre page publique » et quatre modules principaux', async ({ page }) => {
    await page.goto('/studio/espace');
    await expect(page.getByRole('heading', { name: 'Votre page publique' })).toBeVisible();
    for (const [nom, chemin] of [['Mes campagnes', 'campagnes'], ['Mes publications', 'publications'], ['Lives & vidéos', 'lives'], ['Mon équipe', 'equipe']]) {
      await page.goto('/studio/espace');
      await page.locator('main').getByRole('button', { name: new RegExp(nom) }).click();
      await expect(page).toHaveURL(`/studio/espace/${chemin}`);
      await expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
      await expect(page.getByText('Module en préparation')).toBeVisible();
    }
  });

  test('« Modifier ma page » ouvre l’éditeur ; « Prévisualiser » ouvre l’aperçu', async ({ page }) => {
    await page.goto('/studio/espace');
    await page.getByRole('button', { name: 'Prévisualiser' }).click();
    const dialog = page.getByRole('dialog', { name: 'Prévisualisation de la page publique' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('radio', { name: 'Ordinateur' }).click();
    await expect(dialog.getByRole('radio', { name: 'Ordinateur' })).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: /Modifier ma page/ }).click();
    await expect(page).toHaveURL('/studio/espace/page');
    await expect(page.getByRole('heading', { name: 'Éditeur de page publique' })).toBeVisible();
  });

  test('éditeur : onglets, aperçu en direct et enregistrement honnête', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio/espace/page');
    await page.getByLabel('Nom public').fill('ONG Exemple');
    const apercu = page.locator('article');
    await expect(apercu.getByRole('heading', { name: 'ONG Exemple' })).toBeVisible();
    // Jamais de badge « Vérifiée » sans décision du backend
    await expect(apercu.getByText('Vérifiée')).toHaveCount(0);

    for (const onglet of ['Présentation', 'Localisation', 'Contacts', 'Galerie', 'Identité']) {
      await page.getByRole('tab', { name: onglet }).click();
      await expect(page.getByRole('tab', { name: onglet })).toHaveAttribute('aria-selected', 'true');
    }
    await page.getByRole('tab', { name: 'Présentation' }).click();
    await page.getByLabel('Mission').fill('Rendre le dépistage accessible à tous.');
    await expect(apercu.getByText('Rendre le dépistage accessible à tous.')).toBeVisible();

    // Données non enregistrées identifiées comme telles
    await expect(page.getByText('Brouillon non enregistré')).toBeVisible();
    await expect(page.getByText('— données non enregistrées')).toBeVisible();

    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('button', { name: /Enregistrement…/ })).toBeVisible();
    await expect(page.getByText('L’enregistrement n’est pas encore disponible.')).toBeVisible();
    // Le brouillon reste signalé comme non enregistré après l'échec
    await expect(page.getByText('Brouillon non enregistré')).toBeVisible();

    // Soumission : champs requis contrôlés avant tout envoi
    await page.getByRole('button', { name: 'Soumettre pour validation' }).click();
    await expect(page.getByText(/Champs requis avant la soumission/)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Présentation' })).toHaveAttribute('aria-selected', 'true');
    await page.getByLabel('Description').fill('Association de santé communautaire.');
    await page.getByRole('tab', { name: 'Localisation' }).click();
    await page.getByLabel('Ville').fill('Cotonou');
    await page.getByRole('tab', { name: 'Contacts' }).click();
    await page.getByLabel('E-mail professionnel').fill('contact@');
    await expect(page.getByText('Adresse e-mail invalide.')).toBeVisible();
    await page.getByLabel('Site officiel').fill('http://exemple.org');
    await expect(page.getByText('Le lien doit commencer par https:// .')).toBeVisible();
    await page.getByRole('button', { name: 'Soumettre pour validation' }).click();
    await expect(page.getByText('La soumission n’est pas encore disponible.')).toHaveCount(0);
    await page.getByLabel('E-mail professionnel').fill('contact@ong-exemple.org');
    await page.getByLabel('Site officiel').fill('https://ong-exemple.org');
    await page.getByRole('button', { name: 'Soumettre pour validation' }).click();
    await expect(page.getByRole('button', { name: /Envoi…/ })).toBeVisible();
    await expect(page.getByText('La soumission n’est pas encore disponible.')).toBeVisible();
    await expect(page.getByText(/Organisation vérifiée|Soumission réussie|enregistré avec succès/i)).toHaveCount(0);
  });

  test('aperçu : note « brouillon non enregistré » et bascule mobile/ordinateur', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio/espace/page');
    await page.getByLabel('Nom public').fill('ONG Exemple');
    await page.getByRole('button', { name: 'Prévisualiser' }).click();
    const dialog = page.getByRole('dialog', { name: 'Prévisualisation de la page publique' });
    await expect(dialog.getByText(/Brouillon non enregistré : ces informations n’existent que dans cette page/)).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'ONG Exemple' })).toBeVisible();
    await dialog.getByRole('radio', { name: 'Ordinateur' }).click();
    await expect(dialog.getByRole('radio', { name: 'Ordinateur' })).toHaveAttribute('aria-checked', 'true');
    await dialog.getByRole('button', { name: 'Fermer l’aperçu' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('barre latérale : indicateur de rubrique active', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio/espace');
    const nav = page.getByRole('navigation', { name: 'Espace Studio' });
    await nav.getByRole('button', { name: 'Galerie' }).click();
    await expect(page).toHaveURL('/studio/espace/galerie');
    await expect(nav.getByRole('button', { name: 'Galerie' })).toHaveAttribute('aria-current', 'page');
  });

  for (const width of [320, 390, 768]) {
    test(`${width}px : tiroir de navigation mobile`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/studio/espace');
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
      const tiroir = page.getByRole('dialog', { name: 'Menu de l’espace Studio' });
      await expect(tiroir).toBeVisible();
      await tiroir.getByRole('button', { name: 'Mon équipe' }).click();
      await expect(page).toHaveURL('/studio/espace/equipe');
      await expect(tiroir).toHaveCount(0);
    });
  }

  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    test(`${width}px : aucun débordement (accueil et éditeur)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/studio/espace', '/studio/espace/page']) {
        await page.goto(path);
        await page.locator('h1').first().waitFor();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, path).toBeLessThanOrEqual(0);
        expect(await elementsDebordants(page), `contenu coupé sur ${path}`).toEqual([]);
      }
    });
  }
});
