import { expect, test } from '@playwright/test';
import { elementsDebordants } from './outils';

/** Hero de la vitrine : reproduction de la maquette validée (textes réels, visuel en calques, quatre cartes). */

test.describe('Hero — contenu de la maquette', () => {
  test('badge, titre, mise en valeur, paragraphe et trois actions', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('#top');
    await expect(hero.getByText('Santé communautaire pour tous')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\s*Comprendre sa santé, agir à temps et trouver de l’aide sans barrière\.\s*$/);
    // « agir à temps » : texte violet sur teinte violette
    const accent = page.locator('h1 span', { hasText: 'agir à temps' });
    expect(await accent.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(103, 58, 183)');
    await expect(hero.getByText(/Care4All rassemble au Bénin des conseils fiables/)).toBeVisible();
    await expect(hero.getByRole('button', { name: 'Ouvrir Care4All', exact: true })).toBeVisible();
    const sira = hero.getByRole('link', { name: 'Découvrir Sira' });
    await expect(sira.locator('img')).toHaveCount(1); // portrait officiel de Sira
    await expect(hero.getByRole('button', { name: 'Découvrir Care4All Studio' })).toBeVisible();
  });

  test('actions : PWA (entrée), Sira, Studio, inscription Studio', async ({ page }) => {
    await page.goto('/');
    await page.locator('#top').getByRole('button', { name: 'Ouvrir Care4All', exact: true }).click();
    await expect(page).toHaveURL(/\/app\/(onboarding|connexion)/);
    await page.goto('/');
    await page.locator('#top').getByRole('link', { name: 'Découvrir Sira' }).click();
    await expect(page).toHaveURL(/\/#sira$/);
    await page.goto('/');
    await page.locator('#top').getByRole('button', { name: 'Découvrir Care4All Studio' }).click();
    await expect(page).toHaveURL('/studio');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.locator('header').getByRole('button', { name: 'Rejoindre Studio' }).click();
    await expect(page).toHaveURL('/studio/inscription');
  });

  test('ergonomie : toutes les actions du Hero affichent la main au survol et offrent une cible d’au moins 44 px', async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').waitFor();
    // Simule l'offre d'installation du navigateur pour afficher « Installer l'application »
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };
      e.prompt = async () => {};
      e.userChoice = Promise.resolve({ outcome: 'dismissed' });
      window.dispatchEvent(e);
    });
    const hero = page.locator('#top');
    await expect(hero.getByRole('button', { name: /Installer l’application/ })).toBeVisible();
    for (const action of await hero.locator('button, a').all()) {
      const { curseur, hauteur } = await action.evaluate((el) => ({ curseur: getComputedStyle(el).cursor, hauteur: el.getBoundingClientRect().height }));
      expect(curseur, await action.innerText()).toBe('pointer');
      expect(hauteur, await action.innerText()).toBeGreaterThanOrEqual(44);
    }
  });

  test('« Installer l’application » toujours proposé : sans invitation du navigateur, il affiche les étapes à suivre', async ({ page }) => {
    await page.goto('/');
    const bouton = page.locator('#top').getByRole('button', { name: /Installer l’application/ });
    await expect(bouton).toBeVisible();
    await bouton.click();
    const aide = page.getByRole('dialog', { name: 'Installer Care4All' });
    await expect(aide).toBeVisible();
    await expect(aide.getByText(/Sur ordinateur|Sur Android|Sur iPhone/).first()).toBeVisible();
    await aide.getByRole('button', { name: 'J’ai compris' }).click();
    await expect(aide).toBeHidden();
  });

  test('avec l’invitation du navigateur, le bouton lance l’installation directe', async ({ page }) => {
    await page.goto('/');
    await page.locator('h1').waitFor();
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };
      e.prompt = async () => {
        (window as unknown as { invitationOuverte: boolean }).invitationOuverte = true;
      };
      e.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(e);
    });
    await page.locator('#top').getByRole('button', { name: /Installer l’application/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { invitationOuverte?: boolean }).invitationOuverte)).toBe(true);
    await expect(page.getByRole('dialog', { name: 'Installer Care4All' })).toHaveCount(0);
  });

  test('quatre cartes : textes, liens vers les sections, « Échanger » sans lien', async ({ page }) => {
    await page.goto('/');
    const cartes = page.getByRole('list', { name: 'Ce que propose Care4All' });
    await expect(cartes.getByRole('listitem')).toHaveCount(4);
    for (const [titre, href] of [['Apprendre', '#apprendre'], ['Participer', '#campagnes'], ['Trouver de l’aide', '#studio']]) {
      await expect(cartes.getByRole('link', { name: new RegExp(titre) })).toHaveAttribute('href', href);
    }
    await expect(cartes.getByText('Échanger')).toBeVisible();
    await expect(cartes.getByRole('link', { name: /Échanger/ })).toHaveCount(0);
  });

  test('visuel : photographie décrite, six calques décoratifs chargés, aucun moustique', async ({ page }) => {
    await page.goto('/');
    const photo = page.getByRole('img', { name: /Jeune femme souriante qui consulte son téléphone/ });
    await expect(photo).toBeVisible();
    const calques = page.locator('#top img[src*="/assets/vitrine/hero/bulle-"]');
    await expect(calques).toHaveCount(6);
    await expect.poll(() => calques.evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
    // Fin des entrées : tout est visible
    await expect.poll(() => calques.evaluateAll((imgs) => imgs.map((i) => getComputedStyle(i).opacity)), { timeout: 8000 }).toEqual(Array(6).fill('1'));
    const sources = await page.locator('#top img').evaluateAll((imgs) => imgs.map((i) => `${(i as HTMLImageElement).src} ${(i as HTMLImageElement).alt}`).join(' '));
    expect(sources).not.toMatch(/moustique|mosquito/i);
  });
});

