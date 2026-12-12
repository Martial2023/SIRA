import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** PWA — Lot C : Explorer et Santé & Conseils (version aperçu : contenus de démonstration signalés). */

test.describe('Explorer', () => {
  test('5 rubriques illustrées, chacune ouvre sa page', async ({ page }) => {
    for (const [nom, chemin] of [['Santé & Conseils', '/app/sante-conseils'], ['Campagnes & Soins', '/app/campagnes'], ['Annuaire Santé', '/app/annuaire'], ['Lives & Vidéos', '/app/lives'], ['Communauté', '/app/communaute']]) {
      await page.goto('/app/explorer');
      const liste = page.getByRole('list', { name: 'Rubriques de Care4All' });
      await expect(liste.getByRole('button')).toHaveCount(5);
      await liste.getByRole('button', { name: new RegExp(`^${nom.replace('&', '\\&')}`) }).click();
      await expect(page).toHaveURL(chemin);
    }
  });

  test('rubriques en préparation signalées honnêtement', async ({ page }) => {
    await page.goto('/app/explorer');
    await expect(page.getByRole('button', { name: /Lives & Vidéos.*\(en préparation\)/ })).toBeVisible();
    // La Communauté est ouverte : elle n'est plus annoncée « en préparation »
    const communaute = page.getByRole('list', { name: 'Rubriques de Care4All' }).getByRole('button', { name: /^Communauté/ });
    await expect(communaute).toBeVisible();
    await expect(communaute).not.toHaveAccessibleName(/en préparation/);
  });
});

