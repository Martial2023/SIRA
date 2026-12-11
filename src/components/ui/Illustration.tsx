import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { CleIllustration, ILLUSTRATIONS } from '../../assets-registre';
import { motionTokens } from '../../theme/theme';

/**
 * Composition graphique originale (formes organiques + pictogrammes), utilisée tant que l'illustration
 * officielle n'est pas fournie. Aucun personnage n'est dessiné.
 */
export const CompositionPictos: React.FC<{
  principale: LucideIcon;
  satellites: [LucideIcon, LucideIcon];
  /** Couleur des pictogrammes et des pastilles satellites */
  accent: string;
  /** Couleur des pastilles satellites */
  pastilles: [string, string];
}> = ({ principale: Principale, satellites: [S1, S2], accent, pastilles }) => {
  const reduce = useReducedMotion();
  const entree = (delay: number) => (reduce ? {} : { initial: { opacity: 0, scale: 0.6 }, animate: { opacity: 1, scale: 1 }, transition: { duration: 0.55, ease: motionTokens.ease, delay } });
  return (
    <div className="relative w-full aspect-square max-w-[22rem] mx-auto" aria-hidden="true">
      {/* Forme organique principale */}
      <motion.div {...entree(0.05)} className="absolute inset-[12%] bg-white shadow-[0_24px_50px_-28px_rgba(37,35,43,0.45)]" style={{ borderRadius: '58% 42% 55% 45% / 46% 56% 44% 54%' }} />
      <motion.div {...entree(0.2)} className="absolute inset-0 flex items-center justify-center">
        <Principale className="w-[34%] h-[34%]" strokeWidth={1.5} style={{ color: accent }} />
      </motion.div>
      {/* Pastilles satellites */}
      <motion.div {...entree(0.35)} className="absolute left-[2%] top-[10%] w-[30%] aspect-square rounded-full flex items-center justify-center border-4 border-white" style={{ backgroundColor: pastilles[0] }}>
        <S1 className="w-[42%] h-[42%] text-[#25232B]" strokeWidth={1.75} />
      </motion.div>
      <motion.div {...entree(0.45)} className="absolute right-[0%] bottom-[8%] w-[34%] aspect-square rounded-[38%] flex items-center justify-center border-4 border-white" style={{ backgroundColor: pastilles[1] }}>
        <S2 className="w-[42%] h-[42%] text-[#25232B]" strokeWidth={1.75} />
      </motion.div>
      {/* Rayons et points rythmiques */}
      <motion.svg {...entree(0.55)} viewBox="0 0 60 60" className="absolute right-[8%] top-[4%] w-[16%]">
        {[[30, 6, 30, 18], [44, 12, 38, 22], [52, 28, 41, 31]].map(([a, b, c, d]) => (
          <line key={a + b} x1={a} y1={b} x2={c} y2={d} stroke="#F5C84B" strokeWidth="5" strokeLinecap="round" />
        ))}
      </motion.svg>
      <motion.svg {...entree(0.6)} viewBox="0 0 40 24" className="absolute left-[8%] bottom-[6%] w-[16%]">
        {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={4 + c * 10} cy={4 + r * 8} r="2.2" fill="#25232B" opacity="0.35" />))}
      </motion.svg>
    </div>
  );
};

/**
 * Emplacement d'illustration : affiche l'illustration officielle si elle est déclarée dans le registre,
 * sinon la composition de remplacement. Le cadre garde la même proportion dans les deux cas.
 */
export const Illustration: React.FC<{ cle: CleIllustration; alt: string; remplacement: React.ReactNode; className?: string }> = ({
  cle,
  alt,
  remplacement,
  className = '',
}) => {
  const src = ILLUSTRATIONS[cle];
  return (
    <div className={`relative w-full aspect-square max-w-[22rem] mx-auto ${className}`}>
      {src ? (
        // Carte arrondie aux proportions de l'image : lisible sur tous les panneaux de couleur.
        <div className="absolute inset-0 flex items-center justify-center">
          <img
            src={src}
            alt={alt}
            decoding="async"
            className="max-w-full max-h-full w-auto h-auto rounded-[2rem] border-4 border-white bg-white shadow-[0_24px_50px_-24px_rgba(37,35,43,0.55)] object-contain"
          />
        </div>
      ) : (
        remplacement
      )}
    </div>
  );
};
