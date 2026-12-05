import React from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { motionTokens } from '../../theme/theme';

/**
 * Bouton du design system Care4All.
 * États : normal, survol (soulèvement), focus (anneau violet global), actif (pression), désactivé, chargement.
 * Règle de contraste : texte blanc uniquement sur violet ; texte #25232B sur turquoise, jaune et contour.
 */
export type VarianteBouton = 'primaire' | 'secondaire' | 'accent' | 'contour' | 'fantome' | 'danger';
export type TailleBouton = 'sm' | 'md' | 'lg';

const VARIANTES: Record<VarianteBouton, string> = {
  primaire: 'bg-[#673AB7] text-white border-[#56309A] shadow-[0_2px_0_#3F2373] hover:bg-[#56309A]',
  secondaire: 'bg-[#16B5B5] text-[#25232B] border-[#129C9C] shadow-[0_2px_0_#0E7F7F] hover:bg-[#129C9C]',
  accent: 'bg-[#F5C84B] text-[#25232B] border-[#D9A520] hover:bg-[#EDBA2E]',
  contour: 'bg-white text-[#673AB7] border-[#673AB7] hover:bg-[#F2ECFA]',
  fantome: 'bg-transparent text-[#25232B] border-transparent hover:bg-[#F2ECFA]',
  danger: 'bg-white text-[#25232B] border-[#E94E91] hover:bg-[#FCE5EF]',
};

const TAILLES: Record<TailleBouton, string> = {
  sm: 'min-h-[40px] px-3.5 text-sm gap-1.5 rounded-xl',
  md: 'min-h-[48px] px-5 text-[0.9375rem] gap-2 rounded-xl',
  lg: 'min-h-[56px] px-6 text-base gap-2.5 rounded-2xl',
};

interface BoutonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variante?: VarianteBouton;
  taille?: TailleBouton;
  chargement?: boolean;
  libelleChargement?: string;
  icone?: React.ReactNode;
  iconeFin?: React.ReactNode;
  pleineLargeur?: boolean;
  children?: React.ReactNode;
}

export const Bouton = React.forwardRef<HTMLButtonElement, BoutonProps>(function Bouton(
  { variante = 'primaire', taille = 'md', chargement = false, libelleChargement, icone, iconeFin, pleineLargeur, disabled, className = '', children, type = 'button', ...rest },
  ref
) {
  const inactif = disabled || chargement;
  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={inactif}
      aria-busy={chargement || undefined}
      whileHover={inactif ? undefined : { y: -2 }}
      whileTap={inactif ? undefined : { scale: 0.97, y: 0 }}
      transition={{ duration: motionTokens.fast, ease: motionTokens.ease }}
      className={`group inline-flex items-center justify-center font-semibold border transition-colors duration-200 disabled:opacity-55 disabled:cursor-not-allowed ${VARIANTES[variante]} ${TAILLES[taille]} ${pleineLargeur ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {chargement ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          {libelleChargement ?? children}
        </>
      ) : (
        <>
          {icone}
          {children}
          {iconeFin && <span className="inline-flex transition-transform duration-200 group-hover:translate-x-0.5">{iconeFin}</span>}
        </>
      )}
    </motion.button>
  );
});

/** Bouton icône carré (actions d'en-tête, fermer, favoris) : 44 px minimum, libellé accessible obligatoire. */
export const BoutonIcone: React.FC<Omit<HTMLMotionProps<'button'>, 'children'> & { libelle: string; icone: React.ReactNode; actif?: boolean; pastille?: boolean }> = ({
  libelle,
  icone,
  actif,
  pastille,
  className = '',
  ...rest
}) => (
  <motion.button
    type="button"
    aria-label={libelle}
    aria-pressed={actif}
    whileTap={{ scale: 0.92 }}
    className={`relative inline-flex items-center justify-center w-11 h-11 rounded-2xl border transition-colors duration-200 ${
      actif ? 'bg-[#673AB7] text-white border-[#673AB7]' : 'bg-white text-[#25232B] border-[#E6DFD3] hover:bg-[#F2ECFA]'
    } ${className}`}
    {...rest}
  >
    {icone}
    {pastille && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#16B5B5] border-2 border-white" aria-hidden="true" />}
  </motion.button>
);
