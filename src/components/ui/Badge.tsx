import React from 'react';

/**
 * Badge sémantique. Les couleurs portent un sens (voir docs/pwa-audit-et-parcours.md §3) :
 * violet = Care4All, turquoise = campagnes et soins, rose = aide et don de sang,
 * orange = communauté et action, jaune = conseils, neutre = information.
 */
export type TonBadge = 'violet' | 'turquoise' | 'rose' | 'orange' | 'jaune' | 'neutre' | 'plein';

const TONS: Record<TonBadge, string> = {
  violet: 'bg-[#F2ECFA] text-[#673AB7]',
  turquoise: 'bg-[#DDF5F2] text-[#25232B]',
  rose: 'bg-[#FCE5EF] text-[#25232B]',
  orange: 'bg-[#FFF0DA] text-[#25232B]',
  jaune: 'bg-[#FDF3D6] text-[#25232B]',
  neutre: 'bg-white text-[#625C6B] border-[#E6DFD3]',
  plein: 'bg-[#673AB7] text-white',
};

export const Badge: React.FC<{ ton?: TonBadge; icone?: React.ReactNode; className?: string; children: React.ReactNode }> = ({
  ton = 'violet',
  icone,
  className = '',
  children,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border border-transparent px-3 py-1 text-[0.8125rem] font-bold leading-tight ${TONS[ton]} ${className}`}
  >
    {icone}
    {children}
  </span>
);

/** Étiquette des données FICTIVES (annuaire et campagnes de démonstration) : toujours visible, jamais ambiguë. */
export const BadgeDemo: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center rounded-full bg-[#FCE5EF] px-2 py-0.5 text-[0.6875rem] font-bold text-[#25232B] ${className}`}
    title="Donnée inventée pour les tests et démonstrations : elle n’existe pas"
  >
    Exemple fictif (démo)
  </span>
);
