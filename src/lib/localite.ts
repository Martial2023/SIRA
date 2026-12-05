/**
 * Localité préférée : choisie par l'utilisateur, jamais déduite d'une géolocalisation automatique.
 * Conservée sur l'appareil (préférence d'affichage) ; une fois connecté, elle sera enregistrée dans le profil (NestJS).
 */
export const LOCALITES: { pays: string; villes: string[] }[] = [
  { pays: 'Bénin', villes: ['Cotonou', 'Porto-Novo', 'Abomey-Calavi', 'Parakou', 'Bohicon', 'Natitingou'] },
  { pays: 'Togo', villes: ['Lomé', 'Kara', 'Sokodé', 'Kpalimé', 'Atakpamé'] },
];

const CLE = 'c4a.localite';

export function lireLocalite(): string | null {
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null;
  }
}

export function enregistrerLocalite(ville: string | null) {
  try {
    if (ville) localStorage.setItem(CLE, ville);
    else localStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible : la localité reste valable pendant la visite */
  }
}
