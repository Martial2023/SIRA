import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { PwaTabId } from '../../types/care4all';
import { IllustrationRubrique, RubriqueIllustree } from './IllustrationsRubriques';
import { ORDRE_THEMES } from '../../theme/themes-sante';
import { motionTokens } from '../../theme/theme';

const { ease } = motionTokens;

interface Rubrique {
  id: RubriqueIllustree;
  tab: PwaTabId;
  titre: string;
  accroche: string;
  repere: string;
  /** Rubrique dont le contenu arrive dans un prochain lot */
  enPreparation?: boolean;
  fond: string;
  encre: string;
  /** Placement dans la grille bureau (12 colonnes) */
  grille: string;
}

/**
 * Couleurs = familles sémantiques : jaune « Comprendre », turquoise « Se soigner » (aplat puis menthe),
 * orange « Participer » (aplat puis pêche).
 */
const RUBRIQUES: Rubrique[] = [
  { id: 'conseils', tab: 'apprendre', titre: 'Santé & Conseils', accroche: 'Comprendre sa santé, sans tabou.', repere: `${ORDRE_THEMES.length} thèmes`, fond: '#F5C84B', encre: '#25232B', grille: 'lg:col-span-7 lg:row-span-2' },
  { id: 'campagnes', tab: 'activites', titre: 'Campagnes & Soins', accroche: 'Dépistages, dons de sang et consultations près de vous.', repere: 'Près de chez vous', fond: '#16B5B5', encre: '#25232B', grille: 'lg:col-span-5' },
  { id: 'annuaire', tab: 'annuaire', titre: 'Annuaire Santé', accroche: 'ONG, experts et structures sanitaires vérifiés.', repere: '3 types d’acteurs', fond: '#DDF5F2', encre: '#25232B', grille: 'lg:col-span-5' },
  { id: 'lives', tab: 'lives', titre: 'Lives & Vidéos', accroche: 'Des lives et replays avec des acteurs de santé.', repere: 'En préparation', enPreparation: true, fond: '#F39924', encre: '#25232B', grille: 'lg:col-span-6' },
  { id: 'communaute', tab: 'communaute', titre: 'Communauté', accroche: 'Questions et échanges, dans le respect de chacun.', repere: 'En préparation', enPreparation: true, fond: '#FFF0DA', encre: '#25232B', grille: 'lg:col-span-6' },
];

export const PwaExplorer: React.FC<{ onChangeTab: (t: PwaTabId) => void }> = ({ onChangeTab }) => {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-6 lg:space-y-8">
      <header className="max-w-2xl">
        <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#673AB7]">Explorer</p>
        <h1 className="mt-2 font-display font-extrabold text-[2.25rem] sm:text-[2.75rem] lg:text-[3.25rem] leading-[1.02] tracking-[-0.035em] [text-wrap:balance]">
          Tout Care4All, <span className="italic font-bold text-[#673AB7]">en un coup d’œil.</span>
        </h1>
        <p className="mt-3 text-base sm:text-lg text-[#625C6B]">Choisissez une rubrique pour vous informer, agir ou échanger.</p>
      </header>

      <motion.ul
        aria-label="Rubriques de Care4All"
        initial={reduce ? 'visible' : 'hidden'}
        animate="visible"
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } } }}
        className="flex flex-col lg:grid lg:grid-cols-12 lg:auto-rows-[minmax(15rem,auto)] gap-0 lg:gap-5"
      >
        {RUBRIQUES.map((r, i) => {
          const grande = r.id === 'conseils';
          return (
            <motion.li
              key={r.id}
              variants={{
                hidden: { opacity: 0, y: 48, rotate: i % 2 ? 1.5 : -1.5 },
                visible: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.6, ease } },
              }}
              // Mobile : « tickets » qui se chevauchent légèrement ; bureau : grille éditoriale
              className={`relative ${i > 0 ? '-mt-6 lg:mt-0' : ''} ${r.grille}`}
              style={{ zIndex: i + 1 }}
            >
              <motion.button
                type="button"
                onClick={() => onChangeTab(r.tab)}
                initial="repos"
                animate="repos"
                whileHover="survol"
                whileTap={{ scale: 0.985 }}
                variants={{ repos: { y: 0 }, survol: { y: -6 } }}
                transition={{ duration: 0.25, ease }}
                aria-label={`${r.titre} — ${r.accroche}${r.enPreparation ? ' (en préparation)' : ''}`}
                className={`group relative w-full h-full overflow-hidden text-left rounded-[2rem] px-6 pt-6 ${i < RUBRIQUES.length - 1 ? 'pb-12 lg:pb-6' : 'pb-6'} flex flex-col gap-3 shadow-[0_-10px_30px_-24px_rgba(37,35,43,0.55)] lg:shadow-none`}
                style={{ backgroundColor: r.fond, color: r.encre }}
              >
                {/* Forme organique d'arrière-plan */}
                <span
                  aria-hidden="true"
                  className={`absolute pointer-events-none bg-white/35 ${grande ? 'w-80 h-80 -right-16 -bottom-24 lg:w-[30rem] lg:h-[30rem] lg:-right-24 lg:-bottom-40' : 'w-56 h-56 -right-16 -bottom-20'}`}
                  style={{ borderRadius: '58% 42% 55% 45% / 46% 56% 44% 54%' }}
                />
                {/* Texte : toute la largeur, pour des titres lisibles même à 320 px */}
                <span className="relative z-10 block">
                  <span className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-sm tabular-nums opacity-70">0{i + 1}</span>
                    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8125rem] font-bold ${r.enPreparation ? 'bg-[#25232B] text-white' : 'bg-white/80'}`}>{r.repere}</span>
                  </span>
                  <span className={`mt-3 block font-display font-extrabold leading-[1.02] tracking-[-0.03em] [text-wrap:balance] ${grande ? 'text-[2rem] sm:text-[2.5rem] lg:text-[3.25rem]' : 'text-[1.75rem] sm:text-[2rem]'}`}>
                    {r.titre}
                  </span>
                  <span className={`mt-2 block leading-snug ${grande ? 'text-base sm:text-lg max-w-md' : 'text-[0.9375rem] max-w-sm'}`}>{r.accroche}</span>
                </span>
                {/* Bas de carte : flèche d'ouverture et illustration */}
                <span className="relative z-10 mt-auto flex items-end justify-between gap-4">
                  <span className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-[#25232B] text-white transition-transform duration-200 group-hover:rotate-45" aria-hidden="true">
                    <ArrowUpRight className="w-5 h-5" />
                  </span>
                  <motion.span
                    variants={{ repos: { rotate: 0, scale: 1 }, survol: { rotate: -4, scale: 1.05 } }}
                    transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                    className={`shrink-0 ${grande ? 'w-40 sm:w-48 lg:w-[22rem] lg:-mb-2' : 'w-32 sm:w-40'}`}
                  >
                    <IllustrationRubrique rubrique={r.id} />
                  </motion.span>
                </span>
              </motion.button>
            </motion.li>
          );
        })}
      </motion.ul>
    </div>
  );
};
