import { creerSlug } from './slug';

describe('creerSlug', () => {
  it('produit un slug ASCII minuscule, sans accents, avec un suffixe unique', () => {
    const s = creerSlug('Dépistage VIH – Cotonou !');
    expect(s).toMatch(/^depistage-vih-cotonou-[a-z0-9]{6}$/);
    expect(creerSlug('Dépistage VIH – Cotonou !')).not.toBe(s);
  });
  it('reste valide pour un titre sans caractère utilisable', () => {
    expect(creerSlug('— ! —')).toMatch(/^element-[a-z0-9]{6}$/);
  });
});
