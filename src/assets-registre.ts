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
  // Visuels issus des maquettes validées de Care4All (Studio et vitrine), recadrés pour l'onboarding.
  'onboarding-bienvenue': '/assets/onboarding/01-bienvenue.webp' as string | null, // Maison de santé à l'emblème Care4All (cœur et poignée de main)
  'onboarding-apprendre': '/assets/onboarding/02-apprendre.webp' as string | null, // Jeune femme découvrant des conseils santé sur son téléphone
  'onboarding-agir': '/assets/onboarding/03-agir.webp' as string | null, // Experte de santé et infirmière devant un centre de santé
};

export type CleIllustration = keyof typeof ILLUSTRATIONS;
