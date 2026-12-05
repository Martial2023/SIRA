/**
 * Contrats de données Care4All Studio ⇄ API NestJS (PostgreSQL).
 *
 * Ces types décrivent les DTO attendus ; ils devront être partagés avec le backend
 * (ex. paquet `@care4all/contrats` ou génération depuis l'OpenAPI de NestJS).
 * Dates : chaînes ISO 8601. Identifiants : UUID. Aucune donnée n'est fournie côté frontend.
 *
 * Cycle de publication (rapport §9) :
 *   Studio crée un BROUILLON → l'organisation SOUMET → un administrateur habilité APPROUVE ou REFUSE
 *   → seul le contenu PUBLIÉ apparaît dans la PWA (Campagnes & Soins, page publique, recherche).
 */

export type Uuid = string;
export type DateIso = string;

/** Couleurs d'accent autorisées pour une page publique (palette Care4All). */
export type CouleurAccent = 'violet' | 'turquoise' | 'rose' | 'orange' | 'jaune';

export const COULEURS_ACCENT: Record<CouleurAccent, string> = {
  violet: '#673AB7',
  turquoise: '#16B5B5',
  rose: '#E94E91',
  orange: '#F39924',
  jaune: '#F5C84B',
};

export type TypeOrganisation = 'ong' | 'expert' | 'structure';

/** Statut de vérification d'une organisation — décidé uniquement par un administrateur. */
export type StatutVerification = 'brouillon' | 'soumis' | 'en_verification' | 'complement_demande' | 'approuve' | 'refuse' | 'suspendu';

/** Statut éditorial d'un contenu (page, campagne, publication, live). */
export type StatutContenu = 'brouillon' | 'soumis' | 'approuve' | 'publie' | 'refuse' | 'archive';

export interface Media {
  id: Uuid;
  url: string;
  type: 'image' | 'video';
  /** Texte alternatif obligatoire pour les images publiées */
  alt: string;
  legende?: string;
}

export interface ContactsPublics {
  email?: string;
  telephone?: string;
  siteWeb?: string;
  reseaux?: { reseau: 'facebook' | 'instagram' | 'linkedin' | 'x' | 'youtube' | 'tiktok' | 'whatsapp'; url: string }[];
}

export interface LocalisationPublique {
  pays: string;
  ville: string;
  zonesAction: string[];
  /** Adresse professionnelle publique (jamais l'adresse privée d'une personne) */
  adresse?: string;
}

/** Contenu éditable de la page publique (brouillon côté Studio). */
export interface PageOrganisationContenu {
  identite: {
    nomPublic: string;
    accroche: string;
    couleurAccent: CouleurAccent;
    logo?: Media;
    banniere?: Media;
  };
  presentation: {
    description: string;
    mission: string;
    histoire: string;
    objectifs: string;
    domaines: string[];
  };
  localisation: LocalisationPublique;
  contacts: ContactsPublics;
  galerie: Media[];
}

/** GET /studio/organisations/:id/page — brouillon de travail */
export interface PageOrganisationBrouillon {
  organisationId: Uuid;
  statut: StatutContenu;
  contenu: PageOrganisationContenu;
  /** Calculée par le serveur ; absente tant qu'elle n'est pas calculée (jamais estimée côté client). */
  completude?: number;
  misAJourLe: DateIso;
  /** Motif transmis par la modération en cas de refus ou de complément demandé */
  noteModeration?: string;
}

export interface CampagneResume {
  id: Uuid;
  titre: string;
  type: 'campagne' | 'depistage' | 'collecte_sang' | 'sensibilisation';
  ville: string;
  debut: DateIso;
  fin?: DateIso;
  statut: StatutContenu;
  placesRestantes?: number;
  couverture?: Media;
}

export interface PublicationResume {
  id: Uuid;
  titre: string;
  extrait: string;
  publieeLe: DateIso;
  couverture?: Media;
}

export interface LiveResume {
  id: Uuid;
  titre: string;
  type: 'live' | 'video';
  dateDiffusion?: DateIso;
  miniature?: Media;
}

/**
 * GET /public/organisations/:slug — page publique telle que la PWA l'affiche.
 * Ne contient QUE des contenus approuvés/publiés ; aucun justificatif ni donnée privée.
 */
export interface OrganisationPublique {
  id: Uuid;
  slug: string;
  type: TypeOrganisation;
  contenu: PageOrganisationContenu;
  /** `true` uniquement si l'administration a approuvé l'organisation */
  verifiee: boolean;
  campagnes: CampagneResume[];
  publications: PublicationResume[];
  lives: LiveResume[];
  abonnes?: number;
}

/** GET /studio/moi — membre connecté et organisation active */
export interface SessionStudio {
  membre: { id: Uuid; nom: string; role: 'proprietaire' | 'editeur' | 'contributeur'; avatar?: Media };
  organisation: {
    id: Uuid;
    nom: string;
    type: TypeOrganisation;
    statutVerification: StatutVerification;
    logo?: Media;
  };
  notificationsNonLues: number;
}

/** Points d'entrée NestJS prévus (préfixe `VITE_API_URL`). */
export const ENDPOINTS_STUDIO = {
  session: '/studio/moi',
  page: (orgId: Uuid) => `/studio/organisations/${orgId}/page`,
  soumettrePage: (orgId: Uuid) => `/studio/organisations/${orgId}/page/soumission`,
  medias: (orgId: Uuid) => `/studio/organisations/${orgId}/medias`,
  campagnes: (orgId: Uuid) => `/studio/organisations/${orgId}/campagnes`,
  pagePublique: (slug: string) => `/public/organisations/${slug}`,
} as const;

/** Page vide utilisée pour démarrer un brouillon (aucune donnée inventée). */
export const contenuVide = (): PageOrganisationContenu => ({
  identite: { nomPublic: '', accroche: '', couleurAccent: 'violet' },
  presentation: { description: '', mission: '', histoire: '', objectifs: '', domaines: [] },
  localisation: { pays: 'Bénin', ville: '', zonesAction: [] },
  contacts: { reseaux: [] },
  galerie: [],
});
