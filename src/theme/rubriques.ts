import { BookOpen, Calendar, Compass, Home, MessagesSquare, PlayCircle, Settings, ShieldAlert, Stethoscope, User, type LucideIcon } from 'lucide-react';
import { PwaTabId } from '../types/care4all';

/**
 * Système sémantique des couleurs de la PWA : une couleur = une famille d'usages.
 * - violet    « Care4All »     : accueil, Sira
 * - jaune     « Comprendre »   : santé & conseils
 * - turquoise « Se soigner »   : campagnes & soins, annuaire santé
 * - orange    « Participer »   : lives & vidéos, communauté
 * - rose      « Se protéger »  : aide & protection (toujours accessible, sortie rapide)
 * - neutre    « Personnel »    : profil, paramètres, explorer
 * Le texte reste #25232B sur ces teintes (seul le violet porte un texte coloré ou blanc).
 */
export type Famille = 'care4all' | 'comprendre' | 'soigner' | 'participer' | 'proteger' | 'personnel';

export const FAMILLES: Record<Famille, { fond: string; plein: string; icone: string }> = {
  care4all: { fond: '#F2ECFA', plein: '#673AB7', icone: '#673AB7' },
  comprendre: { fond: '#FDF3D6', plein: '#F5C84B', icone: '#25232B' },
  soigner: { fond: '#DDF5F2', plein: '#16B5B5', icone: '#25232B' },
  participer: { fond: '#FFF0DA', plein: '#F39924', icone: '#25232B' },
  proteger: { fond: '#FCE5EF', plein: '#E94E91', icone: '#25232B' },
  personnel: { fond: '#F3EDE2', plein: '#625C6B', icone: '#25232B' },
};

export interface Rubrique {
  id: PwaTabId;
  /** Libellé complet (barre latérale, titres) */
  label: string;
  /** Libellé court (barre mobile) */
  court: string;
  icone: LucideIcon | null;
  famille: Famille;
}

export const RUBRIQUES: Record<PwaTabId, Rubrique> = {
  accueil: { id: 'accueil', label: 'Accueil', court: 'Accueil', icone: Home, famille: 'care4all' },
  apprendre: { id: 'apprendre', label: 'Santé & Conseils', court: 'Conseils', icone: BookOpen, famille: 'comprendre' },
  activites: { id: 'activites', label: 'Campagnes & Soins', court: 'Campagnes', icone: Calendar, famille: 'soigner' },
  lives: { id: 'lives', label: 'Lives & Vidéos', court: 'Lives', icone: PlayCircle, famille: 'participer' },
  communaute: { id: 'communaute', label: 'Communauté', court: 'Communauté', icone: MessagesSquare, famille: 'participer' },
  annuaire: { id: 'annuaire', label: 'Annuaire Santé', court: 'Annuaire', icone: Stethoscope, famille: 'soigner' },
  sira: { id: 'sira', label: 'Sira', court: 'Sira', icone: null, famille: 'care4all' },
  explorer: { id: 'explorer', label: 'Explorer', court: 'Explorer', icone: Compass, famille: 'personnel' },
  profil: { id: 'profil', label: 'Profil', court: 'Profil', icone: User, famille: 'personnel' },
  parametres: { id: 'parametres', label: 'Paramètres', court: 'Paramètres', icone: Settings, famille: 'personnel' },
  protection: { id: 'protection', label: 'Aide & Protection', court: 'Aide', icone: ShieldAlert, famille: 'proteger' },
};

/** Barre mobile : 5 entrées, Sira au centre. */
export const NAV_MOBILE: PwaTabId[] = ['accueil', 'apprendre', 'sira', 'explorer', 'profil'];

/** Barre latérale (tablette et bureau). */
export const NAV_BUREAU: { titre: string; rubriques: PwaTabId[] }[] = [
  { titre: 'Découvrir', rubriques: ['accueil', 'apprendre', 'activites', 'lives', 'communaute', 'annuaire'] },
  { titre: 'Pour vous', rubriques: ['sira', 'profil', 'parametres'] },
];
