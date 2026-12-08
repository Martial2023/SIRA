import { expect, test, type Page } from '@playwright/test';
import { elementsDebordants } from './outils';

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440, 1920];

/** Fait défiler toute la page pour déclencher les révélations au défilement. */
async function toutReveler(page: Page) {
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 400) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(700);
}

/** Textes (lignes réelles, pas seulement les boîtes) qui sortent de la fenêtre. */
const textesHorsEcran = (page: Page) =>
  page.evaluate(() => {
    const L = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('h1, h2, h3, p, li, a, button, span'))) {
      if (el.closest('header')) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const r of Array.from(range.getClientRects())) {
        if (r.width && (r.right > L + 1 || r.left < -1)) {
          out.push(`${el.tagName} « ${el.textContent!.trim().slice(0, 40)} »`);
          break;
        }
      }
    }
    return [...new Set(out)].slice(0, 5);
  });

test.describe('Vitrine — sections 03, 04, partenaires et 05', () => {
  test('contenus demandés et liens', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 2, name: 'Apprendre et comprendre sa santé, sans tabou.' })).toBeAttached();
    await expect(page.getByRole('heading', { level: 2, name: 'Des initiatives de santé plus proches de vous.' })).toBeAttached();
    await expect(page.getByRole('heading', { level: 2, name: 'Un espace pour les acteurs qui font avancer la santé.' })).toBeAttached();
    for (const theme of ['Puberté & croissance', 'Santé sexuelle & reproductive', 'IST & dépistage VIH', 'Autres contenus prévus']) {
      await expect(page.locator('#apprendre').getByRole('heading', { name: theme })).toBeAttached();
    }
    for (const cat of ['Dépistage', 'Sensibilisation', 'Don de sang', 'Consultations gratuites ou à tarif réduit']) {
      await expect(page.locator('#campagnes').getByRole('heading', { name: cat, exact: true })).toBeAttached();
    }

    await page.getByRole('button', { name: /Découvrir les conseils/ }).click();
    await expect(page).toHaveURL(/\/app\/(onboarding|connexion)\?suite=%2Fapp%2Fsante-conseils/);
    await page.goto('/');
    await page.getByRole('button', { name: /Découvrir les campagnes/ }).click();
    await expect(page).toHaveURL(/\/app\/(onboarding|connexion)\?suite=%2Fapp%2Fcampagnes/);
    await page.goto('/');
    await page.locator('#studio').getByRole('button', { name: /Découvrir Care4All Studio/ }).click();
    await expect(page).toHaveURL('/studio');
  });

  test('aucun contenu fictif présenté comme réel', async ({ page }) => {
    await page.goto('/');
    const texte = await page.locator('body').innerText();
    // Plus de campagnes datées de démonstration, de faux partenaires ni de capsules présentées comme publiées
    expect(texte).not.toMatch(/\[Démo\]|• Démo|\(Démo\)|aperçu simulé|Exemples simulés|diapositives|Voir le calendrier|Trouver une collecte \(démo\)/i);
    expect(texte).not.toMatch(/Capsules visuelles courtes/);
    await expect(page.getByText('Les premiers partenaires seront présentés ici après vérification.')).toBeVisible();
  });

  test('badges numérotés 01 à 06 : petits, lisibles et en gras', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await toutReveler(page);
    for (const n of ['01', '02', '03', '04', '05', '06']) {
      const badge = page.locator('section span.rounded-full', { hasText: new RegExp(`^${n}`) }).first();
      await expect(badge).toBeVisible();
      const { taille, graisse, hauteur } = await badge.evaluate((el) => ({
        taille: parseFloat(getComputedStyle(el).fontSize),
        graisse: +getComputedStyle(el).fontWeight,
        hauteur: el.getBoundingClientRect().height,
      }));
      expect(taille, `badge ${n}`).toBeGreaterThanOrEqual(14);
      expect(graisse, `badge ${n}`).toBeGreaterThanOrEqual(700);
      expect(hauteur, `badge ${n}`).toBeGreaterThanOrEqual(28);
      // Le badge reste plus petit que le titre de sa section
      const titre = await badge.evaluate((el) => {
        const h2 = el.parentElement?.querySelector('h2') ?? el.closest('section')?.querySelector('h2');
        return h2 ? parseFloat(getComputedStyle(h2).fontSize) : 99;
      });
      expect(titre).toBeGreaterThan(taille * 1.8);
    }
  });

  for (const width of WIDTHS) {
    test(`${width}px : tailles des titres, aucun texte coupé ni débordement`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await toutReveler(page);
      const tailles = await page.locator('h2.titre-section').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
      expect(tailles.length).toBeGreaterThanOrEqual(6);
      const [min, max] = width < 640 ? [30, 34] : width < 1024 ? [36, 42] : [42, 52];
      for (const t of tailles) {
        expect(t, `titre à ${width}px`).toBeGreaterThanOrEqual(min - 0.5);
        expect(t, `titre à ${width}px`).toBeLessThanOrEqual(max + 0.5);
      }
      expect(await textesHorsEcran(page), 'texte hors écran').toEqual([]);
      expect(await elementsDebordants(page), 'contenu coupé').toEqual([]);
    });
  }

  for (const width of [320, 390]) {
    test(`${width}px avec texte agrandi à 130 % (accessibilité) : aucun texte hors écran`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.addStyleTag({ content: 'html { font-size: 130% !important; }' });
      await toutReveler(page);
      expect(await textesHorsEcran(page)).toEqual([]);
      expect(await elementsDebordants(page)).toEqual([]);
    });
  }
});
