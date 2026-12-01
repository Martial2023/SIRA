import { useEffect } from 'react';

/**
 * Page neutre ouverte par la sortie rapide.
 * ⚠️ Destination à valider par l'équipe (voir rapport §17.9) : elle doit être
 * banale, rapide à charger et sans lien apparent avec la santé.
 */
export const QUICK_EXIT_URL = 'https://www.google.com/search?q=m%C3%A9t%C3%A9o';

/**
 * Sortie rapide : quitte immédiatement Care4All pour une page neutre.
 *
 * - `location.replace` remplace l'entrée courante de l'historique : le bouton
 *   « Retour » du navigateur ne ramène pas sur l'écran consulté.
 * - Le titre de l'onglet est neutralisé avant le départ.
 * - Le contenu est masqué immédiatement, même si la page suivante tarde à charger.
 *
 * Limite connue : les écrans Care4All consultés *avant* restent dans l'historique
 * du navigateur ; seul l'utilisateur peut l'effacer (conseil affiché dans Aide & Protection).
 */
export function quickExit(): void {
  try {
    document.title = 'Météo';
    document.body.style.visibility = 'hidden';
  } catch {
    // Sans conséquence : la redirection reste prioritaire.
  }
  window.location.replace(QUICK_EXIT_URL);
}

/** Délai maximal entre deux appuis sur Échap pour déclencher la sortie rapide. */
const DOUBLE_ESCAPE_WINDOW_MS = 800;

/** Raccourci clavier : deux appuis sur Échap déclenchent la sortie rapide. */
export function useQuickExitShortcut(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    let lastEscape = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscape <= DOUBLE_ESCAPE_WINDOW_MS) quickExit();
      lastEscape = now;
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
