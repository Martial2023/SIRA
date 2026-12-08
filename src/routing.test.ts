import { describe, expect, it } from 'vitest';
import { ecranProtege, entreePath, espacePath, parseLocation, pwaPath, spacePath, studioPath } from './routing';
import { PwaTabId, StudioRoleId } from './types/care4all';

describe('routing', () => {
  it('reconnaît la vitrine', () => {
    expect(parseLocation('/')?.space).toBe('vitrine');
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

  it('fait correspondre les écrans Studio', () => {
    const roles: StudioRoleId[] = [
      'presentation', 'inscription', 'inscription-ong', 'inscription-expert', 'inscription-structure',
      'connexion', 'suivi', 'espace',
    ];
    for (const role of roles) {
      const route = parseLocation(studioPath(role));
      expect(route?.space).toBe('studio');
      expect(route?.studioRole).toBe(role);
    }
  });

  it('utilise les routes cibles du parcours Studio', () => {
    expect(studioPath('inscription')).toBe('/studio/inscription');
    expect(studioPath('connexion')).toBe('/studio/connexion');
    expect(studioPath('suivi')).toBe('/studio/suivi');
    expect(studioPath('espace')).toBe('/studio/espace');
    expect(parseLocation('/studio/apercu/ong')).toBeNull();
  });

  it('reconnaît les modules de l’espace professionnel', () => {
    expect(parseLocation('/studio/espace')).toMatchObject({ studioRole: 'espace', espaceModule: 'accueil' });
    expect(parseLocation('/studio/espace/page')).toMatchObject({ studioRole: 'espace', espaceModule: 'page' });
    expect(parseLocation('/studio/espace/campagnes')?.espaceModule).toBe('campagnes');
    expect(espacePath('equipe')).toBe('/studio/espace/equipe');
    expect(parseLocation('/studio/espace/inconnu')).toBeNull();
    expect(parseLocation('/studio/espace/ong')).toBeNull();
  });

  it('reconnaît les écrans d’entrée de la PWA', () => {
    expect(parseLocation('/app/onboarding')).toMatchObject({ space: 'entree', entree: 'onboarding' });
    expect(parseLocation('/app/connexion')).toMatchObject({ space: 'entree', entree: 'connexion' });
    expect(parseLocation('/app/inscription')).toMatchObject({ space: 'entree', entree: 'inscription' });
    expect(entreePath('connexion', '/app/sira')).toBe('/app/connexion?suite=%2Fapp%2Fsira');
  });

  it('protège les espaces privés et laisse publics les parcours d’entrée et l’aide', () => {
    const r = (path: string) => parseLocation(path)!;
    for (const prive of ['/app', '/app/sira', '/app/profil', '/studio/suivi', '/studio/espace', '/studio/espace/page']) {
      expect(ecranProtege(r(prive)), prive).toBe(true);
    }
    for (const pub of ['/', '/app/aide', '/app/connexion', '/app/onboarding', '/studio', '/studio/inscription', '/studio/connexion']) {
      expect(ecranProtege(r(pub)), pub).toBe(false);
    }
  });

  it('reconnaît les fiches et le lecteur de Santé & Conseils', () => {
    expect(parseLocation('/app/sante-conseils/paludisme-bons-reflexes')).toMatchObject({ space: 'pwa', pwaTab: 'apprendre', contenu: { slug: 'paludisme-bons-reflexes', lecture: false } });
    expect(parseLocation('/app/sante-conseils/paludisme-bons-reflexes/lecture')?.contenu).toEqual({ slug: 'paludisme-bons-reflexes', lecture: true });
    expect(parseLocation('/app/sante-conseils/<script>')).toBeNull();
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
