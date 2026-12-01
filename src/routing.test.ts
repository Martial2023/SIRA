import { describe, expect, it } from 'vitest';
import { parseLocation, pwaPath, spacePath, studioPath } from './routing';
import { PwaTabId, StudioRoleId } from './types/care4all';

describe('routing', () => {
  it('reconnaît la vitrine', () => {
    expect(parseLocation('/')).toEqual({ space: 'vitrine', pwaTab: 'accueil', studioRole: 'presentation' });
  });

  it('fait correspondre chaque onglet PWA à une URL et inversement', () => {
    const tabs: PwaTabId[] = ['accueil', 'apprendre', 'sira', 'activites', 'profil', 'annuaire', 'protection'];
    for (const tab of tabs) {
      const route = parseLocation(pwaPath(tab));
      expect(route?.space).toBe('pwa');
      expect(route?.pwaTab).toBe(tab);
    }
  });

  it('utilise les URL cibles du rapport §17.5', () => {
    expect(pwaPath('apprendre')).toBe('/app/sante-conseils');
    expect(pwaPath('activites')).toBe('/app/campagnes');
    expect(pwaPath('protection')).toBe('/app/aide');
    expect(studioPath('presentation')).toBe('/studio');
  });

  it('fait correspondre les écrans Studio existants', () => {
    const roles: StudioRoleId[] = ['presentation', 'inscription-expert', 'ong', 'expert', 'structure', 'opportunites'];
    for (const role of roles) {
      const route = parseLocation(studioPath(role));
      expect(route?.space).toBe('studio');
      expect(route?.studioRole).toBe(role);
    }
  });

  it('renvoie les parcours non encore créés vers la présentation Studio', () => {
    expect(studioPath('inscription-ong')).toBe('/studio');
    expect(studioPath('inscription-structure')).toBe('/studio');
  });

  it('tolère la barre oblique finale', () => {
    expect(parseLocation('/app/sira/')?.pwaTab).toBe('sira');
  });

  it('retourne null pour une URL inconnue (redirigée vers la vitrine)', () => {
    expect(parseLocation('/admin')).toBeNull();
    expect(parseLocation('/app/inconnu')).toBeNull();
  });

  it('construit les chemins depuis un espace', () => {
    expect(spacePath('vitrine')).toBe('/');
    expect(spacePath('pwa', { pwaTab: 'sira' })).toBe('/app/sira');
    expect(spacePath('studio', { studioRole: 'inscription-expert' })).toBe('/studio/inscription/expert');
  });
});
