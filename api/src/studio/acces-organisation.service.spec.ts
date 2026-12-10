import { HttpException } from '@nestjs/common';
import type { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { AccesOrganisationService } from './acces-organisation.service';

const utilisateur = (affiliations: ContexteUtilisateur['affiliations']): ContexteUtilisateur => ({
  id: 'u', email: 'u@care4all.test', prenom: 'U', nom: 'Test', emailVerifie: true, roles: ['citoyen'], affiliations,
});
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return ((e as HttpException).getResponse() as { code: string }).code;
  }
  return 'AUCUNE_ERREUR';
};

describe('AccesOrganisationService', () => {
  const acces = new AccesOrganisationService();
  const ongA = { id: 'A', nom: 'ONG A', type: 'ong' as const, statutVerification: 'approuve' as const, role: 'proprietaire' as const };

  it('refuse une organisation dont l’utilisateur n’est pas membre (isolement A/B)', () => {
    expect(code(() => acces.exigerEspace(utilisateur([ongA]), 'B'))).toBe('ACCES_REFUSE');
  });
  it('refuse l’espace tant que l’organisation n’est pas approuvée', () => {
    expect(code(() => acces.exigerEspace(utilisateur([{ ...ongA, statutVerification: 'en_verification' }]), 'A'))).toBe('ORGANISATION_NON_APPROUVEE');
  });
  it('contrôle le rôle du membre', () => {
    expect(code(() => acces.exigerEspace(utilisateur([{ ...ongA, role: 'contributeur' }]), 'A', ['proprietaire', 'editeur']))).toBe('ROLE_INSUFFISANT');
    expect(code(() => acces.exigerEspace(utilisateur([ongA]), 'A', ['proprietaire']))).toBe('AUCUNE_ERREUR');
  });
});
