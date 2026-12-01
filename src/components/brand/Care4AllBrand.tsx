import React from 'react';

/**
 * Fichier du symbole Care4All (sans écriture).
 * PROVISOIRE : recadrage, sans retouche, de la partie graphique de `public/assets/care4all-logo.png`.
 * Pour intégrer le symbole officiel : remplacer `public/assets/brand/care4all-symbole.png`
 * (PNG carré transparent, 512 × 512 px recommandé) — aucun changement de code nécessaire.
 * L'ancien logo complet reste disponible dans `public/assets/care4all-logo.png`.
 */
export const BRAND_SYMBOL_SRC = '/assets/brand/care4all-symbole.png';

type BrandSize = 'sm' | 'md' | 'lg';
type BrandTone = 'light' | 'dark';

interface Care4AllBrandProps {
  /** sm : barres compactes (PWA, Studio) · md : en-tête de la vitrine · lg : pied de page */
  size?: BrandSize;
  /** light : sur fond clair · dark : sur fond sombre (pied de page) */
  tone?: BrandTone;
  className?: string;
}

const SIZES: Record<BrandSize, { symbol: string; text: string; gap: string }> = {
  sm: { symbol: 'w-8 h-8', text: 'text-[1.125rem]', gap: 'gap-2' },
  md: { symbol: 'w-9 h-9 sm:w-10 sm:h-10', text: 'text-[1.25rem] sm:text-[1.375rem]', gap: 'gap-2.5' },
  lg: { symbol: 'w-12 h-12', text: 'text-[1.625rem]', gap: 'gap-3' },
};

/**
 * Marque Care4All : symbole officiel + nom composé en HTML (Plus Jakarta Sans, gras).
 * Couleurs reprises du logo : « Care » violet, « 4 » turquoise, « All » rose.
 * (Un nom de marque n'est pas soumis aux seuils de contraste WCAG ; sur fond sombre, « Care » passe en blanc.)
 */
export const Care4AllBrand: React.FC<Care4AllBrandProps> = ({ size = 'md', tone = 'light', className = '' }) => {
  const s = SIZES[size];
  return (
    <span className={`inline-flex items-center ${s.gap} select-none ${className}`}>
      <img
        src={BRAND_SYMBOL_SRC}
        alt=""
        aria-hidden="true"
        width={512}
        height={512}
        decoding="async"
        className={`${s.symbol} shrink-0 object-contain`}
      />
      <span
        className={`font-display font-extrabold leading-none tracking-[-0.03em] whitespace-nowrap ${s.text}`}
        style={{ color: tone === 'dark' ? '#FFFFFF' : '#673AB7' }}
      >
        Care<span style={{ color: '#16B5B5' }}>4</span>
        <span style={{ color: '#E94E91' }}>All</span>
      </span>
    </span>
  );
};
