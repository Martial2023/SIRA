import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** Landing publique Care4All Studio (maquette de référence) — version publique. */

test.describe('Studio — présentation publique', () => {
  test('sections de la maquette et navigation par ancres', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rejoignez le réseau des acteurs de santé qui font la différence');
    for (const titre of ['Pourquoi devenir partenaire ?', 'Quel est votre profil ?', 'Comment ça fonctionne ?', 'Tout savoir sur Care4All Studio', 'Prêt à devenir partenaire ?']) {
      await expect(page.getByRole('heading', { name: titre })).toBeAttached();
    }
    const nav = page.getByRole('navigation', { name: 'Navigation Studio' });
    for (const [lien, ancre] of [['Profils', 'profils'], ['Fonctionnement', 'fonctionnement'], ['Avantages', 'avantages'], ['FAQ', 'faq']]) {
      await nav.getByRole('link', { name: lien }).click();
      await expect(page).toHaveURL(new RegExp(`#${ancre}$`));
      await expect(page.locator(`#${ancre}`)).toBeInViewport();
    }
    await nav.getByRole('link', { name: 'Accueil' }).click();
    await expect(page).toHaveURL('/');
  });

  test('Hero : trois étiquettes de profil posées sur la photographie', async ({ page }) => {
    await page.goto('/studio');
    for (const label of ['ONG / Association', 'Expert de santé', 'Structure sanitaire']) {
      await expect(page.locator(`[data-etiquette="${label}"]`)).toBeVisible();
    }
    await expect(page.getByRole('img', { name: /membre d’ONG, une médecin et une infirmière/ })).toBeVisible();
  });

  test('chaque profil ouvre sa candidature', async ({ page }) => {
    for (const [nom, chemin] of [['ONG / Association', 'ong'], ['Expert de santé', 'expert'], ['Structure sanitaire', 'structure']]) {
      await page.goto('/studio');
      await page.getByRole('button', { name: `${nom} — commencer ma candidature` }).click();
      await expect(page).toHaveURL(`/studio/inscription/${chemin}`);
    }
  });

  test('« Rejoindre Studio » et « Se connecter » mènent aux bons parcours', async ({ page }) => {
    await page.goto('/studio');
    await page.locator('#haut').getByRole('button', { name: 'Rejoindre Studio' }).click();
    await expect(page).toHaveURL('/studio/inscription');
    await page.goto('/studio');
    await page.locator('#haut').getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL('/studio/connexion');
  });

  test('FAQ : ouverture et fermeture', async ({ page }) => {
    await page.goto('/studio#faq');
    const q = page.getByRole('button', { name: /Comment se déroule la vérification/ });
    await expect(q).toHaveAttribute('aria-expanded', 'false');
    await q.click();
    await expect(q).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText(/Aucun compte n’est validé automatiquement/)).toBeVisible();
  });

  for (const width of [320, 390, 768]) {
    test(`${width}px : menu mobile animé, utilisable et refermé par Échap`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/studio');
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
      const menu = page.getByRole('navigation', { name: 'Menu Studio' });
      await expect(menu).toBeVisible();
      await menu.getByRole('link', { name: 'FAQ' }).click();
      await expect(page).toHaveURL(/#faq$/);
      await expect(menu).toHaveCount(0);
      await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('navigation', { name: 'Menu Studio' })).toHaveCount(0);
    });
  }

  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    test(`${width}px : aucun débordement, étiquettes du Hero dans la photo`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/studio');
      await page.locator('h1').waitFor();
      await page.waitForTimeout(1600);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await elementsDebordants(page), 'contenu coupé').toEqual([]);
      const photo = (await page.getByRole('img', { name: /membre d’ONG/ }).boundingBox())!;
      if (width < 640) {
        // Mobile : étiquettes lisibles (≥ 13 px) posées sous la photo, entièrement visibles
        for (const label of ['ONG / Association', 'Expert de santé', 'Structure sanitaire']) {
          const chip = page.locator(`[data-etiquette-mobile="${label}"]`);
          await expect(chip).toBeVisible();
          const box = (await chip.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          const taille = await chip.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
          expect(taille).toBeGreaterThanOrEqual(13);
        }
      } else {
        // Les étiquettes restent posées dans la photo, à l'emplacement de la maquette
        for (const label of ['ONG / Association', 'Expert de santé', 'Structure sanitaire']) {
          const box = (await page.locator(`[data-etiquette="${label}"]`).boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(photo.x - 1);
          expect(box.x + box.width).toBeLessThanOrEqual(Math.min(photo.x + photo.width, width) + 1);
          expect(box.y + box.height).toBeLessThanOrEqual(photo.y + photo.height + 1);
        }
      }
    });
  }

  test('emplacements d’images à proportions fixes (originaux HD sans retouche du CSS)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio');
    const ratio = await page.getByRole('img', { name: /membre d’ONG/ }).evaluate((el) => {
      const r = el.parentElement!.getBoundingClientRect();
      return r.width / r.height;
    });
    expect(ratio).toBeCloseTo(845 / 370, 1);
    await page.locator('#profils').scrollIntoViewIfNeeded();
    const ratios = await page.locator('#profils button img').evaluateAll((imgs) =>
      imgs.map((i) => {
        const r = i.parentElement!.getBoundingClientRect();
        return +(r.width / r.height).toFixed(1);
      })
    );
    expect(ratios).toEqual([+(140 / 139).toFixed(1), +(142 / 139).toFixed(1), +(192 / 103).toFixed(1)]);
  });

  test('1440px : « Comment ça fonctionne ? » sur deux lignes', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio#fonctionnement');
    const lignes = await page.locator('#fonctionnement h2').evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return Math.round(el.getBoundingClientRect().height / lh);
    });
    expect(lignes).toBe(2);
  });
});
