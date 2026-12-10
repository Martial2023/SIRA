import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/http';
import { sessionDepuisErreur } from './session';
import { decisionStudio } from '../components/RouteProtegee';
import { parseLocation } from '../routing';
import type { UtilisateurConnecte } from '../api/auth';

const route = (c: string) => parseLocation(c)!;
const connecte = (organisations: UtilisateurConnecte['organisations']) => ({
  statut: 'connecte' as const,
  utilisateur: { id: 'u', prenom: 'A', nom: 'B', email: 'a@b.test', emailVerifie: true, roles: ['citoyen' as const], organisations },
});
const org = (statutVerification: 'approuve' | 'en_verification') => ({ id: 'o', nom: 'ONG', type: 'ong' as const, statutVerification, role: 'proprietaire' as const });

describe('Session — erreurs de vérification', () => {
  it('401 : anonyme, ou expirée selon le code du serveur', () => {
    expect(sessionDepuisErreur(new ApiError(401, 'x', { code: 'NON_AUTHENTIFIE' }))).toEqual({ statut: 'anonyme' });
    expect(sessionDepuisErreur(new ApiError(401, 'x', { code: 'SESSION_EXPIREE' }))).toEqual({ statut: 'expiree' });
  });
  it('erreur serveur ou réseau : indisponible, jamais une déconnexion', () => {
    expect(sessionDepuisErreur(new ApiError(503, 'x'))).toEqual({ statut: 'indisponible', raison: 'serveur' });
    expect(sessionDepuisErreur(new TypeError('Failed to fetch'))).toEqual({ statut: 'indisponible', raison: 'reseau' });
  });
});

describe('Studio — orientation selon les organisations renvoyées par le serveur', () => {
  it('citoyen sans organisation : espace et suivi refusés', () => {
    expect(decisionStudio(route('/studio/espace'), connecte([]))).toBe('refus');
    expect(decisionStudio(route('/studio/suivi'), connecte([]))).toBe('refus');
  });
  it('organisation en attente : redirigée vers le suivi', () => {
    expect(decisionStudio(route('/studio/espace/page'), connecte([org('en_verification')]))).toBe('suivi');
    expect(decisionStudio(route('/studio/suivi'), connecte([org('en_verification')]))).toBe('ok');
  });
  it('organisation approuvée : espace ouvert', () => {
    expect(decisionStudio(route('/studio/espace'), connecte([org('approuve')]))).toBe('ok');
  });
});
