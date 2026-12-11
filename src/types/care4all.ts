export type SpaceId = 'vitrine' | 'pwa' | 'entree' | 'studio' | 'catalogue' | 'moderation';

/** Modules de l'espace professionnel Studio (/studio/espace/…) */
export type EspaceModuleId =
  | 'accueil'
  | 'page'
  | 'campagnes'
  | 'publications'
  | 'lives'
  | 'equipe'
  | 'inscriptions'
  | 'galerie'
  | 'notifications'
  | 'parametres';

/** Écrans d'entrée de la PWA (publics) */
export type EntreeId = 'onboarding' | 'connexion' | 'inscription' | 'oubli' | 'verification';

export type PwaTabId =
  | 'accueil'
  | 'apprendre'
  | 'sira'
  | 'activites'
  | 'profil'
  | 'annuaire'
  | 'protection'
  | 'explorer'
  | 'lives'
  | 'communaute'
  | 'parametres';

export type StudioEntityType = 'ong' | 'expert' | 'structure';

export type StudioRoleId =
  | 'presentation'
  | 'inscription'
  | 'connexion'
  | 'suivi'
  | 'espace'
  | 'ong'
  | 'expert'
  | 'structure'
  | 'inscription-expert'
  | 'inscription-ong'
  | 'inscription-structure'
  | 'opportunites';

export type VerificationStatus =
  | 'brouillon'
  | 'soumis'
  | 'verification'
  | 'complement_demande'
  | 'approuve'
  | 'refuse'
  | 'suspendu';

export type SiraLanguageId = 'fr' | 'fon' | 'yoruba' | 'goun' | 'adja' | 'bariba';

export interface LearnSlide {
  title: string;
  body: string;
  keyTakeaway: string;
  accent: 'violet' | 'turquoise' | 'rose' | 'orange' | 'yellow';
}

export interface LearnCategory {
  id: string;
  title: string;
  subtitle: string;
  accent: 'violet' | 'turquoise' | 'rose' | 'orange' | 'yellow';
  duration: string;
  source: string;
  audioSummary: string;
  slides: LearnSlide[];
}

export interface ActivityItem {
  id: string;
  type: 'campagne' | 'depistage' | 'collecte_sang' | 'sensibilisation' | 'live';
  typeLabel: string;
  title: string;
  organizer: string;
  organizerVerifiedDemo: boolean;
  city: string;
  venue: string;
  dateISO: string;
  dateLabel: string;
  timeLabel: string;
  spotsRemaining: number;
  accent: 'violet' | 'turquoise' | 'rose' | 'orange' | 'yellow';
  description: string;
  requirements: string;
}

export interface OpportunityItem {
  id: string;
  kind: 'Appel à projets' | 'Manifestation d’intérêt' | 'Formation' | 'Appel d’offres sanitaire';
  title: string;
  issuer: string;
  zone: string;
  deadline: string;
  objectives: string;
  eligibility: string;
  criteria: { label: string; weight: number }[];
  documents: string[];
}

export interface AdminReviewItem {
  id: string;
  applicantType: 'Expert' | 'ONG' | 'Structure sanitaire';
  name: string;
  specialtyOrScope: string;
  city: string;
  submittedAt: string;
  status: VerificationStatus;
  documents: string[];
  notes: string;
}
