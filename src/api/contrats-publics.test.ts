import { describe, expect, it } from 'vitest';
import copieFrontend from './contrats-publics.ts?raw';
import referenceBackend from '../../api/src/contrats/public.contrats.ts?raw';
import { LIENS_PWA, LIBELLES_THEMES } from './contrats-publics';
import { THEMES_SANTE } from '../theme/themes-sante';

describe('Contrats publics React ⇄ NestJS', () => {
  it('la copie frontend est identique au fichier de référence du backend', () => {
    const normaliser = (t: string) => t.replace(/\r\n/g, '\n');
    expect(normaliser(copieFrontend)).toBe(normaliser(referenceBackend));
  });

  it('les libellés de thèmes correspondent à ceux de la PWA', () => {
    for (const [id, libelle] of Object.entries(LIBELLES_THEMES)) expect(THEMES_SANTE[id as keyof typeof THEMES_SANTE].court).toBe(libelle);
  });

  it('les liens stables pointent vers des écrans existants de la PWA', () => {
    expect(LIENS_PWA.organisation('ong-a')).toBe('/app/annuaire?fiche=ong-a');
    expect(LIENS_PWA.campagne('c-1')).toBe('/app/campagnes?campagne=c-1');
    expect(LIENS_PWA.contenu('paludisme')).toBe('/app/sante-conseils/paludisme');
  });
});
