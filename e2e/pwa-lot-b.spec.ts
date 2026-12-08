import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** PWA — Lot B : accueil éditorial (version aperçu développeur : données de démonstration signalées). */

test.describe('Accueil éditorial', () => {
  test('sections, salutation sans prénom inventé, données de démonstration signalées', async ({ page }) => {
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1, name: 'Prenez soin de vous, à votre rythme.' })).toBeVisible();
    await expect(page.getByText(/^(Bonjour|Bonsoir) 👋$/)).toBeVisible();
    for (const section of ['À la une', 'Près de vous', 'Sira', 'Initiatives à venir', 'À découvrir', 'Acteurs de santé']) {
      await expect(page.getByRole('region', { name: section })).toBeAttached();
    }
    await expect(page.getByText('Démonstration').first()).toBeVisible();
    // Aucun acteur présenté comme vérifié sans décision du serveur
    await expect(page.getByLabel('Vérifié')).toHaveCount(0);
  });

  test('accès rapides : chaque carte ouvre sa rubrique', async ({ page }) => {
    for (const [nom, chemin] of [[/^Conseils Comprendre/, '/app/sante-conseils'], [/^Campagnes Près/, '/app/campagnes'], [/^Annuaire ONG/, '/app/annuaire'], [/^Sira Votre alliée/, '/app/sira'], [/^Lives Lives/, '/app/lives'], [/^Communauté Échanges/, '/app/communaute']] as const) {
      await page.goto('/app');
      await page.locator('main').getByRole('button', { name: nom }).click();
      await expect(page).toHaveURL(chemin);
    }
  });

  test('près de vous : localité choisie, conservée, sans géolocalisation automatique', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __geo: number }).__geo = 0;
      const g = navigator.geolocation;
      if (g) {
        g.getCurrentPosition = () => { (window as unknown as { __geo: number }).__geo++; };
        g.watchPosition = () => { (window as unknown as { __geo: number }).__geo++; return 0; };
      }
    });
    await page.goto('/app');
    const zone = page.getByRole('region', { name: 'Près de vous' });
    await zone.getByLabel('Votre localité').selectOption('Porto-Novo');
    await expect(zone.getByText('Sensibilisation au paludisme')).toBeVisible();
    await expect(zone.getByText('Dépistage gratuit IST et VIH')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Près de vous' }).getByLabel('Votre localité')).toHaveValue('Porto-Novo');
    await zone.getByLabel('Votre localité').selectOption('Kara');
    await expect(zone.getByText('Aucune initiative publiée ici pour l’instant')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __geo: number }).__geo)).toBe(0);
  });

  test('notifications : aucune notification inventée ; recherche : message honnête', async ({ page }) => {
    await page.goto('/app');
    await page.getByRole('button', { name: 'Notifications' }).click();
    await expect(page.getByRole('dialog', { name: 'Notifications' }).getByText('Aucune notification')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('searchbox', { name: 'Rechercher dans Care4All' }).fill('paludisme');
    await page.keyboard.press('Enter');
    await expect(page.getByText('La recherche dans tout Care4All sera disponible prochainement.')).toBeVisible();
  });

  test('carte Sira : illustration officielle et accès à Sira', async ({ page }) => {
    await page.goto('/app');
    const sira = page.getByRole('region', { name: 'Sira' });
    await expect(sira.getByRole('img', { name: 'Illustration officielle de Sira' })).toBeVisible();
    await sira.getByRole('button', { name: 'Parler à Sira' }).click();
    await expect(page).toHaveURL('/app/sira');
  });

  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    test(`${width}px : accueil sans débordement`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/app');
      await page.locator('h1').first().waitFor();
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += 500) await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(800);
      expect(await elementsDebordants(page)).toEqual([]);
    });
  }
});
