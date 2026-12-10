import { describe, expect, it } from 'vitest';
import { parseLocation } from '../routing';
import { etapesSuiviApercu, PROFILS_APERCU, redirectionApercu, sessionStudioApercu } from './profils';

const route = (chemin: string) => {
  const r = parseLocation(chemin);
  if (!r) throw new Error(chemin);
  return r;
};

describe('Mode aperçu — règles d’accès simulées', () => {
  it('le profil « libre » garde le comportement historique (tout visible)', () => {
    expect(redirectionApercu('libre', route('/studio/espace'))).toBeNull();
    expect(redirectionApercu('libre', route('/studio/suivi'))).toBeNull();
  });

  it('citoyen et modérateur : pas d’espace Studio', () => {
    expect(redirectionApercu('citoyen', route('/studio/espace'))).toBe('/studio/connexion');
    expect(redirectionApercu('moderateur', route('/studio/espace/page'))).toBe('/studio/connexion');
    expect(redirectionApercu('citoyen', route('/app/profil'))).toBeNull();
  });

  it('ONG en attente : suivi seulement', () => {
    expect(redirectionApercu('ong-attente', route('/studio/espace'))).toBe('/studio/suivi');
    expect(redirectionApercu('ong-attente', route('/studio/suivi'))).toBeNull();
    expect(etapesSuiviApercu('ong-attente')?.['Vérification humaine']).toBe('En cours (fictif)');
  });

  it('profils approuvés : espace accessible, organisations fictives et explicitement signalées', () => {
    for (const id of ['ong-approuvee', 'expert', 'structure'] as const) {
      expect(redirectionApercu(id, route('/studio/espace'))).toBeNull();
      expect(sessionStudioApercu(id)?.organisation.nom).toMatch(/\(fictif|\(fictive/);
    }
  });

  it('tous les profils sont fictifs : aucun jeton, aucune adresse e-mail', () => {
    const texte = JSON.stringify(PROFILS_APERCU);
    expect(texte).not.toMatch(/token|jeton|@|password|motDePasse/i);
  });

  it('hors build d’aperçu, la route de modération n’existe pas', () => {
    // Les tests unitaires tournent en mode « test » : MODE_APERCU vaut false
    expect(parseLocation('/apercu/moderation')).toBeNull();
  });
});
