import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BRAND_SYMBOL_SRC } from '../brand/Care4AllBrand';

/**
 * Écran de lancement de la PWA : affiché uniquement pendant le téléchargement réel de l'application
 * (fallback de chargement), jamais prolongé artificiellement.
 */
export const EcranLancement: React.FC = () => {
  const reduce = useReducedMotion();
  return (
    <div role="status" aria-label="Chargement de Care4All" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAF6EE] overflow-hidden">
      {/* Composition graphique : formes en aplat aux couleurs de la marque */}
      <span aria-hidden="true" className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#F2ECFA]" />
      <span aria-hidden="true" className="absolute top-16 -right-10 w-24 h-24 rounded-[38%] bg-[#DDF5F2]" />
      <span aria-hidden="true" className="absolute -bottom-20 -right-12 w-64 h-64 rounded-full bg-[#FFF0DA]" />
      <span aria-hidden="true" className="absolute bottom-24 left-10 w-10 h-10 rounded-full bg-[#F5C84B]" />

      <motion.img
        src={BRAND_SYMBOL_SRC}
        alt=""
        width={512}
        height={512}
        initial={reduce ? false : { scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        className="relative w-24 h-24 object-contain"
      />
      <motion.p
        initial={reduce ? false : { y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.12 }}
        className="relative mt-4 font-display font-extrabold text-[2rem] tracking-[-0.03em] text-[#673AB7]"
      >
        Care<span className="text-[#16B5B5]">4</span>
        <span className="text-[#E94E91]">All</span>
      </motion.p>
      <motion.p
        initial={reduce ? false : { y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.22 }}
        className="relative mt-1 text-base text-[#625C6B]"
      >
        La santé plus proche de chacun
      </motion.p>
    </div>
  );
};
