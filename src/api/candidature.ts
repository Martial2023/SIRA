import { ApiError, apiFetch } from './http';
import { ServiceNonConnecteError } from '../lib/auth';
import type { Uuid } from './studio/contrats';

/** Candidature Care4All Studio : `POST /studio/candidatures` (multipart). */
export const JUSTIFICATIFS = { max: 5, tailleMax: 10 * 1024 * 1024, types: ['application/pdf', 'image/jpeg', 'image/png'] } as const;

export interface DemandeCandidature {
  profil: 'ong' | 'expert' | 'structure';
  nom: string;
  email: string;
  motDePasse: string;
  organisation: string;
  fonction: string;
  ville: string;
  numero?: string;
  consentements: { conditions: boolean; confidentialite: boolean; exactitude: boolean; examen: boolean };
}

/** 201 : compte, organisation « soumise » et justificatifs enregistrés ; l'e-mail de confirmation est-il réellement parti ? */
export interface ResultatCandidature {
  organisationId: Uuid;
  statut: 'soumis';
  emailVerificationEnvoye: boolean;
  /** Développement uniquement : l'adresse de ce compte de test sera confirmée automatiquement par le serveur. */
  confirmationTest?: { delaiSecondes: number };
  /** Phase de test : l'organisation sera approuvée automatiquement par le serveur après ce délai. */
  approbationTest?: { delaiSecondes: number };
}

export function deposerCandidature(d: DemandeCandidature, fichiers: File[]) {
  const f = new FormData();
  const { consentements, numero, ...champs } = d;
  for (const [k, v] of Object.entries(champs)) f.append(k, k === 'motDePasse' ? v : v.trim());
  if (numero?.trim()) f.append('numero', numero.trim());
  for (const [k, v] of Object.entries(consentements)) f.append(k, String(v));
  for (const fichier of fichiers) f.append('justificatifs', fichier, fichier.name);
  // Pas de Content-Type manuel : le navigateur ajoute la frontière multipart.
  return apiFetch<ResultatCandidature>('/studio/candidatures', { method: 'POST', body: f });
}

/** Message clair pour chaque échec ; rappelle toujours que rien n'a été enregistré. */
export function messageErreurCandidature(e: unknown): string {
  if (e instanceof ServiceNonConnecteError) return 'Le service de candidature n’est pas connecté : rien n’a été envoyé.';
  if (e instanceof ApiError) {
    const code = (e.details as { code?: string } | undefined)?.code;
    if (e.status === 409 || code === 'EMAIL_DEJA_UTILISE') return 'Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez une autre adresse professionnelle.';
    if (e.status === 413) return 'Un fichier dépasse 10 Mo : retirez-le ou réduisez sa taille, puis réessayez. Rien n’a été enregistré.';
    if (e.status === 429) return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
    if (e.status === 400) return `${e.message} Rien n’a été enregistré.`;
    if (e.status >= 500) return 'Le service rencontre un problème : votre dossier n’a pas été enregistré. Réessayez dans quelques instants.';
    return `La candidature n’a pas abouti : ${e.message}`;
  }
  return 'Connexion impossible : votre dossier n’a pas été envoyé. Vérifiez votre connexion internet puis réessayez.';
}
