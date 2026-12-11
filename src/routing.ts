import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { MODE_APERCU } from './lib/auth';
import { EntreeId, EspaceModuleId, PwaTabId, SpaceId, StudioRoleId } from './types/care4all';

/**
 * Correspondance écrans ⇄ URL (routes cibles du rapport §17.5).
 * Accès : voir `ecranProtege` — les espaces privés exigent une session (aucune n'est accordée
 * tant que le backend n'est pas connecté, sauf en mode aperçu développeur).
 */

const PWA_PATHS: Record<PwaTabId, string> = {
  accueil: '/app',
  apprendre: '/app/sante-conseils',
  sira: '/app/sira',
  activites: '/app/campagnes',
  profil: '/app/profil',
  annuaire: '/app/annuaire',
  protection: '/app/aide',
  explorer: '/app/explorer',
  lives: '/app/lives',
  communaute: '/app/communaute',
  parametres: '/app/parametres',
};

const ENTREE_PATHS: Record<EntreeId, string> = {
  onboarding: '/app/onboarding',
  connexion: '/app/connexion',
  inscription: '/app/inscription',
  oubli: '/app/mot-de-passe-oublie',
  verification: '/app/verifier-email',
};

const STUDIO_PATHS: Partial<Record<StudioRoleId, string>> = {
  presentation: '/studio',
  inscription: '/studio/inscription',
  'inscription-ong': '/studio/inscription/ong',
  'inscription-expert': '/studio/inscription/expert',
  'inscription-structure': '/studio/inscription/structure',
  connexion: '/studio/connexion',
  suivi: '/studio/suivi',
  espace: '/studio/espace',
};

export const ESPACE_MODULES: EspaceModuleId[] = [
  'accueil', 'page', 'campagnes', 'publications', 'lives', 'equipe', 'inscriptions', 'galerie', 'notifications', 'parametres',
];

export function espacePath(module: EspaceModuleId = 'accueil'): string {
  return module === 'accueil' ? '/studio/espace' : `/studio/espace/${module}`;
}

/** Écrans publics : vitrine, présentation Studio, parcours d'inscription/connexion, Aide & Protection. */
const PWA_PUBLIC: PwaTabId[] = ['protection'];
const STUDIO_PUBLIC: StudioRoleId[] = [
  'presentation',
  'inscription',
  'inscription-ong',
  'inscription-expert',
  'inscription-structure',
  'connexion',
];

export function ecranProtege(route: ParsedRoute): boolean {
  if (route.space === 'pwa') return !PWA_PUBLIC.includes(route.pwaTab);
  if (route.space === 'studio') return !STUDIO_PUBLIC.includes(route.studioRole);
  if (route.space === 'moderation') return true;
  return false;
}

export interface ParsedRoute {
  space: SpaceId;
  pwaTab: PwaTabId;
  entree: EntreeId;
  espaceModule: EspaceModuleId;
  /** Santé & Conseils : fiche (`/app/sante-conseils/:slug`) ou lecteur (`…/lecture`) */
  contenu?: { slug: string; lecture: boolean };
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
  const base: ParsedRoute = {
    space: 'vitrine',
    pwaTab: 'accueil',
    entree: 'onboarding',
    studioRole: 'presentation',
    espaceModule: 'accueil',
  };

  if (path === '/') return base;
  // Catalogue du design system : mode aperçu développeur uniquement (jamais dans la version publiée)
  if (path === '/catalogue' && MODE_APERCU) return { ...base, space: 'catalogue' };
  // Prototype de modération (profil fictif « Modérateur ») : mode aperçu uniquement
  if (path === '/apercu/moderation' && MODE_APERCU) return { ...base, space: 'moderation' };

  const fiche = /^\/app\/sante-conseils\/([a-z0-9-]+)(\/lecture)?$/.exec(path);
  if (fiche) return { ...base, space: 'pwa', pwaTab: 'apprendre', contenu: { slug: fiche[1], lecture: Boolean(fiche[2]) } };

  const pwaTab = findKey(PWA_PATHS, path);
  if (pwaTab) return { ...base, space: 'pwa', pwaTab };

  const entree = findKey(ENTREE_PATHS, path);
  if (entree) return { ...base, space: 'entree', entree };

  const espace = /^\/studio\/espace(?:\/([a-z]+))?$/.exec(path);
  if (espace) {
    const module = (espace[1] ?? 'accueil') as EspaceModuleId;
    if (!ESPACE_MODULES.includes(module) || espace[1] === 'accueil') return null;
    return { ...base, space: 'studio', studioRole: 'espace', espaceModule: module };
  }

  const studioRole = findKey(STUDIO_PATHS, path);
  if (studioRole) return { ...base, space: 'studio', studioRole };

  return null;
}

export function pwaPath(tab: PwaTabId): string {
  return PWA_PATHS[tab];
}

export function entreePath(entree: EntreeId, suite?: string): string {
  return suite ? `${ENTREE_PATHS[entree]}?suite=${encodeURIComponent(suite)}` : ENTREE_PATHS[entree];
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
