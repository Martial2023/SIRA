import { ApiError, apiFetch } from './http';
import { ServiceNonConnecteError } from '../lib/auth';
import { StatutVerification, TypeOrganisation, Uuid } from './studio/contrats';

/**
 * Authentification Care4All ⇄ NestJS — identité commune à la PWA et à Studio,
 * autorisations différentes selon le rôle. Session portée par un cookie HTTP-only posé par le serveur.
 * Aucune donnée de santé n'est demandée à l'inscription.
 */

export interface UtilisateurConnecte {
  id: Uuid;
  prenom: string;
  nom: string;
  email: string;
  emailVerifie: boolean;
  /** Localité préférée choisie par l'utilisateur (jamais déduite d'une géolocalisation automatique) */
  localite?: string;
  avatar?: string;
  roles: ('citoyen' | 'membre_organisation' | 'moderateur' | 'administrateur')[];
  /** Organisations dont l'utilisateur est membre (statut décidé par la modération) */
  organisations: AffiliationOrganisation[];
}

export interface AffiliationOrganisation {
  id: Uuid;
  nom: string;
  type: TypeOrganisation;
  statutVerification: StatutVerification;
  role: 'proprietaire' | 'editeur' | 'contributeur';
  /** Phase de test : date de l'approbation automatique prévue par le serveur (dossier encore « soumis »). */
  approbationAutoLe?: string;
}

export interface DemandeInscription {
  prenom: string;
  nom: string;
  email: string;
  motDePasse: string;
  consentements: { conditions: boolean; confidentialite: boolean };
}

export const ENDPOINTS_AUTH = {
  inscription: '/auth/inscription',
  connexion: '/auth/connexion',
  deconnexion: '/auth/deconnexion',
  oubli: '/auth/mot-de-passe/oubli',
  reinitialisation: '/auth/mot-de-passe/reinitialisation',
  verificationEmail: '/auth/email/verification',
  renvoiVerification: '/auth/email/verification/renvoi',
  moi: '/moi',
} as const;

export const authApi = {
  /** 201 : compte créé, e-mail de vérification envoyé par le serveur ; 409 : adresse déjà utilisée. */
  inscription: (d: DemandeInscription) =>
    apiFetch<{ emailVerificationEnvoye: boolean; confirmationTest?: { delaiSecondes: number } }>(ENDPOINTS_AUTH.inscription, { method: 'POST', json: d }),

  /** 200 : session ouverte (cookie) ; 401 : identifiants incorrects ; 403 code EMAIL_NON_VERIFIE. */
  connexion: (email: string, motDePasse: string) => apiFetch<UtilisateurConnecte>(ENDPOINTS_AUTH.connexion, { method: 'POST', json: { email, motDePasse } }),
  deconnexion: () => apiFetch<void>(ENDPOINTS_AUTH.deconnexion, { method: 'POST' }),
  /**
   * Toujours 202, que l'adresse existe ou non (pas de divulgation des comptes existants).
   * `emailEnvoye` : le serveur a réellement envoyé un e-mail (faux tant qu'aucun service d'envoi n'est branché).
   */
  oubli: (email: string) => apiFetch<{ emailEnvoye?: boolean } | undefined>(ENDPOINTS_AUTH.oubli, { method: 'POST', json: { email } }),
  /** 204 : mot de passe changé, toutes les sessions fermées ; 400 code JETON_INVALIDE. */
  reinitialisation: (jeton: string, motDePasse: string) =>
    apiFetch<void>(ENDPOINTS_AUTH.reinitialisation, { method: 'POST', json: { jeton, motDePasse } }),
  /** 204 : adresse confirmée ; 400 code JETON_INVALIDE (lien invalide, expiré ou déjà utilisé). */
  verifierEmail: (jeton: string) => apiFetch<void>(ENDPOINTS_AUTH.verificationEmail, { method: 'POST', json: { jeton } }),
  /** Toujours 202 ; `emailEnvoye` : un service d'envoi est configuré (aucune divulgation des comptes existants). */
  renvoyerVerification: (email: string) => apiFetch<{ emailEnvoye?: boolean } | undefined>(ENDPOINTS_AUTH.renvoiVerification, { method: 'POST', json: { email } }),
  /** 200 : utilisateur ; 401 code SESSION_EXPIREE : session expirée ; 401 sans code : pas de session. */
  moi: () => apiFetch<UtilisateurConnecte>(ENDPOINTS_AUTH.moi),
};

export type ContexteErreur = 'connexion' | 'inscription' | 'oubli' | 'reinitialisation' | 'verification';

/** Message clair et honnête pour chaque type d'échec. */
export function messageErreurAuth(err: unknown, contexte: ContexteErreur): { titre: string; detail: string } {
  if (err instanceof ServiceNonConnecteError) {
    const titres = { connexion: 'La connexion n’est pas encore disponible.', inscription: 'La création de compte n’est pas encore disponible.', oubli: 'La réinitialisation n’est pas encore disponible.', reinitialisation: 'La réinitialisation n’est pas encore disponible.', verification: 'La confirmation d’adresse n’est pas encore disponible.' };
    return { titre: titres[contexte], detail: 'Le service d’authentification de Care4All n’est pas encore connecté : aucune donnée n’a été envoyée ni enregistrée.' };
  }
  if (err instanceof ApiError) {
    const code = (err.details as { code?: string } | undefined)?.code;
    if (err.status === 401 && contexte === 'connexion') return { titre: 'Adresse e-mail ou mot de passe incorrect.', detail: 'Vérifiez vos informations ou réinitialisez votre mot de passe.' };
    if (err.status === 403 && code === 'EMAIL_NON_VERIFIE') return { titre: 'Adresse e-mail à confirmer.', detail: 'Ouvrez le lien reçu par e-mail pour activer votre compte.' };
    if (err.status === 400 && code === 'JETON_INVALIDE') return { titre: 'Lien expiré ou déjà utilisé.', detail: contexte === 'verification' ? 'Demandez un nouveau lien de confirmation depuis l’écran de connexion.' : 'Demandez un nouveau lien de réinitialisation.' };
    if (err.status === 400) return { titre: 'Certaines informations sont invalides.', detail: err.message };
    if (err.status === 409) return { titre: 'Un compte existe déjà avec cette adresse.', detail: 'Connectez-vous ou réinitialisez votre mot de passe.' };
    if (err.status === 429) return { titre: 'Trop de tentatives.', detail: 'Patientez quelques minutes avant de réessayer.' };
    if (err.status >= 500) return { titre: 'Le service rencontre un problème.', detail: 'Réessayez dans quelques instants.' };
    return { titre: 'La demande n’a pas abouti.', detail: err.message };
  }
  // fetch rejette avec TypeError en cas de coupure réseau
  return { titre: 'Connexion impossible.', detail: 'Vérifiez votre connexion internet puis réessayez.' };
}
