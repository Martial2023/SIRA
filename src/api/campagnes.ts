import { apiFetch } from './http';
import { CampagneResume } from './studio/contrats';

/**
 * Campagnes publiques (PWA, vitrine). Ne renvoie que des campagnes **publiées** :
 * créées dans Care4All Studio, soumises, puis approuvées par un administrateur.
 * Sans `VITE_API_URL`, l'appel échoue (ServiceNonConnecteError) et l'interface présente les fonctionnalités à la place.
 */
export const ENDPOINT_CAMPAGNES_PUBLIEES = '/public/campagnes';

export const campagnesApi = {
  publiees: (limite = 3) =>
    apiFetch<CampagneResume[]>(`${ENDPOINT_CAMPAGNES_PUBLIEES}?statut=publie&limite=${limite}`),
};
