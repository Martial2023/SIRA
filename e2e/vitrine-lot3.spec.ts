import { expect, test } from '@playwright/test';

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];

test.describe('Vitrine — Lot 3', () => {
  test('aucune mention technique des directions graphiques', async ({ page }) => {
    for (const path of ['/', '/app', '/studio']) {
      await page.goto(path);
      await page.locator('h1').first().waitFor();
      const text = await page.locator('body').innerText();
      expect(text, path).not.toMatch(/Direction [ABC]|Premium HealthTech|Bold Editorial|Warm Human/);
    }
  });

  test('en-tête : marque Care4All, sans badge géographique', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('header').first();
    await expect(header.getByText('Bénin & Afrique')).toHaveCount(0);
    await expect(header.getByRole('link', { name: /Care4All/ })).toBeVisible();
    await expect(header.locator('img[src="/assets/brand/care4all-symbole.png"]')).toBeVisible();
  });

  test('Hero : badge « Santé communautaire pour tous » uniquement', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Santé communautaire pour tous')).toBeVisible();
    await expect(page.getByText(/Accès libre sans inscription/)).toHaveCount(0);
  });

  test('« Découvrir Sira » mène à la section Sira de la vitrine, sans ouvrir de conversation', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Découvrir Sira' }).first().click();
    await expect(page).toHaveURL(/\/#sira$/);
    await expect(page.getByRole('heading', { name: 'Une alliée claire, bienveillante et encadrée' })).toBeInViewport();
  });

  test('Hero (maquette validée) : Sira présentée par « Découvrir Sira », sans bouton « Parler »', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Parler' })).toHaveCount(0);
    // La carte « Rencontrez Sira » de l'ancien Hero n'existe plus dans la maquette
    await expect(page.getByRole('link', { name: /Rencontrez Sira/ })).toHaveCount(0);
    await page.locator('#top').getByRole('link', { name: 'Découvrir Sira' }).click();
    await expect(page).toHaveURL(/\/#sira$/);
  });

  test('section Sira : trois fonctions et statut honnête', async ({ page }) => {
    await page.goto('/#sira');
    const section = page.locator('#sira');
    for (const title of ['Comprendre', 'Orienter', 'Accompagner']) {
      await expect(section.getByRole('heading', { name: title, exact: true })).toBeVisible();
    }
    await expect(section.getByText('Sira est en cours d’intégration.')).toBeVisible();
    await expect(section.getByRole('img', { name: /Illustration officielle de Sira/ })).toBeVisible();
  });

  test('aucun accès direct aux espaces privés depuis la vitrine', async ({ page }) => {
    await page.goto('/');
    const studioButtons = ['ONG & Associations', 'Structures sanitaires'];
    for (const name of studioButtons) {
      await page.goto('/');
      await page.getByRole('button', { name: new RegExp(name) }).click();
      await expect(page).toHaveURL('/studio');
    }
  });

  for (const width of [320, 390, 768]) {
    test(`${width}px : menu mobile utilisable puis refermé par Échap`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const toggle = page.getByRole('button', { name: 'Ouvrir le menu' });
      await toggle.click();
      const menu = page.getByRole('navigation', { name: 'Menu principal' });
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('button', { name: /Ouvrir Care4All/ })).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    });
  }

  for (const width of WIDTHS) {
    test(`${width}px : en-tête lisible, sans chevauchement`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const header = page.locator('header').first();
      const brand = header.getByRole('link', { name: /Care4All/ });
      const brandBox = (await brand.boundingBox())!;
      // Marque entièrement visible et nom non tronqué
      expect(brandBox.x).toBeGreaterThanOrEqual(0);
      const nameWidth = await brand.locator('span.font-display').evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(nameWidth).toBeLessThanOrEqual(0);
      // Aucun élément de l'en-tête ne se superpose à la marque
      const others = header.locator('> div > div button:visible, > div > nav a:visible');
      for (let i = 0; i < (await others.count()); i++) {
        const b = (await others.nth(i).boundingBox())!;
        expect(b.x, `élément ${i} superposé à la marque`).toBeGreaterThanOrEqual(brandBox.x + brandBox.width);
        expect(b.x + b.width).toBeLessThanOrEqual(width);
      }
    });
  }
});

test.describe('PWA installable', () => {
  test('manifest avec icônes carrées 192 et 512 px accessibles', async ({ request }) => {
    const res = await request.get('/manifest.webmanifest');
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.start_url).toBe('/app');
    expect(manifest.theme_color).toBe('#673AB7');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    for (const icon of manifest.icons) {
      const r = await request.get(icon.src);
      expect(r.ok(), icon.src).toBeTruthy();
      expect(r.headers()['content-type']).toContain('image/png');
    }
  });

  test('deux familles de polices seulement', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('link[href*="fonts.googleapis.com/css2"]').getAttribute('href');
    const families = [...href!.matchAll(/family=([^:&]+)/g)].map((m) => decodeURIComponent(m[1]).replace(/\+/g, ' '));
    expect(families.sort()).toEqual(['DM Sans', 'Plus Jakarta Sans']);
  });
});
