import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch } from './http';
import type { CampagneDetail, CampagneResume, InscriptionVue, PageResultats, TypeCampagne } from './contrats-publics';
import { MODE_APERCU, ServiceNonConnecteError } from '../lib/auth';
import { SIMULATED_ACTIVITIES } from '../data/mockData';

/**
 * Campagnes & Soins ⇄ NestJS.
 * - Mode intégration : campagnes PUBLIÉES lues dans Neon ; inscription enregistrée par le serveur uniquement.
 * - Mode aperçu (développeur, sans serveur) : activités de démonstration étiquetées ; AUCUNE inscription possible.
 * - Version publique sans serveur : liste vide (état vide honnête).
 */

export type FiltreActivite = 'all' | TypeCampagne;

/** Ce qu'affiche une carte, quelle que soit la source. */
export interface CarteActivite {
  id: string;
  slug: string;
  type: TypeCampagne;
  typeLabel: string;
  titre: string;
  organisateur: string;
  organisateurVerifie: boolean;
  ville: string;
  lieu: string;
  dateLabel: string;
  heureLabel: string;
  placesRestantes?: number;
  description?: string;
  conditions?: string;
  tarif?: string;
  /** `false` : campagne organisée hors de Care4All, aucune inscription possible ici */
  inscriptionsOuvertes: boolean;
  /** Campagne signalée : organisateur réel (non membre), source officielle et date de vérification */
  signalee?: { nom: string; url: string; verifieeLe: string };
  demonstration: boolean;
}

export const LIBELLES_TYPES: Record<TypeCampagne, string> = {
  campagne: 'Campagne',
  depistage: 'Dépistage',
  collecte_sang: 'Collecte de sang',
  sensibilisation: 'Sensibilisation',
};

const fmtDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtHeure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function versCarte(c: CampagneResume | CampagneDetail): CarteActivite {
  const debut = new Date(c.debut);
  const fin = c.fin ? new Date(c.fin) : undefined;
  const d = c as Partial<CampagneDetail>;
  return {
    id: c.id,
    slug: c.slug,
    type: c.type,
    typeLabel: LIBELLES_TYPES[c.type] ?? c.type,
    titre: c.titre,
    organisateur: c.organisateur.nom,
    organisateurVerifie: c.organisateur.verifie,
    ville: c.ville,
    lieu: c.lieu,
    dateLabel: fmtDate.format(debut),
    heureLabel:
      c.horaires ??
      (fin
        ? `${fmtHeure.format(debut)} – ${fmtHeure.format(fin)}`
        : c.signalee
          ? 'date de fin non communiquée par l’organisateur'
          : fmtHeure.format(debut)),
    ...(c.placesRestantes != null ? { placesRestantes: c.placesRestantes } : {}),
    ...(d.description ? { description: d.description } : {}),
    ...(d.conditions ? { conditions: d.conditions } : {}),
    ...(c.gratuit ? {} : { tarif: d.tarif ?? 'Participation payante' }),
    inscriptionsOuvertes: c.inscriptionPossible !== false,
    ...(c.signalee ? { signalee: c.signalee } : {}),
    // Organisateur fictif (annuaire de démonstration) : la campagne est affichée « Exemple fictif (démo) »
    demonstration: c.organisateur.origine === 'demonstration',
  };
}

/** Activités de démonstration (mode aperçu uniquement), déjà étiquetées « Démo » dans leurs textes. */
const DEMO: CarteActivite[] = SIMULATED_ACTIVITIES.filter((a) => a.type !== 'live').map((a) => ({
  id: a.id,
  slug: a.id,
  type: a.type as TypeCampagne,
  typeLabel: a.typeLabel,
  titre: a.title,
  organisateur: a.organizer,
  organisateurVerifie: false,
  ville: a.city,
  lieu: a.venue,
  dateLabel: a.dateLabel,
  heureLabel: a.timeLabel,
  placesRestantes: a.spotsRemaining,
  description: a.description,
  conditions: a.requirements,
  inscriptionsOuvertes: false,
  demonstration: true,
}));

export const activitesApi = {
  liste: (filtre: FiltreActivite) =>
    apiFetch<PageResultats<CampagneResume>>(`/public/campagnes?limite=50${filtre === 'all' ? '' : `&type=${filtre}`}`).then((p) => p.elements.map(versCarte)),
  detail: (idOuSlug: string) => apiFetch<CampagneDetail>(`/public/campagnes/${encodeURIComponent(idOuSlug)}`).then(versCarte),
  mesInscriptions: () => apiFetch<InscriptionVue[]>('/moi/inscriptions'),
  inscrire: (id: string) => apiFetch<InscriptionVue>(`/campagnes/${id}/inscription`, { method: 'POST' }),
  annuler: (id: string) => apiFetch<InscriptionVue>(`/campagnes/${id}/inscription`, { method: 'DELETE' }),
};

export type EtatActivites =
  | { etat: 'chargement' }
  | { etat: 'pret'; cartes: CarteActivite[]; demonstration: boolean }
  | { etat: 'erreur'; reessayer: () => void };

export function useActivites(filtre: FiltreActivite): EtatActivites {
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<EtatActivites>({ etat: 'chargement' });
  useEffect(() => {
    let actif = true;
    setEtat({ etat: 'chargement' });
    activitesApi
      .liste(filtre)
      .then((cartes) => actif && setEtat({ etat: 'pret', cartes, demonstration: false }))
      .catch((e) => {
        if (!actif) return;
        if (e instanceof ServiceNonConnecteError) {
          const cartes = MODE_APERCU ? DEMO.filter((c) => filtre === 'all' || c.type === filtre) : [];
          setEtat({ etat: 'pret', cartes, demonstration: MODE_APERCU });
        } else setEtat({ etat: 'erreur', reessayer: () => setEssai((n) => n + 1) });
      });
    return () => {
      actif = false;
    };
  }, [filtre, essai]);
  return etat;
}

/** Fiche détaillée (description, conditions) : chargée à l'ouverture. */
export function chargerDetail(carte: CarteActivite): Promise<CarteActivite> {
  if (carte.demonstration) return Promise.resolve(carte);
  return activitesApi.detail(carte.slug);
}

/** Message affiché pour une erreur d'inscription : jamais de succès supposé. */
export function messageErreurInscription(e: unknown): string {
  if (e instanceof ServiceNonConnecteError) return 'Inscription impossible : le service Care4All n’est pas connecté dans ce mode. Rien n’a été enregistré.';
  if (e instanceof ApiError) {
    const code = (e.details as { code?: string } | undefined)?.code;
    if (code === 'COMPLET') return 'Il n’y a plus de place pour cette campagne. Rien n’a été enregistré.';
    if (code === 'INTROUVABLE') return 'Cette campagne n’est plus disponible.';
    if (e.status === 401) return 'Votre session a expiré : reconnectez-vous pour vous inscrire.';
    if (e.status === 403) return 'Action refusée. Rechargez la page puis réessayez.';
  }
  return 'L’inscription n’a pas pu être enregistrée (connexion ou serveur). Réessayez dans un instant.';
}

/** Inscriptions confirmées du compte connecté (serveur uniquement). */
export function useMesInscriptions(actif: boolean) {
  const [ids, setIds] = useState<Set<string>>(new Set());
  const recharger = useCallback(() => {
    if (!actif) return;
    activitesApi
      .mesInscriptions()
      .then((l) => setIds(new Set(l.filter((i) => i.statut === 'confirmee' || i.statut === 'presente').map((i) => i.campagneId))))
      .catch(() => undefined);
  }, [actif]);
  useEffect(recharger, [recharger]);
  return { ids, setIds, recharger };
}
