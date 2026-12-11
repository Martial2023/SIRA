import { ServiceNonConnecteError } from '../lib/auth';

/**
 * Client HTTP vers l'API NestJS.
 *
 * L'URL de base vient de `VITE_API_URL` (en développement intégré : `/api`, relayé par Vite vers NestJS). Tant qu'elle n'est pas définie,
 * chaque appel échoue avec `ServiceNonConnecteError` : aucune réponse n'est inventée.
 * L'authentification utilisera des cookies HTTP-only posés par NestJS (`credentials: 'include'`).
 */
export const API_URL: string | undefined = import.meta.env.VITE_API_URL || undefined;

export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly details?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Émis quand une requête est refusée en 401 : le fournisseur de session relit alors `GET /moi`. */
export const EVENEMENT_SESSION_PERDUE = 'c4a:session-perdue';

export async function apiFetch<T>(chemin: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  if (!API_URL) {
    // Délai court pour que les états de chargement restent perceptibles et cohérents avec un vrai appel.
    await new Promise((r) => setTimeout(r, 500));
    throw new ServiceNonConnecteError('Care4All (API NestJS)');
  }
  const { json, headers, ...rest } = init;
  const res = await fetch(`${API_URL}${chemin}`, {
    credentials: 'include',
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (!res.ok) {
    const details = await res.json().catch(() => undefined);
    // Session expirée ou révoquée pendant l'utilisation (hors /moi et /auth, gérés par leurs appelants)
    if (res.status === 401 && !chemin.startsWith('/moi') && !chemin.startsWith('/auth/')) {
      window.dispatchEvent(new Event(EVENEMENT_SESSION_PERDUE));
    }
    throw new ApiError(res.status, (details as { message?: string } | undefined)?.message ?? res.statusText, details);
  }
  // Succès sans corps (204, ou 202 vide renvoyé par NestJS) : ce n'est pas une erreur.
  const texte = res.status === 204 ? '' : await res.text();
  return (texte ? JSON.parse(texte) : undefined) as T;
}
