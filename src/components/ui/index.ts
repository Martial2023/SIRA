/**
 * Design system Care4All (Direction A) — composants communs à la PWA, à Studio et à la vitrine.
 * Catalogue visuel de tous les composants et de leurs états : route `/catalogue` (mode aperçu développeur).
 */
export { Bouton, BoutonIcone } from './Bouton';
export type { VarianteBouton, TailleBouton } from './Bouton';
export { Badge, BadgeDemo } from './Badge';
export type { TonBadge } from './Badge';
export { Carte, CarteIllustree, TEINTES } from './Cartes';
export type { Teinte } from './Cartes';
export { BarreRecherche, PucesFiltre, Onglets, Accordeon } from './Controles';
export { EtatVide, EtatErreur, BandeauHorsLigne, Squelette, SqueletteCarte, useEnLigne } from './Etats';
export { Modale, FournisseurToasts, useToast } from './Superpositions';
export { Illustration, CompositionPictos } from './Illustration';
export { Field, FieldError, SubmitButton, ServiceNotice } from '../forms/Field';
