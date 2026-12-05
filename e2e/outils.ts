import type { Page } from '@playwright/test';

/**
 * Éléments qui dépassent du bord droit de la fenêtre.
 * `html, body { overflow-x: clip }` masque ces débordements : `scrollWidth` ne les voit pas,
 * mais le contenu est bel et bien coupé à l'écran.
 * Ignorés : éléments décoratifs (`aria-hidden`) et contenus de zones défilantes ou rognées volontairement.
 */
export function elementsDebordants(page: Page) {
  return page.evaluate(() => {
    const largeur = document.documentElement.clientWidth;
    const fautifs: string[] = [];
    const rogneParUnParent = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
      }
      return false;
    };
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      if (el.closest('[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > largeur + 1 && !rogneParUnParent(el)) {
        fautifs.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')} (${Math.round(r.right)} px)`);
      }
    }
    return fautifs.slice(0, 5);
  });
}
