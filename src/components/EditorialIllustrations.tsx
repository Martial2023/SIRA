import React from 'react';
import { theme } from '../theme/theme';

interface IllustrationProps {
  variant: 'hero' | 'blood' | 'learn' | 'protection' | 'studio';
  className?: string;
}

/**
 * Illustrations éditoriales en aplats colorés francs (zéro dégradé).
 * Palette officielle Care4All, traits fins et formes arrondies.
 */
export const EditorialIllustration: React.FC<IllustrationProps> = ({
  variant,
  className = 'w-full h-auto',
}) => {
  const stroke = theme.palette.ink;
  const sw = 2;
  const { primary, secondary, rose, orange, yellow, tintViolet, tintTurquoise, tintYellow, tintRose } =
    theme.palette;

  if (variant === 'hero') {
    return (
      <svg viewBox="0 0 420 320" fill="none" className={className} aria-hidden="true">
        {/* Blocs géométriques éditoriaux en aplats */}
        <rect x="24" y="28" width="180" height="190" rx={36} fill={tintTurquoise} stroke={stroke} strokeWidth={sw} />
        <rect x="180" y="64" width="210" height="210" rx={44} fill={tintYellow} stroke={stroke} strokeWidth={sw} />
        <circle cx="330" cy="84" r="46" fill={rose} stroke={stroke} strokeWidth={sw} />
        <rect x="52" y="168" width="144" height="118" rx={28} fill={primary} stroke={stroke} strokeWidth={sw} />

        {/* Cœur communautaire & croix de santé stylisée */}
        <path
          d="M285 135c-11-12-30-10-39 3-9-13-28-15-39-3-12 13-11 33 2 45l37 34 37-34c13-12 14-32 2-45z"
          fill={orange}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <rect x="106" y="196" width="36" height="14" rx="4" fill="#FFFFFF" />
        <rect x="117" y="185" width="14" height="36" rx="4" fill="#FFFFFF" />

        {/* Bulle de dialogue / écoute */}
        <rect x="220" y="220" width="146" height="44" rx="22" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
        <circle cx="250" cy="242" r="7" fill={secondary} />
        <rect x="268" y="236" width="76" height="12" rx="6" fill={tintViolet} />

        {/* Éléments rythmiques */}
        <circle cx="72" cy="76" r="18" fill={yellow} stroke={stroke} strokeWidth={sw} />
        <rect x="104" y="66" width="54" height="14" rx="7" fill={secondary} />
        <rect x="104" y="90" width="38" height="10" rx="5" fill={stroke} opacity="0.25" />
      </svg>
    );
  }

  if (variant === 'blood') {
    return (
      <svg viewBox="0 0 260 200" fill="none" className={className} aria-hidden="true">
        <rect x="14" y="18" width="232" height="164" rx={32} fill={tintRose} stroke={stroke} strokeWidth={sw} />
        <circle cx="194" cy="64" r="28" fill={yellow} stroke={stroke} strokeWidth={sw} />
        <path
          d="M114 42C114 42 74 92 74 122C74 144.091 91.9086 162 114 162C136.091 162 154 144.091 154 122C154 92 114 42 114 42Z"
          fill={rose}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <rect x="108" y="106" width="12" height="34" rx="3" fill="#FFFFFF" />
        <rect x="97" y="117" width="34" height="12" rx="3" fill="#FFFFFF" />
      </svg>
    );
  }

  if (variant === 'protection') {
    return (
      <svg viewBox="0 0 260 200" fill="none" className={className} aria-hidden="true">
        <rect x="16" y="16" width="228" height="168" rx={32} fill={tintViolet} stroke={stroke} strokeWidth={sw} />
        <path
          d="M130 36L190 60V108C190 140 164 162 130 172C96 162 70 140 70 108V60L130 36Z"
          fill={secondary}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
        <path
          d="M108 104L124 120L156 86"
          stroke="#FFFFFF"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="54" cy="54" r="14" fill={orange} stroke={stroke} strokeWidth={sw} />
      </svg>
    );
  }

  if (variant === 'studio') {
    return (
      <svg viewBox="0 0 280 200" fill="none" className={className} aria-hidden="true">
        <rect x="16" y="20" width="160" height="156" rx={26} fill={tintTurquoise} stroke={stroke} strokeWidth={sw} />
        <rect x="128" y="42" width="136" height="134" rx={26} fill={yellow} stroke={stroke} strokeWidth={sw} />
        <rect x="40" y="48" width="90" height="16" rx="8" fill={primary} />
        <rect x="40" y="76" width="66" height="12" rx="6" fill={stroke} opacity="0.25" />
        <rect x="150" y="70" width="92" height="34" rx="10" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
        <circle cx="170" cy="87" r="7" fill={rose} />
        <rect x="186" y="83" width="42" height="8" rx="4" fill={stroke} opacity="0.3" />
        <rect x="150" y="116" width="92" height="34" rx="10" fill={orange} stroke={stroke} strokeWidth={sw} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 200" fill="none" className={className} aria-hidden="true">
      <rect x="16" y="20" width="228" height="160" rx={30} fill={tintYellow} stroke={stroke} strokeWidth={sw} />
      <rect x="40" y="44" width="108" height="112" rx="14" fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />
      <rect x="56" y="64" width="76" height="12" rx="6" fill={primary} />
      <rect x="56" y="88" width="64" height="10" rx="5" fill={stroke} opacity="0.22" />
      <rect x="56" y="108" width="52" height="10" rx="5" fill={stroke} opacity="0.22" />
      <circle cx="188" cy="94" r="34" fill={secondary} stroke={stroke} strokeWidth={sw} />
      <polygon points="180,80 204,94 180,108" fill="#FFFFFF" />
    </svg>
  );
};

