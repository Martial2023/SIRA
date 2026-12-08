import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps, type Variants } from 'motion/react';
import { motionTokens } from '../../theme/theme';

/**
 * Primitives d'animation Care4All (rapport §17.6).
 * - Uniquement transform + opacity (aucune propriété qui provoque un recalcul de mise en page).
 * - `prefers-reduced-motion` : aucun état de départ (contenu affiché directement) ; en complément,
 *   <MotionConfig reducedMotion="user"> (App.tsx) supprime les déplacements restants.
 * - Révélations déclenchées une seule fois, dès que 10 % du bloc entre dans la fenêtre.
 */

const { ease, base, fast } = motionTokens;
const REVEAL_DURATION = 0.6;
const VIEWPORT = { once: true, amount: 0.1 } as const;

interface RevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  /** Décalage vertical de départ (px) */
  y?: number;
}

/** Apparition d'un bloc à l'entrée dans la fenêtre. */
export const Reveal: React.FC<RevealProps> = ({ delay = 0, y = 32, children, ...rest }) => {
  const reduce = useReducedMotion();
  return (
  <motion.div
    initial={reduce ? false : { opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={VIEWPORT}
    transition={{ duration: REVEAL_DURATION, ease, delay }}
    {...rest}
  >
    {children}
  </motion.div>
  );
};

const staggerParent: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 28, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease } },
};

/** Conteneur dont les enfants `StaggerItem` apparaissent en cascade. */
export const Stagger: React.FC<HTMLMotionProps<'div'>> = ({ children, ...rest }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div variants={staggerParent} initial={reduce ? 'visible' : 'hidden'} whileInView="visible" viewport={VIEWPORT} {...rest}>
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({ children, ...rest }) => (
  <motion.div variants={staggerItem} {...rest}>
    {children}
  </motion.div>
);

/** Micro-interaction des boutons : soulèvement au survol, pression au clic. */
export const pressable = {
  whileHover: { y: -2, scale: 1.02 },
  whileTap: { y: 0, scale: 0.96 },
  transition: { duration: fast, ease },
} as const;

/**
 * Soulèvement des cartes au survol. Les enfants peuvent réagir avec la variante `hover`
 * (voir `iconHover`).
 */
export const liftable = {
  initial: 'rest',
  animate: 'rest',
  whileHover: 'hover',
  variants: { rest: { y: 0 }, hover: { y: -6 } },
  transition: { duration: base, ease },
} as const;

/** Icône qui s'anime lorsque la carte parente (`liftable`) est survolée. */
export const iconHover: Variants = {
  rest: { rotate: 0, scale: 1 },
  hover: { rotate: -8, scale: 1.15, transition: { type: 'spring', stiffness: 400, damping: 12 } },
};