test.describe('Hero — animations', () => {
  test('entrée : la photographie se révèle, puis les bulles apparaissent', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __hero: { photo: number[]; bulle: number[] } };
      w.__hero = { photo: [], bulle: [] };
      const boucle = () => {
        const photo = document.querySelector('#top img[src*="photo"]');
        const bulle = document.querySelector('#top img[src*="bulle-communaute"]');
        if (photo) w.__hero.photo.push(+getComputedStyle(photo).opacity);
        if (bulle) w.__hero.bulle.push(+getComputedStyle(bulle).opacity);
        requestAnimationFrame(boucle);
      };
      requestAnimationFrame(boucle);
    });
    await page.goto('/');
    await page.locator('h1').waitFor();
    await page.waitForTimeout(2200);
    const { photo, bulle } = await page.evaluate(() => (window as unknown as { __hero: { photo: number[]; bulle: number[] } }).__hero);
    expect(Math.min(...photo)).toBeLessThan(0.5);
    expect(photo.at(-1)).toBe(1);
    expect(Math.min(...bulle)).toBeLessThan(0.2);
    expect(bulle.at(-1)).toBe(1);
  });

  test.describe('prefers-reduced-motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('visuel complet immédiatement, sans flottement', async ({ page }) => {
      await page.goto('/');
      await page.locator('h1').waitFor();
      await page.waitForTimeout(150);
      const opacites = await page.locator('#top img[src*="bulle-"]').evaluateAll((imgs) => imgs.map((i) => getComputedStyle(i).opacity));
      expect(opacites).toEqual(Array(6).fill('1'));
    });
  });

  test('cartes : soulèvement au survol', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pas de survol sur écran tactile');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const carte = page.getByRole('list', { name: 'Ce que propose Care4All' }).getByRole('link', { name: /Participer/ });
    await carte.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    const ty = () => carte.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
    expect(await ty()).toBe(0);
    await carte.hover();
    await expect.poll(ty).toBeLessThan(-2);
  });
});

test.describe('Navigation de la vitrine', () => {
  test('état actif de la section visible', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Sections de la page' });
    await expect(nav.locator('[aria-current="true"]')).toHaveCount(0);
    await page.locator('#campagnes').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('#campagnes')!.scrollIntoView({ block: 'start' }));
    await expect(nav.getByRole('link', { name: 'Campagnes' })).toHaveAttribute('aria-current', 'true');
  });
});

test.describe('Hero — responsive', () => {
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    test(`${width}px : aucun débordement, photographie entière, titre lisible`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.locator('h1').waitFor();
      await page.waitForTimeout(1400);
      expect(await elementsDebordants(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const visuel = await page.getByRole('img', { name: /Jeune femme souriante/ }).boundingBox();
      expect(visuel!.x).toBeGreaterThanOrEqual(0);
      expect(visuel!.x + visuel!.width).toBeLessThanOrEqual(width);
      const taille = await page.locator('h1').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(taille).toBeGreaterThanOrEqual(28);
      expect(taille).toBeLessThanOrEqual(48);
    });
  }
});
