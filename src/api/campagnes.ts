import { apiFetch } from './http';
import { CampagneResume } from './studio/contrats';
import type { PageResultats } from './contrats-publics';

/**
 * Campagnes publiques (PWA, vitrine). Ne renvoie que des campagnes **publiées** :
 * créées dans Care4All Studio, soumises, puis approuvées par un administrateur.
 * Sans `VITE_API_URL`, l'appel échoue (ServiceNonConnecteError) et l'interface présente les fonctionnalités à la place.
 */
export const ENDPOINT_CAMPAGNES_PUBLIEES = '/public/campagnes';

export const campagnesApi = {
  publiees: (limite = 3) =>
    apiFetch<PageResultats<CampagneResume>>(`${ENDPOINT_CAMPAGNES_PUBLIEES}?limite=${limite}`).then((p) => p.elements),
};
