/**
 * Registre des illustrations officielles de la PWA.
 *
 * `null` = illustration pas encore fournie : l'interface affiche une composition graphique de remplacement
 * (formes et pictogrammes, sans personnage inventé). Pour intégrer une illustration :
 *   1. déposer le fichier dans `public/assets/…` (WebP, 1200 × 1200 px recommandé) ;
 *   2. renseigner son chemin ici. Aucun autre changement n'est nécessaire.
 * Liste et contenus attendus : docs/pwa-audit-et-parcours.md §4.
 */
export const ILLUSTRATIONS = {
  'onboarding-bienvenue': null as string | null, // Communauté africaine chaleureuse → /assets/onboarding/01-bienvenue.webp
  'onboarding-apprendre': null as string | null, // Jeune personne découvrant des contenus éducatifs → /assets/onboarding/02-apprendre.webp
  'onboarding-agir': null as string | null, // Campagne communautaire en Afrique de l'Ouest → /assets/onboarding/03-agir.webp
};

export type CleIllustration = keyof typeof ILLUSTRATIONS;
