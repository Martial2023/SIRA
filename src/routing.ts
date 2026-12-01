import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PwaTabId, SpaceId, StudioRoleId } from './types/care4all';

/**
 * Correspondance écrans ⇄ URL (transition vers les routes cibles du rapport §17.5).
 * Les chemins de la PWA et de la vitrine suivent déjà la cible ; les aperçus Studio
 * restent sous /studio/apercu/* en attendant l'espace protégé /studio/espace/* (Lot 4).
 */

const PWA_PATHS: Record<PwaTabId, string> = {
  accueil: '/app',
  apprendre: '/app/sante-conseils',
  sira: '/app/sira',
  activites: '/app/campagnes',
  profil: '/app/profil',
  annuaire: '/app/annuaire',
  protection: '/app/aide',
};

const STUDIO_PATHS: Partial<Record<StudioRoleId, string>> = {
  presentation: '/studio',
  'inscription-expert': '/studio/inscription/expert',
  ong: '/studio/apercu/ong',
  expert: '/studio/apercu/expert',
  structure: '/studio/apercu/structure',
  opportunites: '/studio/apercu/opportunites',
};

export interface ParsedRoute {
  space: SpaceId;
  pwaTab: PwaTabId;
  studioRole: StudioRoleId;
}

const normalize = (pathname: string) => {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
};

const findKey = <K extends string>(map: Partial<Record<K, string>>, path: string): K | undefined =>
  (Object.keys(map) as K[]).find((key) => map[key] === path);

/** Retourne l'écran correspondant à l'URL, ou `null` si l'URL est inconnue. */
export function parseLocation(pathname: string): ParsedRoute | null {
  const path = normalize(pathname);
  const base: ParsedRoute = { space: 'vitrine', pwaTab: 'accueil', studioRole: 'presentation' };

  if (path === '/') return base;

  const pwaTab = findKey(PWA_PATHS, path);
  if (pwaTab) return { ...base, space: 'pwa', pwaTab };

  const studioRole = findKey(STUDIO_PATHS, path);
  if (studioRole) return { ...base, space: 'studio', studioRole };

  return null;
}

export function pwaPath(tab: PwaTabId): string {
  return PWA_PATHS[tab];
}

export function studioPath(role: StudioRoleId): string {
  return STUDIO_PATHS[role] ?? '/studio';
}

export function spacePath(
  space: SpaceId,
  options?: { pwaTab?: PwaTabId; studioRole?: StudioRoleId }
): string {
  if (space === 'pwa') return pwaPath(options?.pwaTab ?? 'accueil');
  if (space === 'studio') return studioPath(options?.studioRole ?? 'presentation');
  return '/';
}

/**
 * Bouton « Retour » sûr : revient à l'écran Care4All précédent s'il existe,
 * sinon va vers `fallback`. Ne fait jamais quitter le site (contrairement à
 * `window.history.back()` lorsque Care4All est la première page ouverte).
 */
export function useBackOr(fallback: string) {
  const navigate = useNavigate();
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(fallback);
  }, [navigate, fallback]);
}
