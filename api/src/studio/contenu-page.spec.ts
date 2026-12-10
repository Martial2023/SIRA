import { contenuVide, validerContenuPage } from './contenu-page';

describe('validerContenuPage', () => {
  it('accepte une page vide conforme au contrat', () => {
    expect(validerContenuPage(contenuVide())).toBeTruthy();
  });
  it('refuse une couleur hors palette et un corps non structuré', () => {
    const c = contenuVide();
    expect(() => validerContenuPage({ ...c, identite: { ...c.identite, couleurAccent: 'rouge' } })).toThrow();
    expect(() => validerContenuPage('texte')).toThrow();
    expect(() => validerContenuPage({ ...c, galerie: {} })).toThrow();
  });
});
