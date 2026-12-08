/**
 * Care4All — design system (Direction A, seule direction retenue).
 *
 * Palette officielle validée. Règle de contraste (rapport §6) :
 *  - violet : seule couleur acceptant un texte blanc et seule couleur utilisée pour du texte coloré ;
 *  - turquoise, orange, jaune : toujours avec un texte `ink` (#25232B) ;
 *  - rose : texte `ink` en gras (≥ 14 pt) uniquement ; sinon réservé aux aplats, icônes et filets.
 * Aucun dégradé.
 *
 * Les mêmes valeurs existent en variables CSS (`src/index.css`, bloc `@theme`) pour Tailwind :
 * `bg-violet-c4a`, `text-ink`, etc. Toute modification doit être faite aux deux endroits.
 */

export const palette = {
  /** Crème — fond général */
  bg: '#FAF6EE',
  /** Blanc — cartes et surfaces */
  surface: '#FFFFFF',
  /** Crème soutenu — surfaces secondaires, pastilles neutres */
  surfaceAlt: '#F3EDE2',
  /** Texte principal */
  ink: '#25232B',
  /** Texte secondaire (6,1:1 sur crème) */
  muted: '#625C6B',
  /** Filets et bordures */
  border: '#E6DFD3',
  /** Violet — couleur principale */
  primary: '#673AB7',
  /** Violet foncé — survol des boutons principaux */
  primaryHover: '#56309A',
  primaryText: '#FFFFFF',
  /** Turquoise */
  secondary: '#16B5B5',
  secondaryHover: '#129C9C',
  secondaryText: '#25232B',
  rose: '#E94E91',
  orange: '#F39924',
  yellow: '#F5C84B',
  tintViolet: '#F2ECFA',
  tintTurquoise: '#DDF5F2',
  tintRose: '#FCE5EF',
  tintOrange: '#FFF0DA',
  tintYellow: '#FDF3D6',
} as const;

export type Palette = typeof palette;

export const styles = {
  card: 'bg-white border border-[#E6DFD3] rounded-2xl shadow-[0_2px_0_#E6DFD3]',
  cardInteractive:
    'bg-white border border-[#E6DFD3] rounded-2xl shadow-[0_2px_0_#E6DFD3] hover:border-[#673AB7] hover:shadow-[0_4px_0_#673AB7] transition-[border-color,box-shadow] duration-200',
  /**
   * Badge éditorial discret mais lisible : 13 px sur mobile, 14 px dès 640 px, hauteur ≥ 30 px,
   * bordure crème par défaut (surchargée par `borderColor` si besoin).
   */
  badge:
    'inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] px-3.5 py-1.5 text-[0.8125rem] sm:text-sm leading-tight font-semibold',
  /**
   * Badge éditorial numéroté des sections de la vitrine (01, 02…) : 14 px gras, contraste renforcé
   * (texte #25232B ou violet sur teinte claire), toujours plus petit que le titre qu'il annonce.
   */
  badgeSection:
    'inline-flex items-center gap-1.5 rounded-full border border-[rgba(37,35,43,0.12)] px-4 py-1.5 text-sm font-bold leading-tight',
  buttonPrimary:
    'bg-[#673AB7] text-white hover:bg-[#56309A] rounded-xl font-semibold border border-[#56309A] shadow-[0_2px_0_#3F2373] transition-colors',
  buttonSecondary:
    'bg-[#16B5B5] text-[#25232B] hover:bg-[#129C9C] rounded-xl font-semibold border border-[#129C9C] shadow-[0_2px_0_#0E7F7F] transition-colors',
  buttonAccent:
    'bg-[#F5C84B] text-[#25232B] hover:bg-[#EDBA2E] rounded-xl font-bold border border-[#D9A520] transition-colors',
  radiusCard: 'rounded-2xl',
  radiusPill: 'rounded-xl',
  heroTitle: 'tracking-[-0.03em] leading-[1.04] font-extrabold',
  sectionTitle: 'tracking-[-0.025em] leading-[1.1] font-bold',
  editorialDivider: 'border-t border-[#E6DFD3]',
} as const;

/** Tokens d'animation (rapport §17.6). */
export const motionTokens = {
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  /** Micro-interactions */
  fast: 0.15,
  /** Composants (menus, onglets, cartes) */
  base: 0.25,
  /** Révélations de sections et du Hero */
  slow: 0.45,
  spring: { type: 'spring' as const, stiffness: 320, damping: 30 },
  hoverY: -3,
};

export const fonts = {
  display: '"Plus Jakarta Sans", system-ui, sans-serif',
  body: '"DM Sans", system-ui, sans-serif',
};

export const theme = {
  palette,
  styles,
  motion: { ...motionTokens, duration: motionTokens.slow },
  fonts,
};

export type Theme = typeof theme;
