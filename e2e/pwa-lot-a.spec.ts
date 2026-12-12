import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** PWA — Lot A (version aperçu développeur : écrans protégés visibles sans compte, aucune session simulée). */

test.describe('Navigation PWA', () => {
  test('mobile : 5 entrées dans l’ordre, Sira au centre', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/app');
    const nav = page.getByRole('navigation', { name: 'Navigation mobile Care4All' });
    await expect(nav.getByRole('button')).toHaveCount(5);
    const libelles = await nav.getByRole('button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label') ?? x.textContent!.trim()));
    expect(libelles).toEqual(['Accueil', 'Conseils', 'Sira', 'Explorer', 'Profil']);
    await expect(nav.getByRole('button', { name: 'Accueil' })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('button', { name: 'Explorer' }).click();
    await expect(page).toHaveURL('/app/explorer');
    await expect(nav.getByRole('button', { name: 'Explorer' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1, name: /Tout Care4All/ })).toBeVisible();
  });

  test('bureau : barre latérale à 9 rubriques + Aide & Protection et sortie rapide', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app');
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    await expect(nav.getByRole('button')).toHaveCount(9);
    const libelles = await nav.getByRole('button').allInnerTexts();
    expect(libelles.map((l) => l.trim())).toEqual([
      'Accueil', 'Santé & Conseils', 'Campagnes & Soins', 'Lives & Vidéos', 'Communauté', 'Annuaire Santé', 'Sira', 'Profil', 'Paramètres',
    ]);
    const aside = page.locator('aside');
    await expect(aside.getByRole('button', { name: 'Aide & Protection' })).toBeVisible();
    await expect(aside.getByRole('button', { name: 'Sortie rapide' })).toBeVisible();
    await nav.getByRole('button', { name: 'Lives & Vidéos' }).click();
    await expect(page).toHaveURL('/app/lives');
    await expect(nav.getByRole('button', { name: 'Lives & Vidéos' })).toHaveAttribute('aria-current', 'page');
  });

  test('rubriques en préparation : état explicite, retour et aide toujours accessibles', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [chemin, titre] of [['/app/lives', 'Lives & Vidéos'], ['/app/parametres', 'Paramètres']]) {
      await page.goto('/app');
      await page.goto(chemin);
      await expect(page.getByRole('heading', { level: 1, name: titre })).toBeVisible();
      await expect(page.getByText('Rubrique en préparation')).toBeVisible();
      await page.getByRole('button', { name: /Retour/ }).first().click();
      await expect(page).toHaveURL('/app');
    }
    await page.getByRole('button', { name: 'Aide & Protection' }).click();
    await expect(page).toHaveURL('/app/aide');
  });

  test('Communauté sans service connecté : état honnête, aucun message inventé, numéros d’aide visibles', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/app/communaute');
    await expect(page.getByRole('heading', { level: 1, name: 'Communauté' })).toBeVisible();
    await expect(page.getByText('Communauté bientôt disponible')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Questions de la Communauté' })).toHaveCount(0);
    await expect(page.getByLabel('En cas d’urgence')).toContainText('114');
  });
});

test.describe('Catalogue du design system', () => {
  test('composants et états affichés ; modale accessible ; toast', async ({ page }) => {
    await page.goto('/catalogue');
    for (const titre of ['Boutons', 'Badges', 'Champs', 'Recherche, filtres et onglets', 'Cartes', 'États', 'Accordéon, modale et notifications']) {
      await expect(page.getByRole('heading', { level: 2, name: titre })).toBeAttached();
    }
    await expect(page.getByRole('button', { name: 'Désactivé' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Chargement…' })).toHaveAttribute('aria-busy', 'true');

    const ouvrir = page.getByRole('button', { name: 'Ouvrir une modale' });
    await ouvrir.click();
    const dialogue = page.getByRole('dialog', { name: 'Exemple de modale' });
    await expect(dialogue).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialogue).toHaveCount(0);
    await expect(ouvrir).toBeFocused();

    await page.getByRole('button', { name: 'Toast erreur' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Le service n’est pas encore connecté.' })).toBeVisible();

    // Onglets : navigation clavier
    await page.getByRole('tab', { name: 'Cartes' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Calendrier' })).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('Responsive (Lot A)', () => {
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    test(`${width}px : aucun débordement`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const chemin of ['/app', '/app/explorer', '/app/parametres', '/catalogue']) {
        await page.goto(chemin);
        await page.locator('h1').first().waitFor();
        await page.waitForTimeout(300);
        expect(await elementsDebordants(page), `contenu coupé sur ${chemin}`).toEqual([]);
      }
    });
  }
});
