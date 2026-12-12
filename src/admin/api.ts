import { API_URL, apiFetch } from '../api/http';

/** Client des routes réservées (modération, rédaction, relecture). Les droits sont vérifiés par NestJS à chaque appel. */

export type StatutVerification = 'brouillon' | 'soumis' | 'en_verification' | 'complement_demande' | 'approuve' | 'refuse' | 'suspendu';
export type DecisionOrganisation = 'approuve' | 'refuse' | 'complement_demande' | 'suspendu';
export type StatutContenu = 'brouillon' | 'soumis' | 'approuve' | 'publie' | 'refuse' | 'archive';

export interface OrganisationModeration {
  id: string;
  nom: string;
  type: string;
  statutVerification: StatutVerification;
  noteModeration: string | null;
  creeLe: string;
  dossierCandidature: Record<string, unknown> | null;
  justificatifs: { id: string; nomFichier: string; typeMime: string; taille: number; creeLe: string }[];
  adhesions: { utilisateur: { prenom: string; nom: string; email: string; emailVerifie: boolean } }[];
}

export interface PageModeration {
  organisationId: string;
  statut: StatutContenu;
  contenu: Record<string, unknown>;
  noteModeration: string | null;
  misAJourLe: string;
  organisation: { id: string; nom: string; slug: string; type: string; statutVerification: StatutVerification };
}

export interface CampagneModeration {
  id: string;
  slug: string;
  titre: string;
  statut: StatutContenu;
  debut: string;
  fin: string | null;
  ville: string;
  lieu: string;
  description: string;
  noteModeration: string | null;
  organisation: { id: string; nom: string; statutVerification: StatutVerification };
}

export interface ContenuRedaction {
  id: string;
  slug: string;
  titre: string;
  type: string;
  theme: string;
  resume: string;
  statut: StatutContenu;
  phaseTest: boolean;
  reluLe: string | null;
  relecteurNom: string | null;
  publieLe: string | null;
  noteModeration: string | null;
  sources: { titre: string; editeur: string; url?: string }[];
}

export interface MessageModeration {
  id: string;
  type: 'question' | 'reponse';
  statut: 'publie' | 'masque' | 'supprime';
  masqueAutomatiquement: boolean;
  noteModeration: string | null;
  creeLe: string;
  pseudonyme: string;
  titre?: string;
  corps: string;
  question?: { id: string; titre: string };
  signalements: { motif: string; detail: string | null; creeLe: string }[];
}

export interface ReferencePublique {
  id: string;
  slug: string;
  nom: string;
  type: string;
  pays: string | null;
  ville: string | null;
  statutEditorial: 'a_verifier' | 'verifie' | 'publie' | 'retire';
  sourceUrl: string | null;
  sourceVerifieeLe: string | null;
}

export const adminApi = {
  organisations: (statut?: StatutVerification) => apiFetch<OrganisationModeration[]>(`/moderation/organisations${statut ? `?statut=${statut}` : ''}`),
  deciderOrganisation: (id: string, statut: DecisionOrganisation, note?: string) =>
    apiFetch(`/moderation/organisations/${id}`, { method: 'PATCH', json: { statut, ...(note ? { note } : {}) } }),
  lienJustificatif: (organisationId: string, justificatifId: string) => `${API_URL ?? ''}/moderation/organisations/${organisationId}/justificatifs/${justificatifId}`,

  pages: (statut = 'soumis') => apiFetch<PageModeration[]>(`/moderation/pages?statut=${statut}`),
  deciderPage: (organisationId: string, statut: 'publie' | 'refuse' | 'archive', note?: string) =>
    apiFetch(`/moderation/pages/${organisationId}`, { method: 'PATCH', json: { statut, ...(note ? { note } : {}) } }),

  campagnes: (statut = 'soumis') => apiFetch<CampagneModeration[]>(`/moderation/campagnes?statut=${statut}`),
  deciderCampagne: (id: string, statut: 'publie' | 'refuse' | 'archive', note?: string) =>
    apiFetch(`/moderation/campagnes/${id}`, { method: 'PATCH', json: { statut, ...(note ? { note } : {}) } }),

  contenus: (statut?: StatutContenu) => apiFetch<ContenuRedaction[]>(`/redaction/contenus${statut ? `?statut=${statut}` : ''}`),
  soumettreContenu: (id: string) => apiFetch(`/redaction/contenus/${id}/soumission`, { method: 'POST' }),
  relireContenu: (id: string, avis: 'valide' | 'corrections', fonction: string, note?: string) =>
    apiFetch(`/redaction/contenus/${id}/relecture`, { method: 'POST', json: { avis, fonction, ...(note ? { note } : {}) } }),
  publierContenu: (id: string, statut: 'publie' | 'archive') => apiFetch(`/redaction/contenus/${id}/publication`, { method: 'PATCH', json: { statut } }),

  communaute: (filtre: 'a_traiter' | 'masques' | 'recents') => apiFetch<{ questions: MessageModeration[]; reponses: MessageModeration[] }>(`/moderation/communaute?filtre=${filtre}`),
  deciderMessage: (type: 'question' | 'reponse', id: string, statut: 'publie' | 'masque', note?: string) =>
    apiFetch(`/moderation/communaute/${type === 'question' ? 'questions' : 'reponses'}/${id}`, { method: 'PATCH', json: { statut, ...(note ? { note } : {}) } }),

  references: () => apiFetch<ReferencePublique[]>('/moderation/references'),
  statutReference: (id: string, statutEditorial: ReferencePublique['statutEditorial']) =>
    apiFetch(`/moderation/references/${id}`, { method: 'PATCH', json: { statutEditorial } }),
};
