import { apiFetch } from '../http';
import {
  ENDPOINTS_STUDIO,
  OrganisationPublique,
  PageOrganisationBrouillon,
  PageOrganisationContenu,
  SessionStudio,
  Uuid,
} from './contrats';

/**
 * Appels Studio vers NestJS. Sans `VITE_API_URL`, chaque appel échoue avec ServiceNonConnecteError
 * (voir `api/http.ts`) : l'interface affiche alors un message honnête, jamais un faux succès.
 */
export const studioApi = {
  session: () => apiFetch<SessionStudio>(ENDPOINTS_STUDIO.session),

  lirePage: (orgId: Uuid) => apiFetch<PageOrganisationBrouillon>(ENDPOINTS_STUDIO.page(orgId)),

  enregistrerPage: (orgId: Uuid, contenu: PageOrganisationContenu) =>
    apiFetch<PageOrganisationBrouillon>(ENDPOINTS_STUDIO.page(orgId), { method: 'PUT', json: contenu }),

  soumettrePage: (orgId: Uuid) =>
    apiFetch<PageOrganisationBrouillon>(ENDPOINTS_STUDIO.soumettrePage(orgId), { method: 'POST' }),

  /** Envoi d'un fichier (multipart) ; le serveur contrôle type, taille et droits. */
  envoyerMedia: (orgId: Uuid, fichier: File, alt: string) => {
    const corps = new FormData();
    corps.append('fichier', fichier);
    corps.append('alt', alt);
    return apiFetch<{ id: Uuid; url: string }>(ENDPOINTS_STUDIO.medias(orgId), { method: 'POST', body: corps });
  },

  pagePublique: (slug: string) => apiFetch<OrganisationPublique>(ENDPOINTS_STUDIO.pagePublique(slug)),
};
