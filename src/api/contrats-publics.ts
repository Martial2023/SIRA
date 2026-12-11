/**
 * CONTRATS PUBLICS Care4All — NestJS ⇄ React (et, plus tard, services lus par Sira).
 *
 * Source unique : `api/src/contrats/public.contrats.ts`. Le frontend en garde une COPIE IDENTIQUE
 * (`src/api/contrats-publics.ts`) ; un test Vitest échoue si les deux fichiers divergent.
 * Ce fichier ne contient que des types et des constantes, sans aucune dépendance.
 *
 * Règles : dates ISO 8601 ; identifiants stables = UUID (`id`) + `slug` lisible et unique ;
 * uniquement des données publiques (jamais de justificatif, d'e-mail de membre, de note de modération ni d'inscrit).
 */

export type Uuid = string;
export type DateIso = string;

/** Réponse paginée commune à toutes les listes publiques. */
export interface PageResultats<T> {
  elements: T[];
  total: number;
  /** Numéro de page, à partir de 1 */
  page: number;
  limite: number;
  pages: number;
}

/** Erreur d'API commune : le frontend lit `code`. */
export interface ErreurApi {
  statusCode: number;
  code: string;
  message: string;
}

export const LIMITE_MAX = 50;

export type ThemeId = 'puberte' | 'sante-sexuelle' | 'ist-vih' | 'paludisme' | 'sante-mentale' | 'don-de-sang' | 'prevention' | 'vbg';

/** Libellés courts des thèmes (identiques à `src/theme/themes-sante.ts`). */
export const LIBELLES_THEMES: Record<ThemeId, string> = {
  puberte: 'Puberté',
  'sante-sexuelle': 'Santé sexuelle',
  'ist-vih': 'IST & VIH',
  paludisme: 'Paludisme',
  'sante-mentale': 'Santé mentale',
  'don-de-sang': 'Don de sang',
  prevention: 'Prévention',
  vbg: 'VBG & sextorsion',
};
export const THEMES_IDS = Object.keys(LIBELLES_THEMES) as ThemeId[];

export type TypeOrganisation = 'ong' | 'expert' | 'structure';
export type TypeCampagne = 'campagne' | 'depistage' | 'collecte_sang' | 'sensibilisation';
export type TypeContenu = 'capsule' | 'article' | 'video';
export type StatutInscription = 'confirmee' | 'annulee' | 'presente' | 'absente';

/* ------------------------------------------------------------------ Annuaire */

/** Carte de l'annuaire : `GET /public/annuaire`. */
export interface ActeurResume {
  id: Uuid;
  slug: string;
  nom: string;
  type: TypeOrganisation;
  /** Spécialité (expert) ou premier domaine d'intervention ; chaîne vide si non renseigné */
  specialite: string;
  ville: string;
  pays: string;
  /** Toujours `true` dans l'annuaire : seules les organisations approuvées y figurent */
  verifie: boolean;
  accroche: string;
  domaines: string[];
  logo?: string;
}

export interface ContactsPublicsVue {
  email?: string;
  telephone?: string;
  siteWeb?: string;
  reseaux: { reseau: string; url: string }[];
}

/** Fiche publique : `GET /public/organisations/:slug` (version approuvée par la modération). */
export interface FicheOrganisation extends ActeurResume {
  presentation: { description: string; mission: string; objectifs: string };
  zonesAction: string[];
  adresse?: string;
  services: string[];
  contacts: ContactsPublicsVue;
  publieLe: DateIso;
  /** Campagnes publiées à venir de l'organisation */
  campagnes: CampagneResume[];
}

/* ------------------------------------------------------------------ Campagnes */

export interface OrganisateurVue {
  id: Uuid;
  slug: string;
  nom: string;
  type: TypeOrganisation;
  verifie: boolean;
}

/** Carte de campagne : `GET /public/campagnes`. */
export interface CampagneResume {
  id: Uuid;
  slug: string;
  titre: string;
  type: TypeCampagne;
  themeId: string;
  ville: string;
  lieu: string;
  debut: DateIso;
  fin?: DateIso;
  horaires?: string;
  gratuit: boolean;
  /** Présent seulement si la campagne annonce un nombre de places */
  placesRestantes?: number;
  statut: 'publie';
  organisateur: OrganisateurVue;
}

/** Fiche de campagne : `GET /public/campagnes/:idOuSlug`. */
export interface CampagneDetail extends CampagneResume {
  description: string;
  pays: string;
  adresse?: string;
  conditions?: string;
  tarif?: string;
  places?: number;
  publieLe: DateIso;
}

/** Inscription du compte connecté : `GET /moi/inscriptions`, `POST|DELETE /campagnes/:id/inscription`. */
export interface InscriptionVue {
  campagneId: Uuid;
  statut: StatutInscription;
  inscritLe: DateIso;
  campagne: CampagneResume;
}

/* ------------------------------------------------------------------ Santé & Conseils */

export interface SourceVue {
  titre: string;
  editeur: string;
  annee?: number;
  url?: string;
}

/** Carte de contenu : `GET /public/contenus`. */
export interface ContenuResume {
  id: Uuid;
  slug: string;
  titre: string;
  resume: string;
  type: TypeContenu;
  /** Libellé court du thème */
  theme: string;
  themeId: ThemeId;
  /** Minutes de lecture ou durée de la vidéo */
  duree: number;
  misAJourLe: DateIso;
  publieLe: DateIso;
  /** Éditeur de la première source */
  source: string;
  illustration?: string;
  /** Relecture médicale : toujours présente, car seuls des contenus relus sont publiés */
  relecture: { par: string; fonction: string; le: DateIso };
  /** Capsules : nombre de diapositives */
  nbDiapositives?: number;
}

/** Fiche de contenu : `GET /public/contenus/:slug`. Uniquement des contenus PUBLIÉS, donc relus. */
export interface ContenuDetaille extends ContenuResume {
  sources: SourceVue[];
  diapositives?: { titre: string; texte: string; aRetenir?: string }[];
  sections?: { titre: string; paragraphes: string[] }[];
  motsCles: string[];
}

/* ------------------------------------------------------------------ Recherche unifiée (préparation Sira) */

export type TypeResultat = 'organisation' | 'professionnel' | 'structure' | 'campagne' | 'contenu';

/**
 * Résultat de `GET /public/recherche` : format stable et compact, destiné à la PWA et, au lot S3,
 * à Sira via NestJS (jamais d'accès direct à la base). `lien` est un chemin de la PWA.
 */
export interface ResultatRecherche {
  kind: TypeResultat;
  id: Uuid;
  slug: string;
  titre: string;
  resume: string;
  ville?: string;
  themeId?: string;
  debut?: DateIso;
  fin?: DateIso;
  lien: string;
}

/** Liens stables vers les écrans de la PWA. */
export const LIENS_PWA = {
  organisation: (slug: string) => `/app/annuaire?fiche=${encodeURIComponent(slug)}`,
  campagne: (slug: string) => `/app/campagnes?campagne=${encodeURIComponent(slug)}`,
  contenu: (slug: string) => `/app/sante-conseils/${encodeURIComponent(slug)}`,
};
