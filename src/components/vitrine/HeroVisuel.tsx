import React, { useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react';
import { motionTokens } from '../../theme/theme';

const { ease } = motionTokens;
const DOSSIER = '/assets/vitrine/hero';

/**
 * Bulles et éclat isolés du visuel officiel du Hero (1536 × 1024 px).
 * Positions et largeurs en % du visuel : superposés à la photographie, ils reconstituent exactement l'image d'origine.
 * `profondeur` : amplitude (px) du léger effet de profondeur au pointeur ; `flotte` : mouvement lent et discret.
 */
const BULLES = [
  { id: 'eclat', left: 17.77, top: 4.3, width: 11.13, delai: 0.42, origine: '80% 100%', profondeur: 4 },
  { id: 'bouclier', left: 5.99, top: 22.56, width: 16.8, delai: 0.3, origine: '85% 95%', profondeur: 8, flotte: 0 },
  { id: 'goutte', left: 1.89, top: 47.36, width: 14.19, delai: 0.38, origine: '90% 95%', profondeur: 6 },
  { id: 'coeur', left: 68.95, top: 24.41, width: 19.08, delai: 0.32, origine: '5% 75%', profondeur: 9, flotte: 1.6 },
  { id: 'calendrier', left: 70.12, top: 52.64, width: 19.99, delai: 0.4, origine: '5% 60%', profondeur: 6 },
  { id: 'communaute', left: 72.59, top: 72.36, width: 19.99, delai: 0.48, origine: '5% 25%', profondeur: 7, flotte: 3.2 },
] as const;

const Bulle: React.FC<{
  b: (typeof BULLES)[number];
  px: MotionValue<number>;
  py: MotionValue<number>;
  anime: boolean;
}> = ({ b, px, py, anime }) => {
  const x = useTransform(px, (v) => v * b.profondeur);
  const y = useTransform(py, (v) => v * b.profondeur);
  const flotte = 'flotte' in b ? b.flotte : undefined;
  return (
    <motion.div
      className="absolute pointer-events-none"
      style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, x, y }}
    >
      <motion.img
        src={`${DOSSIER}/bulle-${b.id}.webp`}
        alt=""
        draggable={false}
        className="block w-full h-auto select-none"
        style={{ transformOrigin: b.origine }}
        initial={anime ? { opacity: 0, scale: 0.8 } : false}
        animate={
          anime && flotte !== undefined
            ? { opacity: 1, scale: 1, y: [0, -5, 0] }
            : { opacity: 1, scale: 1 }
        }
        transition={
          anime
            ? {
                opacity: { duration: 0.22, delay: b.delai, ease },
                scale: { type: 'spring', stiffness: 320, damping: 20, delay: b.delai },
                // Flottement très lent, sur trois bulles seulement, après l'entrée
                y: { duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: b.delai + 1.2 + (flotte ?? 0) },
              }
            : { duration: 0 }
        }
      />
    </motion.div>
  );
};

/**
 * Visuel du Hero : photographie détourée (jeune femme consultant son téléphone, fond violet organique, formes colorées)
 * et bulles santé (prévention, don de sang, cœur, calendrier, communauté) en calques séparés.
 * Entrée : la photographie se révèle depuis le centre, puis les bulles apparaissent l'une après l'autre.
 * Au pointeur (ordinateur), les bulles se décalent de quelques pixels (profondeur) ; le personnage ne bouge pas.
 */
export const HeroVisuel: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();
  const anime = !reduce;
  const zone = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const px = useSpring(mx, { stiffness: 60, damping: 18 });
  const py = useSpring(my, { stiffness: 60, damping: 18 });

  const suivre = (e: React.PointerEvent) => {
    if (!anime || e.pointerType !== 'mouse' || !zone.current) return;
    const r = zone.current.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
  };
  const recentrer = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div
      ref={zone}
      onPointerMove={suivre}
      onPointerLeave={recentrer}
      className={`relative w-full aspect-[1536/1024] ${className}`}
    >
      <motion.img
        src={`${DOSSIER}/photo.webp`}
        srcSet={`${DOSSIER}/photo-800.webp 800w, ${DOSSIER}/photo.webp 1536w`}
        sizes="(min-width: 1024px) 52vw, 100vw"
        width={1536}
        height={1024}
        alt="Jeune femme souriante qui consulte son téléphone, entourée de pictogrammes santé : prévention, don de sang, cœur, calendrier et communauté."
        fetchPriority="high"
        decoding="async"
        draggable={false}
        className="absolute inset-0 w-full h-full select-none"
        initial={anime ? { opacity: 0, y: 14, clipPath: 'circle(22% at 50% 55%)' } : false}
        animate={{ opacity: 1, y: 0, clipPath: 'circle(80% at 50% 55%)' }}
        transition={{ duration: 0.75, ease, delay: 0.12, opacity: { duration: 0.35, ease, delay: 0.12 } }}
      />
      {BULLES.map((b) => (
        <Bulle key={b.id} b={b} px={px} py={py} anime={anime} />
      ))}
    </div>
  );
};
