import { describe, expect, it } from 'vitest';
import { versCarte } from './activites';
import type { CampagneResume } from './contrats-publics';

const campagne = (origine: CampagneResume['organisateur']['origine']): CampagneResume => ({
  id: 'c1',
  slug: 'c1',
  titre: 'Dépistage gratuit (démo)',
  type: 'depistage',
  themeId: 'prevention',
  ville: 'Cotonou',
  lieu: 'Centre de santé (démo)',
  debut: '2026-12-20T07:00:00.000Z',
  fin: '2027-01-15T17:00:00.000Z',
  gratuit: true,
  statut: 'publie',
  organisateur: { id: 'o1', slug: 'demo-fac-001', nom: 'Centre de santé Les Palmiers (démo)', type: 'structure', verifie: false, origine },
  inscriptionPossible: false,
});

describe('versCarte — campagnes de démonstration', () => {
  it('une campagne d’un organisateur fictif est marquée « démonstration », sans inscription', () => {
    const carte = versCarte(campagne('demonstration'));
    expect(carte.demonstration).toBe(true);
    expect(carte.inscriptionsOuvertes).toBe(false);
    expect(carte.organisateurVerifie).toBe(false);
  });

  it('une campagne Studio ou signalée n’est jamais marquée « démonstration »', () => {
    expect(versCarte(campagne('studio')).demonstration).toBe(false);
    expect(versCarte(campagne('reference_publique')).demonstration).toBe(false);
  });
});