test.describe('Santé & Conseils', () => {
  test('recherche fonctionnelle, thèmes, types et état vide', async ({ page }) => {
    await page.goto('/app/sante-conseils');
    await expect(page.getByRole('heading', { level: 1, name: /Comprendre sa santé/ })).toBeVisible();
    await expect(page.getByText('9 contenus')).toBeVisible();
    await expect(page.getByText('Démonstration').first()).toBeVisible();

    const recherche = page.getByRole('searchbox', { name: 'Rechercher un conseil de santé' });
    await recherche.fill('moustiquaire');
    await expect(page.getByText('2 contenus')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Paludisme : les bons réflexes/ })).toBeVisible();
    await recherche.fill('fievre'); // sans accent
    await expect(page.getByRole('button', { name: /^Paludisme : les bons réflexes/ })).toBeVisible();
    await recherche.fill('zzz introuvable');
    await expect(page.getByText('Aucun contenu ne correspond')).toBeVisible();
    await page.getByRole('button', { name: 'Effacer les filtres' }).click();
    await expect(page.getByText('9 contenus')).toBeVisible();

    await page.getByRole('group', { name: 'Filtrer par thème' }).getByRole('button', { name: /Santé mentale/ }).click();
    await expect(page.getByText(/^1 contenu(?!s)/)).toBeVisible();
    await page.getByRole('group', { name: 'Filtrer par thème' }).getByRole('button', { name: /Tous les thèmes/ }).click();
    await page.getByRole('tab', { name: 'Articles' }).click();
    await expect(page.getByText('3 contenus')).toBeVisible();
  });

  test('favoris : aucun enregistrement simulé', async ({ page }) => {
    await page.goto('/app/sante-conseils');
    const coeur = page.getByRole('button', { name: /Ajouter aux favoris : Puberté/ });
    await coeur.click();
    await expect(page.getByText(/Les favoris seront disponibles avec votre compte/)).toBeVisible();
    await expect(coeur).toHaveAttribute('aria-pressed', 'false');
  });

  test('fiche détaillée : durée, mise à jour, sources, avertissement, contenus liés', async ({ page }) => {
    await page.goto('/app/sante-conseils');
    await page.getByRole('button', { name: /^Stress et anxiété/ }).click();
    await expect(page).toHaveURL('/app/sante-conseils/stress-anxiete-en-parler');
    await expect(page.getByRole('heading', { level: 1, name: /Stress et anxiété/ })).toBeVisible();
    await expect(page.getByText(/5 min de lecture/)).toBeVisible();
    await expect(page.getByText(/Mis à jour le/).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sources et références' })).toBeVisible();
    await expect(page.getByText('Contenu de démonstration, non relu par un professionnel de santé.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'En cas d’urgence' })).toBeVisible();
    await page.getByRole('button', { name: 'Bibliothèque' }).click();
    await expect(page).toHaveURL('/app/sante-conseils');
  });

  test('fiche introuvable : état explicite', async ({ page }) => {
    await page.goto('/app/sante-conseils/contenu-inexistant');
    await expect(page.getByText('Contenu introuvable')).toBeVisible();
  });
});

test.describe('Lecteur de capsules', () => {
  test('progression, boutons, clavier, sources, écran de fin et retour', async ({ page }) => {
    await page.goto('/app/sante-conseils/paludisme-bons-reflexes');
    await page.getByRole('button', { name: 'Lire la capsule' }).click();
    await expect(page).toHaveURL('/app/sante-conseils/paludisme-bons-reflexes/lecture');
    const lecteur = page.getByRole('dialog', { name: 'Lecteur de capsule' });
    const progression = lecteur.getByRole('progressbar', { name: 'Progression de la capsule' });
    await expect(progression).toHaveAttribute('aria-valuenow', '1');
    await expect(lecteur.getByRole('heading', { name: 'Dormir sous moustiquaire' })).toBeVisible();

    await lecteur.getByRole('button', { name: 'Suivant' }).click();
    await expect(progression).toHaveAttribute('aria-valuenow', '2');
    await page.keyboard.press('ArrowRight');
    await expect(lecteur.getByRole('heading', { name: 'La fièvre, un signal d’alerte' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(lecteur.getByRole('heading', { name: 'Limiter les eaux stagnantes' })).toBeVisible();

    await lecteur.getByRole('button', { name: 'Sources' }).click();
    const sources = page.getByRole('dialog', { name: 'Sources et références' });
    await expect(sources).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sources).toHaveCount(0);
    await expect(lecteur).toBeVisible(); // Échap ferme d'abord la fenêtre des sources, pas le lecteur

    await lecteur.getByRole('button', { name: 'Suivant' }).click();
    await lecteur.getByRole('button', { name: 'Terminer' }).click();
    await expect(lecteur.getByRole('heading', { name: 'Bravo, vous avez tout lu !' })).toBeVisible();
    await lecteur.getByRole('button', { name: 'Retour à la bibliothèque' }).click();
    await expect(page).toHaveURL('/app/sante-conseils');
  });

  test('Échap et bouton Fermer ramènent à la fiche', async ({ page }) => {
    await page.goto('/app/sante-conseils/sextorsion-reagir/lecture');
    await expect(page.getByRole('dialog', { name: 'Lecteur de capsule' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/app/sante-conseils/sextorsion-reagir');
    await page.goto('/app/sante-conseils/sextorsion-reagir/lecture');
    await page.getByRole('button', { name: 'Fermer la capsule' }).click();
    await expect(page).toHaveURL('/app/sante-conseils/sextorsion-reagir');
  });
});

test.describe('Responsive (Lot C)', () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`${width}px : Explorer, bibliothèque, fiche et lecteur sans débordement`, async ({ page }) => {
      await page.setViewportSize({ width, height: 860 });
      for (const chemin of ['/app/explorer', '/app/sante-conseils', '/app/sante-conseils/stress-anxiete-en-parler', '/app/sante-conseils/paludisme-bons-reflexes/lecture']) {
        await page.goto(chemin);
        await page.locator('h1, h2').first().waitFor();
        await page.waitForTimeout(500);
        expect(await elementsDebordants(page), `contenu coupé sur ${chemin}`).toEqual([]);
      }
      // Le lecteur garde ses boutons de navigation visibles
      await expect(page.getByRole('button', { name: 'Suivant' })).toBeInViewport();
    });
  }
});
