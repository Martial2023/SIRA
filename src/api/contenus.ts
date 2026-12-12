import { useEffect, useState } from 'react';
import { apiFetch } from './http';
import { ContenuResume } from './pwa';
import { Uuid } from './studio/contrats';
import { MODE_APERCU, ServiceNonConnecteError } from '../lib/auth';
import type { PageResultats } from './contrats-publics';

/**
 * Santé & Conseils ⇄ NestJS. La bibliothèque n'affiche que des contenus PUBLIÉS, c'est-à-dire relus et
 * validés par un professionnel de santé (champ `relecture`). Aucun conseil personnalisé.
 */

export type ThemeId = 'puberte' | 'sante-sexuelle' | 'ist-vih' | 'paludisme' | 'sante-mentale' | 'don-de-sang' | 'prevention' | 'vbg';

export interface Source {
  titre: string;
  editeur: string;
  annee?: number;
  url?: string;
}

export interface Diapositive {
  titre: string;
  texte: string;
  /** Message clé mis en avant en bas de la diapositive */
  aRetenir?: string;
}

export interface SectionArticle {
  titre: string;
  paragraphes: string[];
}

/** Ce qu'affiche une carte de la bibliothèque : renvoyé par la liste `GET /public/contenus` (contrat `ContenuResume`). */
export interface ContenuCarte extends ContenuResume {
  themeId: ThemeId;
  publieLe: string;
  /** Relecture médicale : présente uniquement si un professionnel a validé le contenu (décision serveur). */
  relecture?: { par: string; fonction: string; le: string };
  /** Publié en phase de test, avant relecture médicale (jamais en production) */
  phaseTest?: true;
  /** Capsules : nombre de diapositives (liste serveur) */
  nbDiapositives?: number;
}

export interface ContenuDetaille extends ContenuCarte {
  sources: Source[];
  /** Capsules : diapositives du lecteur */
  diapositives?: Diapositive[];
  /** Articles : sections de lecture */
  sections?: SectionArticle[];
  motsCles: string[];
}

export interface FiltresBibliotheque {
  q: string;
  theme: ThemeId | 'tous';
  type: 'tous' | 'capsule' | 'article' | 'video';
}

export const ENDPOINTS_CONTENUS = {
  liste: (f: FiltresBibliotheque) => {
    const p = new URLSearchParams({ statut: 'publie' });
    if (f.q.trim()) p.set('q', f.q.trim());
    if (f.theme !== 'tous') p.set('theme', f.theme);
    if (f.type !== 'tous') p.set('type', f.type);
    p.set('limite', '50');
    return `/public/contenus?${p}`;
  },
  detail: (slug: string) => `/public/contenus/${encodeURIComponent(slug)}`,
  /** Favoris : réservés aux comptes connectés */
  favoris: '/moi/favoris/contenus',
  favori: (id: Uuid) => `/moi/favoris/contenus/${id}`,
} as const;

export const contenusApi = {
  liste: (f: FiltresBibliotheque) => apiFetch<PageResultats<ContenuCarte>>(ENDPOINTS_CONTENUS.liste(f)).then((p) => p.elements),
  detail: (slug: string) => apiFetch<ContenuDetaille>(ENDPOINTS_CONTENUS.detail(slug)),
  favoris: () => apiFetch<Uuid[]>(ENDPOINTS_CONTENUS.favoris),
  ajouterFavori: (id: Uuid) => apiFetch<void>(ENDPOINTS_CONTENUS.favori(id), { method: 'PUT' }),
  retirerFavori: (id: Uuid) => apiFetch<void>(ENDPOINTS_CONTENUS.favori(id), { method: 'DELETE' }),
};

/** Normalise pour une recherche insensible aux accents et à la casse. */
export const normaliser = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Filtrage local (utilisé sur les données de démonstration ; côté serveur, NestJS applique les mêmes filtres). */
export function filtrerContenus(liste: ContenuDetaille[], f: FiltresBibliotheque): ContenuDetaille[] {
  const mots = normaliser(f.q).split(/\s+/).filter(Boolean);
  return liste.filter((c) => {
    if (f.theme !== 'tous' && c.themeId !== f.theme) return false;
    if (f.type !== 'tous' && c.type !== f.type) return false;
    if (!mots.length) return true;
    const texte = normaliser([c.titre, c.resume, c.theme, ...c.motsCles].join(' '));
    return mots.every((m) => texte.includes(m));
  });
}

export type EtatChargement<T> = { etat: 'chargement' } | { etat: 'pret'; donnees: T; demonstration: boolean } | { etat: 'introuvable' } | { etat: 'erreur'; reessayer: () => void };

/** Bibliothèque : API d'abord ; démonstration filtrée localement en mode aperçu ; vide en version publique sans serveur. */
export function useBibliotheque(f: FiltresBibliotheque, demonstration: ContenuDetaille[]): EtatChargement<ContenuCarte[]> {
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<EtatChargement<ContenuCarte[]>>({ etat: 'chargement' });
  const cle = JSON.stringify(f);
  useEffect(() => {
    let actif = true;
    // Petite attente pendant la frappe : une seule requête quand l'utilisateur marque une pause
    const t = setTimeout(() => {
      contenusApi
        .liste(f)
        .then((d) => actif && setEtat({ etat: 'pret', donnees: d, demonstration: false }))
        .catch((e) => {
          if (!actif) return;
          if (e instanceof ServiceNonConnecteError) setEtat({ etat: 'pret', donnees: MODE_APERCU ? filtrerContenus(demonstration, f) : [], demonstration: MODE_APERCU });
          else setEtat({ etat: 'erreur', reessayer: () => setEssai((n) => n + 1) });
        });
    }, 200);
    return () => {
      actif = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, essai]);
  return etat;
}

/** Fiche détaillée par slug. */
export function useContenu(slug: string, demonstration: ContenuDetaille[]): EtatChargement<ContenuDetaille> {
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<EtatChargement<ContenuDetaille>>({ etat: 'chargement' });
  useEffect(() => {
    let actif = true;
    setEtat({ etat: 'chargement' });
    contenusApi
      .detail(slug)
      .then((d) => actif && setEtat({ etat: 'pret', donnees: d, demonstration: false }))
      .catch((e) => {
        if (!actif) return;
        if (e instanceof ServiceNonConnecteError) {
          const d = MODE_APERCU ? demonstration.find((c) => c.slug === slug) : undefined;
          setEtat(d ? { etat: 'pret', donnees: d, demonstration: true } : { etat: 'introuvable' });
        } else if ((e as { status?: number }).status === 404) setEtat({ etat: 'introuvable' });
        else setEtat({ etat: 'erreur', reessayer: () => setEssai((n) => n + 1) });
      });
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, essai]);
  return etat;
}
