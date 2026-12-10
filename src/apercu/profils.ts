/**
 * MODE APERÇU — profils de démonstration (développement local uniquement).
 *
 * Ce module n'est utilisé que derrière `MODE_APERCU` (voir `lib/auth.ts`), une constante calculée à la compilation :
 * dans `npm run build`, elle vaut `false` et ce code est retiré du paquet publié (vérifié par un test).
 *
 * Règles :
 * - profils 100 % fictifs, sans jeton, sans cookie, sans appel serveur ;
 * - le choix du profil n'active rien par lui-même : il ne fait qu'ajuster l'affichage d'un aperçu déjà actif ;
 * - aucune donnée réelle n'est lue ni modifiée.
 */
import type { ParsedRoute } from '../routing';
import type { SessionStudio, StatutVerification } from '../api/studio/contrats';

export type ProfilApercuId = 'libre' | 'visiteur' | 'citoyen' | 'ong-attente' | 'ong-approuvee' | 'expert' | 'structure' | 'moderateur';

export interface ProfilApercu {
  id: ProfilApercuId;
  libelle: string;
  description: string;
  /** Prénom affiché dans la PWA (toujours suivi de « fictif ») */
  prenom: string | null;
  /** Organisation fictive (profils Studio) */
  organisation?: { nom: string; type: SessionStudio['organisation']['type']; statut: StatutVerification; membre: string };
}

export const PROFILS_APERCU: ProfilApercu[] = [
  { id: 'libre', libelle: 'Développeur — tous les écrans', description: 'Tous les écrans protégés visibles, sans profil ni organisation.', prenom: null },
  { id: 'visiteur', libelle: 'Visiteur non connecté', description: 'Protections actives : les écrans privés redirigent vers la connexion.', prenom: null },
  { id: 'citoyen', libelle: 'Citoyen', description: 'PWA complète. Studio refusé (aucune organisation).', prenom: 'Aïcha' },
  {
    id: 'ong-attente',
    libelle: 'ONG en attente de vérification',
    description: 'Suivi de candidature visible. Espace Studio refusé tant que le dossier n’est pas approuvé.',
    prenom: 'Koffi',
    organisation: { nom: 'Association Horizon Santé (fictive)', type: 'ong', statut: 'en_verification', membre: 'Koffi (fictif)' },
  },
  {
    id: 'ong-approuvee',
    libelle: 'Gestionnaire d’ONG approuvée',
    description: 'Espace Studio de l’ONG, éditeur et prévisualisation.',
    prenom: 'Mariam',
    organisation: { nom: 'ONG Lumière Communautaire (fictive)', type: 'ong', statut: 'approuve', membre: 'Mariam (fictive)' },
  },
  {
    id: 'expert',
    libelle: 'Expert de santé approuvé',
    description: 'Espace Studio d’un expert vérifié.',
    prenom: 'Dr Sénan',
    organisation: { nom: 'Dr Sénan — santé publique (fictif)', type: 'expert', statut: 'approuve', membre: 'Dr Sénan (fictif)' },
  },
  {
    id: 'structure',
    libelle: 'Structure sanitaire approuvée',
    description: 'Espace Studio d’un centre de santé vérifié.',
    prenom: 'Rachidatou',
    organisation: { nom: 'Centre de santé Les Palmiers (fictif)', type: 'structure', statut: 'approuve', membre: 'Rachidatou (fictive)' },
  },
  { id: 'moderateur', libelle: 'Modérateur (prototype)', description: 'Accès au prototype de modération isolé (/apercu/moderation). Aucun droit réel.', prenom: 'Modérateur' },
];

const CLE = 'c4a.apercu.profil';

export function lireProfilApercu(): ProfilApercuId {
  try {
    const v = sessionStorage.getItem(CLE) as ProfilApercuId | null;
    return v && PROFILS_APERCU.some((p) => p.id === v) ? v : 'libre';
  } catch {
    return 'libre';
  }
}

/** Change de profil puis recharge : la session d'aperçu est recalculée au démarrage. */
export function choisirProfilApercu(id: ProfilApercuId) {
  try {
    sessionStorage.setItem(CLE, id);
  } catch {
    // Stockage indisponible : le profil par défaut reste actif.
  }
  window.location.reload();
}

export const profilApercu = (id: ProfilApercuId) => PROFILS_APERCU.find((p) => p.id === id)!;

/**
 * Règles d'accès SIMULÉES de l'aperçu (reflet des autorisations attendues du serveur, sans les remplacer) :
 * retourne une adresse de redirection, ou `null` si l'écran est accessible pour ce profil.
 */
export function redirectionApercu(id: ProfilApercuId, route: ParsedRoute): string | null {
  if (id === 'libre') return null;
  const org = profilApercu(id).organisation;
  if (route.space === 'moderation') return id === 'moderateur' ? null : '/';
  if (route.space === 'studio' && route.studioRole === 'espace') {
    if (!org) return '/studio/connexion';
    return org.statut === 'approuve' ? null : '/studio/suivi';
  }
  if (route.space === 'studio' && route.studioRole === 'suivi') return org ? null : '/studio/connexion';
  return null;
}

/** Session Studio fictive du profil (espace professionnel en mode aperçu). */
export function sessionStudioApercu(id: ProfilApercuId): SessionStudio | null {
  const org = profilApercu(id).organisation;
  if (!org) return null;
  return {
    membre: { id: `apercu-membre-${id}`, nom: org.membre, role: 'proprietaire' },
    organisation: { id: `apercu-org-${id}`, nom: org.nom, type: org.type, statutVerification: org.statut },
    notificationsNonLues: 0,
  };
}

/** Étapes du suivi de candidature pour le profil (libellés explicitement fictifs). */
export function etapesSuiviApercu(id: ProfilApercuId): Record<string, string> | null {
  const org = profilApercu(id).organisation;
  if (!org) return null;
  if (org.statut === 'approuve')
    return { Soumission: 'Terminée (fictif)', 'Vérification humaine': 'Terminée (fictif)', Approbation: 'Approuvée (fictif)', 'Tableau de bord': 'Accessible (fictif)' };
  return { Soumission: 'Terminée (fictif)', 'Vérification humaine': 'En cours (fictif)', Approbation: 'En attente', 'Tableau de bord': 'Verrouillé' };
}
