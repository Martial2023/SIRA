import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { iconHover, liftable } from '../motion/primitives';

/** Teintes de surface du design system (fonds pastel et aplats pleins). */
export const TEINTES = {
  lavande: { fond: '#F2ECFA', texte: '#25232B', accent: '#673AB7' },
  menthe: { fond: '#DDF5F2', texte: '#25232B', accent: '#25232B' },
  rose: { fond: '#FCE5EF', texte: '#25232B', accent: '#25232B' },
  peche: { fond: '#FFF0DA', texte: '#25232B', accent: '#25232B' },
  jaune: { fond: '#FDF3D6', texte: '#25232B', accent: '#25232B' },
  violet: { fond: '#673AB7', texte: '#FFFFFF', accent: '#FFFFFF' },
  turquoise: { fond: '#16B5B5', texte: '#25232B', accent: '#25232B' },
  orange: { fond: '#F39924', texte: '#25232B', accent: '#25232B' },
  creme: { fond: '#FAF6EE', texte: '#25232B', accent: '#673AB7' },
  blanc: { fond: '#FFFFFF', texte: '#25232B', accent: '#673AB7' },
} as const;
export type Teinte = keyof typeof TEINTES;

/** Carte de base : surface blanche ou teintée, coins généreux. */
export const Carte: React.FC<React.HTMLAttributes<HTMLDivElement> & { teinte?: Teinte; bordure?: boolean }> = ({
  teinte = 'blanc',
  bordure = teinte === 'blanc',
  className = '',
  style,
  children,
  ...rest
}) => (
  <div
    className={`rounded-3xl ${bordure ? 'border border-[#E6DFD3]' : ''} ${className}`}
    style={{ backgroundColor: TEINTES[teinte].fond, color: TEINTES[teinte].texte, ...style }}
    {...rest}
  >
    {children}
  </div>
);

interface CarteIllustreeProps {
  titre: string;
  sousTitre?: string;
  teinte: Teinte;
  /** Pictogramme ou illustration, placé en bas à gauche face à la flèche (bandes : à droite) pour ne jamais recouvrir le titre. */
  visuel?: React.ReactNode;
  surtitre?: string;
  onClick?: () => void;
  /** Format : `haute` pour les grilles asymétriques, `bande` pour les rubriques Explorer. */
  format?: 'standard' | 'haute' | 'bande';
  className?: string;
}

/**
 * Carte illustrée cliquable : grand aplat coloré, titre expressif, indicateur d'ouverture.
 * Survol : soulèvement et rotation du visuel ; focus clavier visible ; zone tactile = toute la carte.
 */
export const CarteIllustree: React.FC<CarteIllustreeProps> = ({ titre, sousTitre, teinte, visuel, surtitre, onClick, format = 'standard', className = '' }) => {
  const t = TEINTES[teinte];
  const hauteur = format === 'haute' ? 'min-h-[14rem]' : format === 'bande' ? 'min-h-[7.5rem]' : 'min-h-[11rem]';
  return (
    <motion.button
      type="button"
      onClick={onClick}
      {...liftable}
      className={`relative w-full overflow-hidden text-left rounded-3xl p-5 flex flex-col justify-between ${hauteur} ${className}`}
      style={{ backgroundColor: t.fond, color: t.texte }}
    >
      {visuel && (
        <motion.span variants={iconHover} aria-hidden="true" className={`absolute pointer-events-none ${format === 'bande' ? 'right-24 top-1/2 -translate-y-1/2' : 'left-5 bottom-5'}`}>
          {visuel}
        </motion.span>
      )}
      <span className={`relative ${format === 'bande' ? 'max-w-[60%]' : 'max-w-full'}`}>
        {surtitre && <span className="block text-[0.8125rem] font-bold uppercase tracking-wider opacity-80">{surtitre}</span>}
        <span className={`block font-display font-extrabold leading-[1.05] tracking-[-0.02em] ${format === 'bande' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'}`}>{titre}</span>
        {sousTitre && <span className="block mt-1.5 text-[0.9375rem] leading-snug opacity-90">{sousTitre}</span>}
      </span>
      <span
        className={`relative self-end inline-flex items-center justify-center w-11 h-11 rounded-full ${format === 'bande' ? 'absolute right-5 top-1/2 -translate-y-1/2' : 'mt-3'}`}
        style={{ backgroundColor: teinte === 'violet' ? '#FFFFFF' : '#25232B', color: teinte === 'violet' ? '#673AB7' : '#FFFFFF' }}
        aria-hidden="true"
      >
        <ArrowUpRight className="w-5 h-5" />
      </span>
    </motion.button>
  );
};
