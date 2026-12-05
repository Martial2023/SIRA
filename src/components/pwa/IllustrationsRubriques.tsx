import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { motionTokens } from '../../theme/theme';

/**
 * Illustrations éditoriales des rubriques (style Care4All : aplats de la palette, trait #25232B, formes arrondies).
 * Aucun personnage : objets et pictogrammes uniquement. Chaque forme entre en scène une seule fois.
 */
const T = '#25232B';
const W = 2.5;

function usePop() {
  const reduce = useReducedMotion();
  return (delai: number, depuis: { y?: number; x?: number; scale?: number; rotate?: number } = { scale: 0.6 }) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, ...depuis },
          animate: { opacity: 1, y: 0, x: 0, scale: 1, rotate: 0 },
          transition: { duration: 0.55, ease: motionTokens.ease, delay: delai },
          style: { transformBox: 'fill-box' as const, transformOrigin: 'center' },
        };
}

export type RubriqueIllustree = 'conseils' | 'campagnes' | 'annuaire' | 'lives' | 'communaute';

export const IllustrationRubrique: React.FC<{ rubrique: RubriqueIllustree; className?: string }> = ({ rubrique, className = 'w-full h-auto' }) => {
  const pop = usePop();
  switch (rubrique) {
    case 'conseils':
      return (
        <svg viewBox="0 0 240 200" className={className} fill="none" aria-hidden="true">
          <motion.circle {...pop(0.05, { scale: 0 })} cx="188" cy="46" r="26" fill="#FFFFFF" stroke={T} strokeWidth={W} />
          <motion.path {...pop(0.15, { y: 18 })} d="M30 70c30-14 60-14 90 0v100c-30-14-60-14-90 0z" fill="#FFFFFF" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.path {...pop(0.22, { y: 18 })} d="M120 70c30-14 60-14 90 0v100c-30-14-60-14-90 0z" fill="#F2ECFA" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.g {...pop(0.35, { x: -10 })}>
            {[92, 108, 124].map((y) => <rect key={y} x="46" y={y} width={y === 124 ? 40 : 58} height="7" rx="3.5" fill={T} opacity="0.2" />)}
            <rect x="136" y="92" width="58" height="9" rx="4.5" fill="#673AB7" />
            <rect x="136" y="110" width="44" height="7" rx="3.5" fill={T} opacity="0.2" />
          </motion.g>
          <motion.g {...pop(0.5, { scale: 0, rotate: -20 })}>
            <path d="M188 30a12 12 0 0 1 7 22v6h-14v-6a12 12 0 0 1 7-22z" fill="#F5C84B" stroke={T} strokeWidth={W} strokeLinejoin="round" />
            <rect x="182" y="60" width="12" height="5" rx="2" fill={T} />
          </motion.g>
          <motion.path {...pop(0.6, { scale: 0 })} d="M58 40c-5-6-14-4-15 3-1 5 4 9 15 16 11-7 16-11 15-16-1-7-10-9-15-3z" fill="#E94E91" stroke={T} strokeWidth={W} strokeLinejoin="round" />
        </svg>
      );
    case 'campagnes':
      return (
        <svg viewBox="0 0 240 200" className={className} fill="none" aria-hidden="true">
          <motion.rect {...pop(0.1, { y: 20 })} x="40" y="40" width="130" height="120" rx="20" fill="#FFFFFF" stroke={T} strokeWidth={W} />
          <motion.path {...pop(0.15, { y: 20 })} d="M40 60a20 20 0 0 1 20-20h90a20 20 0 0 1 20 20v12H40z" fill="#16B5B5" stroke={T} strokeWidth={W} />
          <motion.g {...pop(0.3, { scale: 0.8 })}>
            {[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => (
              <rect key={`${c}${r}`} x={56 + c * 26} y={86 + r * 22} width="16" height="12" rx="4" fill={c === 2 && r === 1 ? '#E94E91' : T} opacity={c === 2 && r === 1 ? 1 : 0.18} />
            )))}
          </motion.g>
          <motion.g {...pop(0.45, { y: -24 })}>
            <path d="M190 64c-14 0-24 10-24 23 0 17 24 41 24 41s24-24 24-41c0-13-10-23-24-23z" fill="#673AB7" stroke={T} strokeWidth={W} strokeLinejoin="round" />
            <circle cx="190" cy="87" r="8" fill="#FFFFFF" />
          </motion.g>
          <motion.path {...pop(0.6, { x: -20 })} d="M150 150l34-14v40l-34-14z" fill="#F39924" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.rect {...pop(0.6, { x: -20 })} x="136" y="150" width="16" height="12" rx="3" fill="#F39924" stroke={T} strokeWidth={W} />
        </svg>
      );
    case 'annuaire':
      return (
        <svg viewBox="0 0 240 200" className={className} fill="none" aria-hidden="true">
          <motion.rect {...pop(0.1, { y: 24 })} x="70" y="56" width="100" height="110" rx="14" fill="#FFFFFF" stroke={T} strokeWidth={W} />
          <motion.path {...pop(0.15, { y: 24 })} d="M62 66l58-30 58 30z" fill="#F2ECFA" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.g {...pop(0.3, { scale: 0 })}>
            <rect x="111" y="74" width="18" height="40" rx="4" fill="#E94E91" />
            <rect x="100" y="85" width="40" height="18" rx="4" fill="#E94E91" />
          </motion.g>
          <motion.rect {...pop(0.35, { y: 10 })} x="106" y="128" width="28" height="38" rx="6" fill="#16B5B5" stroke={T} strokeWidth={W} />
          <motion.g {...pop(0.5, { x: -16 })}>
            <circle cx="40" cy="96" r="16" fill="#F5C84B" stroke={T} strokeWidth={W} />
            <path d="M16 150c0-16 11-26 24-26s24 10 24 26" fill="#F5C84B" stroke={T} strokeWidth={W} />
          </motion.g>
          <motion.g {...pop(0.6, { x: 16 })}>
            <circle cx="200" cy="96" r="16" fill="#16B5B5" stroke={T} strokeWidth={W} />
            <path d="M176 150c0-16 11-26 24-26s24 10 24 26" fill="#16B5B5" stroke={T} strokeWidth={W} />
          </motion.g>
        </svg>
      );
    case 'lives':
      return (
        <svg viewBox="0 0 240 200" className={className} fill="none" aria-hidden="true">
          <motion.rect {...pop(0.1, { y: 20 })} x="30" y="40" width="150" height="104" rx="18" fill="#FFFFFF" stroke={T} strokeWidth={W} />
          <motion.rect {...pop(0.15, { y: 20 })} x="78" y="148" width="54" height="10" rx="5" fill={T} />
          <motion.path {...pop(0.3, { scale: 0 })} d="M92 70l42 22-42 22z" fill="#673AB7" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.g {...pop(0.45, { scale: 0 })}>
            <rect x="42" y="52" width="46" height="20" rx="10" fill="#E94E91" />
            <circle cx="54" cy="62" r="4" fill="#FFFFFF" />
            <rect x="62" y="59" width="18" height="6" rx="3" fill="#FFFFFF" />
          </motion.g>
          <motion.g {...pop(0.55, { x: 20 })}>
            <path d="M168 96h44a12 12 0 0 1 12 12v22a12 12 0 0 1-12 12h-24l-14 12v-12h-6a12 12 0 0 1-12-12v-22a12 12 0 0 1 12-12z" fill="#F5C84B" stroke={T} strokeWidth={W} strokeLinejoin="round" />
            <rect x="170" y="110" width="40" height="6" rx="3" fill={T} opacity="0.3" />
            <rect x="170" y="122" width="28" height="6" rx="3" fill={T} opacity="0.3" />
          </motion.g>
        </svg>
      );
    case 'communaute':
      return (
        <svg viewBox="0 0 240 200" className={className} fill="none" aria-hidden="true">
          <motion.path {...pop(0.1, { x: -20 })} d="M38 44h104a18 18 0 0 1 18 18v40a18 18 0 0 1-18 18H82l-24 20v-20H38a18 18 0 0 1-18-18V62a18 18 0 0 1 18-18z" fill="#FFFFFF" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.g {...pop(0.25, { x: -10 })}>
            <rect x="38" y="64" width="86" height="8" rx="4" fill="#673AB7" />
            <rect x="38" y="82" width="64" height="7" rx="3.5" fill={T} opacity="0.2" />
            <rect x="38" y="98" width="74" height="7" rx="3.5" fill={T} opacity="0.2" />
          </motion.g>
          <motion.path {...pop(0.4, { x: 20 })} d="M118 108h84a16 16 0 0 1 16 16v30a16 16 0 0 1-16 16h-8v18l-20-18h-56a16 16 0 0 1-16-16v-30a16 16 0 0 1 16-16z" fill="#16B5B5" stroke={T} strokeWidth={W} strokeLinejoin="round" />
          <motion.g {...pop(0.55, { scale: 0 })}>
            {[136, 156, 176].map((x) => <circle key={x} cx={x} cy="140" r="6" fill="#FFFFFF" />)}
          </motion.g>
          <motion.path {...pop(0.65, { scale: 0, rotate: 20 })} d="M196 40c-6-7-17-5-18 3-1 6 5 11 18 19 13-8 19-13 18-19-1-8-12-10-18-3z" fill="#E94E91" stroke={T} strokeWidth={W} strokeLinejoin="round" />
        </svg>
      );
  }
};
