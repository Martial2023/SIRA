import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** Largeurs exigées par le cahier des charges (§13). */
const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];
const PAGES = ['/', '/app', '/app/sante-conseils', '/app/campagnes', '/app/sira', '/app/profil', '/app/aide', '/studio', '/studio/inscription/expert'];

test.describe('Démarrage', () => {
  test('aucune erreur JavaScript et contenu affiché (plus d’écran blanc)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('l’administration n’est pas accessible depuis l’application publique', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL('/');
    await expect(page.getByText('Portail d’administration')).toHaveCount(0);
  });
});

test.describe('Navigation', () => {
  test('chaque écran a sa propre URL', async ({ page }) => {
    await page.goto('/app');
    await page.locator('main').getByRole('button', { name: /^Conseils Comprendre/ }).click();
    await expect(page).toHaveURL('/app/sante-conseils');
  });

  test('« Retour » ne fait jamais quitter Care4All, même en arrivant directement', async ({ page }) => {
    await page.goto('/app/campagnes');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await expect(page).toHaveURL('/app');
  });

  test('« Retour » revient à l’écran précédent dans l’application', async ({ page }) => {
    // Navigation par clics (comme un utilisateur) : Accueil → Santé & Conseils → Campagnes.
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/app');
    await page.locator('main').getByRole('button', { name: /^Conseils Comprendre/ }).click();
    await expect(page).toHaveURL('/app/sante-conseils');
    await page.locator('aside').getByRole('button', { name: 'Campagnes & Soins' }).click();
    await expect(page).toHaveURL('/app/campagnes');
    await page.getByRole('button', { name: 'Retour' }).first().click();
    await expect(page).toHaveURL('/app/sante-conseils');
  });
});

test.describe('Sortie rapide', () => {
  test.beforeEach(async ({ page }) => {
    // Page neutre simulée : le test ne dépend pas d'Internet.
    await page.route('https://www.google.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Neutre</title><p>page neutre</p>' })
    );
  });

  test('le bouton quitte immédiatement et ne laisse pas l’écran Aide dans l’historique', async ({ page }) => {
    await page.goto('/app');
    await page.goto('/app/aide');
    await page.getByRole('button', { name: 'Sortie rapide immédiate' }).click();
    await expect(page).toHaveURL(/google\.com/);
    await page.goBack();
    await expect(page).not.toHaveURL(/\/app\/aide/);
  });

  test('deux appuis sur Échap déclenchent la sortie rapide', async ({ page }) => {
    await page.goto('/app/aide');
    await page.locator('h1').first().waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/google\.com/);
  });

  test('aucun écran « météo » factice ni bouton de retour vers Care4All', async ({ page }) => {
    await page.goto('/app/aide');
    await expect(page.getByText('Écran neutre de sortie rapide activé')).toHaveCount(0);
    await expect(page.getByText('Revenir à Care4All')).toHaveCount(0);
  });
});

test.describe('Responsive', () => {
  for (const width of WIDTHS) {
    test(`${width}px : aucun débordement horizontal`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PAGES) {
        await page.goto(path);
        await page.locator('h1').first().waitFor();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `débordement sur ${path}`).toBeLessThanOrEqual(0);
        expect(await elementsDebordants(page), `contenu coupé sur ${path}`).toEqual([]);
      }
    });
  }

  for (const width of WIDTHS.filter((w) => w < 1024)) {
    test(`${width}px : la navigation mobile ne masque aucun contenu`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      for (const path of ['/app', '/app/aide', '/app/profil', '/app/campagnes']) {
        await page.goto(path);
        await page.locator('h1').first().waitFor();
        // Les listes se chargent de façon asynchrone (squelettes `aria-busy`) : on mesure une fois la page complète.
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
        // Mesure après le chargement des polices web (leur application rallonge la page de quelques pixels)
        // et avec un défilement instantané (le défilement « smooth » global n'atteint pas le bas en 150 ms).
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await page.waitForTimeout(150);
        const { contentBottom, navTop } = await page.evaluate(() => {
          const main = document.querySelector('main')!;
          const nav = document.querySelector('nav[aria-label="Navigation mobile Care4All"]')!;
          return {
            contentBottom: main.getBoundingClientRect().bottom,
            navTop: nav.getBoundingClientRect().top,
          };
        });
        // Tolérance d'un pixel : arrondis sous-pixel du navigateur
        expect(contentBottom, `contenu masqué sur ${path}`).toBeLessThanOrEqual(navTop + 1);
      }
    });

    test(`${width}px : le contenu PWA occupe toute la largeur disponible`, async ({ page }) => {
      // Régression : un `col-span-12` sans grille à 12 colonnes comprimait le contenu à ~230 px.
      await page.setViewportSize({ width, height: 700 });
      for (const path of ['/app', '/app/aide', '/app/sira']) {
        await page.goto(path);
        await page.locator('h1').first().waitFor();
        const mainWidth = await page.evaluate(() => document.querySelector('main')!.getBoundingClientRect().width);
        // Largeur de la page moins les marges latérales (16 px ou 24 px de chaque côté).
        expect(mainWidth, `contenu comprimé sur ${path}`).toBeGreaterThanOrEqual(width - 48);
      }
    });

    test(`${width}px : les 5 onglets de navigation mobile sont visibles`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/app');
      const nav = page.getByRole('navigation', { name: 'Navigation mobile Care4All' });
      const buttons = nav.getByRole('button');
      await expect(buttons).toHaveCount(5);
      for (let i = 0; i < 5; i++) {
        const box = await buttons.nth(i).boundingBox();
        expect(box, `onglet ${i + 1}`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }
    });
  }
});
