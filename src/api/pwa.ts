import { useEffect, useState } from 'react';
import { apiFetch } from './http';
import { CampagneResume, TypeOrganisation, Uuid } from './studio/contrats';
import { MODE_APERCU, ServiceNonConnecteError } from '../lib/auth';
import type { PageResultats } from './contrats-publics';

/**
 * Données publiques de la PWA (NestJS). Uniquement des contenus approuvés ou publiés.
 * Une seule source : les campagnes et acteurs viennent de Care4All Studio via l'API commune.
 */

export interface ContenuResume {
  id: Uuid;
  slug: string;
  titre: string;
  resume: string;
  type: 'capsule' | 'article' | 'video';
  theme: string;
  /** Minutes de lecture ou durée de la vidéo */
  duree: number;
  misAJourLe: string;
  source: string;
  illustration?: string;
}

export interface ActeurResume {
  id: Uuid;
  slug: string;
  nom: string;
  type: TypeOrganisation;
  specialite: string;
  ville: string;
  verifie: boolean;
  logo?: string;
}

export const ENDPOINTS_PWA = {
  contenusUne: '/public/contenus?une=1&limite=4',
  contenusRecents: '/public/contenus?tri=recent&limite=6',
  campagnes: (ville?: string) => `/public/campagnes?limite=6${ville ? `&ville=${encodeURIComponent(ville)}` : ''}`,
  /** Acteurs mis en avant par la modération ; à défaut, les premiers acteurs approuvés de l'annuaire */
  acteursEnAvant: '/public/annuaire?en_avant=1&limite=6',
  acteurs: '/public/annuaire?limite=6',
} as const;

/** Les listes publiques sont paginées côté serveur (`PageResultats`) ; l'accueil n'affiche que la première page. */
const elements = <T>(p: Promise<PageResultats<T>>) => p.then((r) => r.elements);

export const pwaApi = {
  contenusUne: () => elements(apiFetch<PageResultats<ContenuResume>>(ENDPOINTS_PWA.contenusUne)),
  contenusRecents: () => elements(apiFetch<PageResultats<ContenuResume>>(ENDPOINTS_PWA.contenusRecents)),
  campagnes: (ville?: string) => elements(apiFetch<PageResultats<CampagneResume>>(ENDPOINTS_PWA.campagnes(ville))),
  acteursEnAvant: async () => {
    const enAvant = await elements(apiFetch<PageResultats<ActeurResume>>(ENDPOINTS_PWA.acteursEnAvant));
    return enAvant.length ? enAvant : elements(apiFetch<PageResultats<ActeurResume>>(ENDPOINTS_PWA.acteurs));
  },
};

export type EtatDonnees<T> =
  | { etat: 'chargement' }
  | { etat: 'pret'; donnees: T[]; demonstration: boolean }
  | { etat: 'erreur'; reessayer: () => void };

/**
 * Charge une liste depuis l'API.
 * - Réponse du serveur → données réelles.
 * - Service non connecté → en mode aperçu développeur seulement : données de démonstration marquées comme telles ;
 *   en version publique : liste vide (état vide honnête).
 * - Autre erreur (réseau, serveur) → état d'erreur avec « Réessayer ».
 */
export function useDonnees<T>(charger: () => Promise<T[]>, demonstration: T[], cle: string = ''): EtatDonnees<T> {
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<EtatDonnees<T>>({ etat: 'chargement' });
  useEffect(() => {
    let actif = true;
    setEtat({ etat: 'chargement' });
    charger()
      .then((d) => actif && setEtat({ etat: 'pret', donnees: d, demonstration: false }))
      .catch((e) => {
        if (!actif) return;
        if (e instanceof ServiceNonConnecteError) setEtat({ etat: 'pret', donnees: MODE_APERCU ? demonstration : [], demonstration: MODE_APERCU });
        else setEtat({ etat: 'erreur', reessayer: () => setEssai((n) => n + 1) });
      });
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, essai]);
  return etat;
}
