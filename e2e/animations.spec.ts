import { expect, test, type Page } from '@playwright/test';

/**
 * Vérifie que les animations se déclenchent RÉELLEMENT dans le navigateur (et pas seulement qu'elles sont déclarées).
 * Un enregistreur injecté avant le chargement relève, à chaque image, l'opacité et le décalage vertical
 * des éléments animés.
 */
async function startRecorder(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __anim: Record<string, { minO: number; maxY: number; lastO: number }> };
    w.__anim = {};
    const track = (key: string, el: Element | null) => {
      if (!el) return;
      const cs = getComputedStyle(el);
      const y = cs.transform === 'none' ? 0 : Math.abs(new DOMMatrix(cs.transform).m42);
      const o = +cs.opacity;
      const r = (w.__anim[key] ??= { minO: 1, maxY: 0, lastO: o });
      r.minO = Math.min(r.minO, o);
      r.maxY = Math.max(r.maxY, y);
      r.lastO = o;
    };
    const loop = () => {
      track('motTitre', document.querySelector('h1 span.inline-block'));
      track('dernierMotTitre', document.querySelector('h1 span.inline-block:last-child'));
      track('titreMission', document.querySelector('#mission h2')?.closest('[style*="opacity"]') ?? null);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

const readAnim = (page: Page) =>
  page.evaluate(() => (window as unknown as { __anim: Record<string, { minO: number; maxY: number; lastO: number }> }).__anim);

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`Animations de la vitrine (${viewport.width}px)`, () => {
    test.use({ viewport });

    test('le titre du Hero apparaît mot par mot au chargement', async ({ page }) => {
      await startRecorder(page);
      await page.goto('/');
      await page.locator('h1').waitFor();
      // Fin d'animation attendue explicitement (sous charge, une attente fixe peut tomber sur la dernière image)
      await expect.poll(async () => (await readAnim(page)).dernierMotTitre?.lastO, { timeout: 8000 }).toBe(1);
      const a = await readAnim(page);
      // Départ invisible et décalé, arrivée visible et en place
      expect(a.motTitre.minO).toBeLessThan(0.3);
      expect(a.motTitre.maxY).toBeGreaterThan(5);
      expect(a.motTitre.lastO).toBe(1);
    });

    test('les sections se révèlent au défilement', async ({ page }) => {
      await startRecorder(page);
      await page.goto('/');
      await page.locator('h1').waitFor();
      await page.waitForTimeout(400);
      // Section FAQ : toujours hors de la fenêtre au chargement, quelle que soit la largeur
      const titre = page.locator('#faq h2');
      const opacite = () => titre.evaluate((el) => +getComputedStyle(el.closest('[style*="opacity"]')!).opacity);
      expect(await opacite(), 'section encore masquée avant défilement').toBeLessThan(0.5);
      await titre.scrollIntoViewIfNeeded();
      await expect.poll(opacite).toBe(1);
    });

    test('le survol d’une carte la soulève', async ({ page, isMobile }) => {
      test.skip(isMobile, 'pas de survol sur écran tactile');
      await page.goto('/#sira');
      const card = page.locator('#sira h3', { hasText: 'Comprendre' }).locator('xpath=..');
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      // Décalage vertical appliqué à la carte elle-même (indépendant du défilement)
      const translateY = () => card.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
      expect(await translateY()).toBe(0);
      await card.hover();
      await expect.poll(translateY).toBeLessThan(-3);
    });
  });
}

test.describe('prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('aucun déplacement et contenu lisible immédiatement', async ({ page }) => {
    await startRecorder(page);
    await page.goto('/');
    await page.locator('h1').waitFor();
    await page.waitForTimeout(1200);
    const a = await readAnim(page);
    expect(a.motTitre.maxY).toBe(0);
    expect(a.motTitre.lastO).toBe(1);
  });
});
