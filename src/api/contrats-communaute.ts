/**
 * Contrats de la Communauté (questions / réponses par thème). Copie de l'API (seul l'import diffère) :
 * `api/src/contrats/communaute.contrats.ts`.
 *
 * Règles :
 * - chaque membre publie sous PSEUDONYME : ni prénom, ni nom, ni adresse e-mail ne sortent de l'API ;
 * - publication directe ; un message signalé par 3 personnes différentes est masqué automatiquement en attendant
 *   la décision d'un modérateur ;
 * - les réponses de professionnels vérifiés (organisation Studio approuvée) portent un badge ;
 * - les coordonnées (téléphone, e-mail, lien) sont refusées dans les messages, pour protéger les membres.
 */
import type { ThemeId } from './contrats-publics';

type Uuid = string;
type DateIso = string;

/** Seuil de signalements distincts au-delà duquel un message est masqué automatiquement. */
export const SEUIL_MASQUAGE_AUTOMATIQUE = 3;

export const MOTIFS_SIGNALEMENT = ['information_dangereuse', 'harcelement', 'contenu_sexuel', 'donnees_personnelles', 'publicite', 'autre'] as const;
export type MotifSignalement = (typeof MOTIFS_SIGNALEMENT)[number];

export const LIBELLES_MOTIFS: Record<MotifSignalement, string> = {
  information_dangereuse: 'Information de santé fausse ou dangereuse',
  harcelement: 'Harcèlement, insulte ou menace',
  contenu_sexuel: 'Contenu sexuel inapproprié',
  donnees_personnelles: 'Révèle des informations personnelles',
  publicite: 'Publicité ou arnaque',
  autre: 'Autre raison',
};

/** Badge d'un professionnel vérifié (adhésion à une organisation Studio approuvée). */
export interface BadgeProfessionnel {
  type: 'ong' | 'expert' | 'structure';
  organisation: string;
}

export interface AuteurVue {
  pseudonyme: string;
  badge?: BadgeProfessionnel;
}

/** Carte de question : `GET /public/communaute/questions`. */
export interface QuestionResume {
  id: Uuid;
  themeId: ThemeId;
  titre: string;
  extrait: string;
  auteur: AuteurVue;
  nbReponses: number;
  /** `true` si au moins une réponse vient d'un professionnel vérifié */
  reponduParProfessionnel: boolean;
  creeLe: DateIso;
  /** Présent (et `true`) uniquement pour l'auteur connecté */
  estAuteur?: true;
}

export interface ReponseVue {
  id: Uuid;
  corps: string;
  auteur: AuteurVue;
  creeLe: DateIso;
  estAuteur?: true;
}

/** Fiche de question : `GET /public/communaute/questions/:id` (réponses publiées, professionnels en premier). */
export interface QuestionDetail extends Omit<QuestionResume, 'extrait'> {
  corps: string;
  reponses: ReponseVue[];
}

/** `GET|PUT /moi/pseudonyme` */
export interface PseudonymeVue {
  pseudonyme: string | null;
}
