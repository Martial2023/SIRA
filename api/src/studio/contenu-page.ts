import { erreurApi } from '../securite/erreurs';

/** Contrat `PageOrganisationContenu` (voir src/api/studio/contrats.ts côté frontend). */
export const contenuVide = () => ({
  identite: { nomPublic: '', accroche: '', couleurAccent: 'violet' },
  presentation: { description: '', mission: '', histoire: '', objectifs: '', domaines: [] as string[] },
  localisation: { pays: 'Bénin', ville: '', zonesAction: [] as string[] },
  contacts: { reseaux: [] as unknown[] },
  galerie: [] as unknown[],
});

const COULEURS = ['violet', 'turquoise', 'rose', 'orange', 'jaune'];
const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const texte = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;

/** Validation structurelle du brouillon (taille du corps limitée par ailleurs à 200 Ko). */
export function validerContenuPage(corps: unknown) {
  const ko = (champ: string) => erreurApi(400, 'VALIDATION', `Contenu de page invalide : ${champ}.`);
  if (!estObjet(corps)) throw ko('corps');
  const { identite, presentation, localisation, contacts, galerie } = corps;
  if (!estObjet(identite) || !texte(identite.nomPublic, 120) || !texte(identite.accroche, 200) || !COULEURS.includes(identite.couleurAccent as string)) throw ko('identite');
  if (!estObjet(presentation) || !['description', 'mission', 'histoire', 'objectifs'].every((k) => texte(presentation[k], 5000)) || !Array.isArray(presentation.domaines)) throw ko('presentation');
  if (!estObjet(localisation) || !texte(localisation.pays, 80) || !texte(localisation.ville, 120) || !Array.isArray(localisation.zonesAction)) throw ko('localisation');
  if (!estObjet(contacts)) throw ko('contacts');
  if (!Array.isArray(galerie)) throw ko('galerie');
  return { identite, presentation, localisation, contacts, galerie };
}
