export type SpaceId = 'vitrine' | 'pwa' | 'studio';

export type PwaTabId = 'accueil' | 'apprendre' | 'sira' | 'activites' | 'profil' | 'annuaire' | 'protection';

export type StudioEntityType = 'ong' | 'expert' | 'structure';

export type StudioRoleId =
  | 'presentation'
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

export interface PwaDemoUser {
  id: string;
  name: string;
  contact: string;
}

export interface StudioSessionUser {
  id: string;
  name: string;
  email: string;
  role: 'utilisateur' | StudioEntityType;
  verificationStatus: VerificationStatus;
  organizationOrSpecialty: string;
  submittedAt: string;
  ownDocuments: string[];
  reviewNote: string;
}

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
