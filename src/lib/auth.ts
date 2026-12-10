/**
 * Authentification Care4All — interfaces prêtes, AUCUN backend connecté.
 *
 * Règles :
 * - Aucune connexion n'est simulée (session : `lib/session.tsx`, API : `api/auth.ts`).
 * - Chaque appel au service échoue avec `ServiceNonConnecteError` : aucune donnée n'est envoyée ni conservée.
 * - Pour brancher le backend, remplacer le corps des fonctions `appel*` par les requêtes réelles
 *   (les écrans gèrent déjà chargement, erreurs et redirection vers la page demandée).
 *
 * Mode « aperçu développeur » (`vite --mode apercu`, `npm run build:apercu`) : les écrans protégés
 * sont visibles sans compte pour développer et tester l'interface. Une bannière l'indique en permanence.
 * Ce mode n'est jamais celui de la version publiée (`npm run build`).
 */

/** Hôte local ou réseau privé (tests sur téléphone) : seul cas où un build d'aperçu s'active. */
function hoteLocal(): boolean {
  if (typeof window === 'undefined') return true; // tests unitaires (jsdom)
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
}

/**
 * Vrai uniquement dans un build `--mode apercu` ET sur une machine locale.
 * Dans `npm run build`, la première condition vaut `false` à la compilation : tout le code d'aperçu est retiré.
 * Aucun paramètre d'URL, cookie ou stockage local ne peut l'activer.
 */
export const MODE_APERCU = import.meta.env.MODE === 'apercu' && hoteLocal();

// Session : voir `lib/session.tsx` (vérification réelle auprès de NestJS, aucune session simulée).

export class ServiceNonConnecteError extends Error {
  constructor(service: string) {
    super(`Le service ${service} n'est pas encore connecté.`);
    this.name = 'ServiceNonConnecteError';
  }
}

/** Simule uniquement le délai d'un appel réseau, puis échoue : rien n'est transmis. */
async function serviceIndisponible(service: string): Promise<never> {
  await new Promise((r) => setTimeout(r, 600));
  throw new ServiceNonConnecteError(service);
}

// Connexion et inscription PWA : voir `api/auth.ts` (appels NestJS réels).

export const appelCandidatureStudio = (_dossier: Record<string, unknown>) =>
  serviceIndisponible("de candidature Studio");

/**
 * Page de retour après connexion : uniquement un chemin interne de l'espace concerné
 * (évite toute redirection ouverte vers un autre site).
 */
export function suiteSure(valeur: string | null, prefixe: '/app' | '/studio', defaut: string): string {
  if (!valeur || !valeur.startsWith(prefixe) || valeur.startsWith('//')) return defaut;
  return valeur;
}

const CLE_ONBOARDING = 'c4a.onboarding.vu';

export function onboardingDejaVu(): boolean {
  try {
    return localStorage.getItem(CLE_ONBOARDING) === '1';
  } catch {
    return false;
  }
}

export function marquerOnboardingVu() {
  try {
    localStorage.setItem(CLE_ONBOARDING, '1');
  } catch {
    // Stockage indisponible (navigation privée) : l'onboarding sera simplement reproposé.
  }
}
