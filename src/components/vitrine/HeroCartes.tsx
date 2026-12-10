import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { motionTokens } from '../../theme/theme';

const { ease } = motionTokens;

/**
 * Bande des quatre cartes sous le Hero (maquette validée).
 * Illustrations extraites de la maquette ; chaque fond reprend exactement la teinte de la carte d'origine
 * pour que les bords fondus des illustrations soient invisibles.
 * Les trois premières cartes mènent à la section correspondante de la page ; « Échanger » présente
 * l'espace communautaire, encore en préparation, sans lien.
 */
const CARTES = [
  { id: 'apprendre', titre: 'Apprendre', texte: 'Des conseils santé simples et fiables', fond: '#F6EBFE', href: '#apprendre', l: 142, h: 114 },
  { id: 'participer', titre: 'Participer', texte: 'Aux campagnes près de vous', fond: '#E9F9FA', href: '#campagnes', l: 125, h: 108 },
  { id: 'aide', titre: 'Trouver de l’aide', texte: 'ONG, experts et structures de santé', fond: '#FEF4EA', href: '#studio', l: 158, h: 112 },
  { id: 'echanger', titre: 'Échanger', texte: 'Dans une communauté bienveillante', fond: '#FEE9F8', href: undefined, l: 156, h: 114 },
] as const;

export const HeroCartes: React.FC = () => {
  const reduce = useReducedMotion();
  return (
    <motion.ul
      aria-label="Ce que propose Care4All"
      initial={reduce ? 'visible' : 'hidden'}
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: 0.75 } } }}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-0 rounded-[1.75rem] lg:rounded-[2rem] bg-white p-2 sm:p-2.5 shadow-[0_18px_40px_-28px_rgba(37,35,43,0.35)] border border-[#F1E7E2]"
    >
      {CARTES.map((c, i) => {
        const contenu = (
          <>
            <img
              src={`/assets/vitrine/hero/carte-${c.id}.webp`}
              alt=""
              width={c.l}
              height={c.h}
              loading="lazy"
              decoding="async"
              className="shrink-0 w-[5rem] -mx-1.5 sm:w-[5.5rem] xl:w-[6.5rem] xl:-mx-2.5 h-auto"
              style={{ aspectRatio: `${c.l} / ${c.h}` }}
            />
            <span className="min-w-0">
              <span className="block font-display font-extrabold text-lg xl:text-xl leading-tight tracking-[-0.02em] text-[#25232B]">{c.titre}</span>
              <span className="block mt-0.5 text-[0.9375rem] xl:text-base leading-snug text-[#25232B]">{c.texte}</span>
            </span>
          </>
        );
        const classes =
          'h-full flex items-center gap-3 rounded-[1.375rem] lg:rounded-[1.5rem] px-3 py-2 xl:px-3.5 xl:py-2.5 border border-transparent transition-[border-color,box-shadow] duration-200';
        return (
          <motion.li
            key={c.id}
            variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease } } }}
            // Séparateur vertical entre les cartes (bureau), comme sur la maquette
            className={`relative min-w-0 lg:px-2.5 ${i > 0 ? 'lg:before:absolute lg:before:left-0 lg:before:top-1/2 lg:before:-translate-y-1/2 lg:before:h-[55%] lg:before:w-px lg:before:bg-[#E6DFD3]' : ''}`}
          >
            {c.href ? (
              <motion.a
                href={c.href}
                whileHover={reduce ? undefined : { y: -4 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.2, ease }}
                className={`${classes} hover:border-[rgba(103,58,183,0.25)] hover:shadow-[0_12px_24px_-18px_rgba(103,58,183,0.55)]`}
                style={{ backgroundColor: c.fond }}
              >
                {contenu}
              </motion.a>
            ) : (
              <div className={classes} style={{ backgroundColor: c.fond }}>
                {contenu}
              </div>
            )}
          </motion.li>
        );
      })}
    </motion.ul>
  );
};
