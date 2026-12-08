import { describe, expect, it } from 'vitest';
import { messageErreurAuth } from './auth';
import { ApiError } from './http';
import { ServiceNonConnecteError } from '../lib/auth';

describe('messageErreurAuth', () => {
  it('service non connecté : message honnête, rien n’est envoyé', () => {
    const m = messageErreurAuth(new ServiceNonConnecteError('test'), 'connexion');
    expect(m.titre).toBe('La connexion n’est pas encore disponible.');
    expect(m.detail).toMatch(/aucune donnée n’a été envoyée/);
  });

  it('identifiants incorrects (401) à la connexion', () => {
    expect(messageErreurAuth(new ApiError(401, 'Unauthorized'), 'connexion').titre).toBe('Adresse e-mail ou mot de passe incorrect.');
  });

  it('adresse non vérifiée (403 EMAIL_NON_VERIFIE)', () => {
    expect(messageErreurAuth(new ApiError(403, 'Forbidden', { code: 'EMAIL_NON_VERIFIE' }), 'connexion').titre).toBe('Adresse e-mail à confirmer.');
  });

  it('compte existant (409) à l’inscription', () => {
    expect(messageErreurAuth(new ApiError(409, 'Conflict'), 'inscription').titre).toBe('Un compte existe déjà avec cette adresse.');
  });

  it('trop de tentatives (429) et erreur serveur (5xx)', () => {
    expect(messageErreurAuth(new ApiError(429, 'Too Many'), 'connexion').titre).toBe('Trop de tentatives.');
    expect(messageErreurAuth(new ApiError(503, 'Unavailable'), 'oubli').titre).toBe('Le service rencontre un problème.');
  });

  it('coupure réseau (TypeError de fetch)', () => {
    expect(messageErreurAuth(new TypeError('Failed to fetch'), 'inscription').titre).toBe('Connexion impossible.');
  });
});
