import { CampagneResume } from '../api/studio/contrats';
import { ActeurResume, ContenuResume } from '../api/pwa';

/**
 * DONNÉES DE DÉMONSTRATION — mode aperçu développeur uniquement.
 * Servent au travail visuel tant que l'API NestJS n'est pas branchée. Elles ne sont JAMAIS affichées dans la
 * version publiée (voir `useDonnees`), et l'interface les signale par un badge « Démonstration ».
 * Les noms d'acteurs sont volontairement génériques (« … exemple ») : aucune organisation réelle n'est citée.
 */

const dans = (jours: number, heure = 9) => {
  const d = new Date();
  d.setDate(d.getDate() + jours);
  d.setHours(heure, 0, 0, 0);
  return d.toISOString();
};

export const DEMO_CONTENUS: ContenuResume[] = [
  { id: 'demo-c1', slug: 'puberte', titre: 'Puberté : ce qui change, et pourquoi c’est normal', resume: 'Les transformations du corps expliquées simplement, sans gêne.', type: 'capsule', theme: 'Puberté', duree: 3, misAJourLe: dans(-5), source: 'Exemple de source à valider' },
  { id: 'demo-c2', slug: 'paludisme', titre: 'Paludisme : les bons réflexes en saison des pluies', resume: 'Moustiquaire, signes d’alerte et quand consulter.', type: 'article', theme: 'Paludisme', duree: 4, misAJourLe: dans(-2), source: 'Exemple de source à valider' },
  { id: 'demo-c3', slug: 'ist', titre: 'IST : se protéger et se faire dépister', resume: 'Comprendre les risques et trouver un dépistage confidentiel.', type: 'capsule', theme: 'IST & VIH', duree: 4, misAJourLe: dans(-9), source: 'Exemple de source à valider' },
  { id: 'demo-c4', slug: 'sante-mentale', titre: 'Stress et anxiété : en parler, c’est déjà agir', resume: 'Repérer les signes et savoir vers qui se tourner.', type: 'video', theme: 'Santé mentale', duree: 5, misAJourLe: dans(-1), source: 'Exemple de source à valider' },
];

export const DEMO_CAMPAGNES: CampagneResume[] = [
  { id: 'demo-k1', titre: 'Dépistage gratuit IST et VIH', type: 'depistage', ville: 'Cotonou', debut: dans(3, 8), statut: 'publie', placesRestantes: 40 },
  { id: 'demo-k2', titre: 'Collecte de sang de quartier', type: 'collecte_sang', ville: 'Cotonou', debut: dans(6, 9), statut: 'publie' },
  { id: 'demo-k3', titre: 'Sensibilisation au paludisme', type: 'sensibilisation', ville: 'Porto-Novo', debut: dans(8, 15), statut: 'publie' },
  { id: 'demo-k4', titre: 'Consultations prénatales à tarif réduit', type: 'campagne', ville: 'Lomé', debut: dans(12, 8), statut: 'publie', placesRestantes: 25 },
];

export const DEMO_ACTEURS: ActeurResume[] = [
  { id: 'demo-a1', slug: 'ong-exemple', nom: 'ONG exemple — Santé des jeunes', type: 'ong', specialite: 'Prévention et dépistage', ville: 'Cotonou', verifie: false },
  { id: 'demo-a2', slug: 'expert-exemple', nom: 'Expert exemple — Sage-femme', type: 'expert', specialite: 'Santé maternelle', ville: 'Porto-Novo', verifie: false },
  { id: 'demo-a3', slug: 'structure-exemple', nom: 'Centre de santé exemple', type: 'structure', specialite: 'Soins de proximité', ville: 'Lomé', verifie: false },
];
