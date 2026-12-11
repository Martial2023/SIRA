import { describe, expect, it } from 'vitest';
import { ENDPOINTS_CONTENUS, filtrerContenus, normaliser } from './contenus';
import { DEMO_BIBLIOTHEQUE } from '../data/demo-contenus';

const base = { q: '', theme: 'tous' as const, type: 'tous' as const };

describe('bibliothèque Santé & Conseils', () => {
  it('recherche insensible aux accents et à la casse', () => {
    expect(normaliser('Fièvre ÉTÉ')).toBe('fievre ete');
    const r = filtrerContenus(DEMO_BIBLIOTHEQUE, { ...base, q: 'FIEVRE' });
    expect(r.map((c) => c.themeId)).toContain('paludisme');
  });

  it('recherche dans les mots-clés et exige tous les mots', () => {
    expect(filtrerContenus(DEMO_BIBLIOTHEQUE, { ...base, q: 'moustiquaire' }).every((c) => c.themeId === 'paludisme')).toBe(true);
    expect(filtrerContenus(DEMO_BIBLIOTHEQUE, { ...base, q: 'moustiquaire sextorsion' })).toHaveLength(0);
  });

  it('filtre par thème et par type', () => {
    expect(filtrerContenus(DEMO_BIBLIOTHEQUE, { ...base, theme: 'paludisme' }).every((c) => c.themeId === 'paludisme')).toBe(true);
    expect(filtrerContenus(DEMO_BIBLIOTHEQUE, { ...base, type: 'article' }).every((c) => c.type === 'article')).toBe(true);
  });

  it('les contenus de démonstration ne sont jamais présentés comme relus', () => {
    expect(DEMO_BIBLIOTHEQUE.every((c) => c.relecture === undefined)).toBe(true);
  });

  it('construit les requêtes NestJS (contenus publiés uniquement)', () => {
    expect(ENDPOINTS_CONTENUS.liste({ q: ' règles ', theme: 'puberte', type: 'capsule' })).toBe('/public/contenus?statut=publie&q=r%C3%A8gles&theme=puberte&type=capsule&limite=50');
    expect(ENDPOINTS_CONTENUS.liste(base)).toBe('/public/contenus?statut=publie&limite=50');
  });
});
