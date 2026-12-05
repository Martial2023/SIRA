import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, BookMarked, Lightbulb, RotateCcw, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useContenu } from '../../../api/contenus';
import { DEMO_BIBLIOTHEQUE } from '../../../data/demo-contenus';
import { THEMES_SANTE } from '../../../theme/themes-sante';
import { EtatVide, Modale, Squelette } from '../../ui';
import { BandeauFiabilite, IllustrationTheme } from './communs';
import { motionTokens } from '../../../theme/theme';

const { ease } = motionTokens;

/**
 * Lecteur de capsules façon « stories » :
 * barres de progression, navigation (boutons, flèches du clavier, balayage, zones tactiles), sources consultables,
 * écran de fin. Pas de défilement automatique : chacun lit à son rythme.
 */
export const LecteurCapsule: React.FC<{ slug: string }> = ({ slug }) => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const etat = useContenu(slug, DEMO_BIBLIOTHEQUE);
  const [[index, sens], setIndex] = useState<[number, number]>([0, 0]);
  const [sources, setSources] = useState(false);
  const panneau = useRef<HTMLDivElement>(null);
  // Valeur toujours à jour, même pendant la propagation d'un même événement clavier
  const sourcesOuvertes = useRef(false);
  sourcesOuvertes.current = sources;

  const total = etat.etat === 'pret' ? etat.donnees.diapositives?.length ?? 0 : 0;
  const fin = index >= total; // écran de fin après la dernière diapositive
  const fermer = useCallback(() => navigate(`/app/sante-conseils/${slug}`), [navigate, slug]);
  const aller = useCallback(
    (n: number) => {
      if (n < 0 || n > total) return;
      setIndex([n, n > index ? 1 : -1]);
    },
    [index, total]
  );

  // Clavier : flèches pour naviguer, Échap pour quitter (sauf si la fenêtre des sources est ouverte)
  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      // Touche déjà traitée par la fenêtre des sources, ou fenêtre ouverte : le lecteur ne réagit pas
      if (e.defaultPrevented || sourcesOuvertes.current) return;
      if (e.key === 'ArrowRight') aller(index + 1);
      if (e.key === 'ArrowLeft') aller(index - 1);
      if (e.key === 'Escape') fermer();
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [aller, fermer, index, sources]);

  // Le focus va au lecteur à l'ouverture ; la page derrière ne défile pas
  useEffect(() => {
    panneau.current?.focus();
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = avant;
    };
  }, []);

  const conteneur = (enfants: React.ReactNode, fond = '#FAF6EE') => (
    <div ref={panneau} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Lecteur de capsule" className="fixed inset-0 z-50 flex flex-col outline-none" style={{ backgroundColor: fond }}>
      {enfants}
    </div>
  );

  if (etat.etat === 'chargement') return conteneur(<div className="m-auto w-72 space-y-3"><Squelette className="h-56" /><Squelette className="h-5 w-2/3" /></div>);
  if (etat.etat !== 'pret' || !etat.donnees.diapositives?.length)
    return conteneur(
      <div className="m-auto max-w-md p-6">
        <EtatVide titre="Capsule indisponible" message="Cette capsule n’existe pas ou n’est plus publiée." icone={<BookMarked className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />} action={{ libelle: 'Retour à la bibliothèque', onClick: () => navigate('/app/sante-conseils') }} />
      </div>
    );

  const c = etat.donnees;
  const t = THEMES_SANTE[c.themeId];
  const diapos = c.diapositives!;
  const d = diapos[Math.min(index, diapos.length - 1)];

  return conteneur(
    <>
      {/* Barres de progression */}
      <div className="px-4 pt-[max(0.75rem,env(safe-area-inset-top))] max-w-2xl w-full mx-auto">
        <div role="progressbar" aria-label="Progression de la capsule" aria-valuemin={1} aria-valuemax={total} aria-valuenow={Math.min(index + 1, total)} className="flex gap-1.5">
          {diapos.map((x, i) => (
            <span key={x.titre} className="h-1.5 flex-1 rounded-full bg-[#25232B]/15 overflow-hidden">
              <motion.span
                className="block h-full rounded-full bg-[#25232B] origin-left"
                initial={false}
                animate={{ scaleX: i < index || fin ? 1 : i === index ? 1 : 0 }}
                transition={i === index && !fin && !reduce ? { duration: 0.6, ease } : { duration: 0.2 }}
              />
            </span>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="min-w-0 flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white shrink-0"><t.icone className="w-5 h-5" aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block text-[0.8125rem] font-bold uppercase tracking-wider text-[#625C6B]">{t.court}</span>
              <span className="block font-display font-bold text-sm truncate">{c.titre}</span>
            </span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setSources(true)} className="inline-flex items-center gap-1.5 px-3 rounded-2xl bg-white text-sm font-bold">
              <BookMarked className="w-4 h-4" aria-hidden="true" /> Sources
            </button>
            <button type="button" onClick={fermer} aria-label="Fermer la capsule" className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#25232B] text-white">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>

      {/* Diapositive : zones tactiles gauche / droite + balayage */}
      <div className="relative flex-1 min-h-0 max-w-2xl w-full mx-auto px-4">
        <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => aller(index - 1)} className="absolute left-0 inset-y-0 w-1/4 z-10 opacity-0" />
        <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => aller(index + 1)} className="absolute right-0 inset-y-0 w-1/4 z-10 opacity-0" />
        <AnimatePresence mode="wait" custom={sens} initial={false}>
          <motion.section
            key={fin ? 'fin' : index}
            custom={sens}
            variants={{
              entree: (s: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: s >= 0 ? 60 : -60, scale: 0.98 }),
              centre: { opacity: 1, x: 0, scale: 1 },
              sortie: (s: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: s >= 0 ? -60 : 60, scale: 0.98 }),
            }}
            initial="entree"
            animate="centre"
            exit="sortie"
            transition={{ duration: 0.35, ease }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) aller(index + 1);
              if (info.offset.x > 60) aller(index - 1);
            }}
            aria-live="polite"
            aria-roledescription="diapositive"
            aria-label={fin ? 'Fin de la capsule' : `Diapositive ${index + 1} sur ${total}`}
            className="h-full overflow-y-auto py-4 flex flex-col touch-pan-y"
          >
            {fin ? (
              <div className="my-auto rounded-[2rem] p-6 sm:p-8 text-center space-y-5" style={{ backgroundColor: t.fond }}>
                <p className="text-sm font-bold uppercase tracking-[0.12em]">Capsule terminée</p>
                <h2 className="font-display font-extrabold text-[2rem] leading-[1.05] tracking-[-0.03em]">Bravo, vous avez tout lu !</h2>
                <BandeauFiabilite c={c} demonstration={etat.demonstration} />
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <button type="button" onClick={() => aller(0)} className="inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-2xl bg-white font-bold">
                    <RotateCcw className="w-5 h-5" aria-hidden="true" /> Relire
                  </button>
                  <button type="button" onClick={() => navigate('/app/sante-conseils')} className="inline-flex items-center justify-center gap-2 min-h-[52px] px-5 rounded-2xl bg-[#673AB7] text-white font-bold">
                    Retour à la bibliothèque
                  </button>
                </div>
              </div>
            ) : (
              <div className="my-auto rounded-[2rem] overflow-hidden" style={{ backgroundColor: t.fond }}>
                <div className="px-10 pt-6 sm:pt-8">
                  <IllustrationTheme c={c} className="max-w-[11rem] sm:max-w-[13rem] mx-auto" />
                </div>
                <div className="p-6 sm:p-8 pt-2">
                  <p className="text-sm font-bold text-[#625C6B]">{index + 1} / {total}</p>
                  <h2 className="mt-1 font-display font-extrabold text-[1.75rem] sm:text-[2.125rem] leading-[1.08] tracking-[-0.025em] [text-wrap:balance]">{d.titre}</h2>
                  <p className="mt-3 text-lg leading-[1.65]">{d.texte}</p>
                  {d.aRetenir && (
                    <p className="mt-5 flex items-start gap-3 p-4 rounded-2xl bg-white text-[0.9375rem] font-semibold leading-relaxed">
                      <Lightbulb className="w-5 h-5 shrink-0 mt-0.5 text-[#673AB7]" aria-hidden="true" />
                      <span><span className="sr-only">À retenir : </span>{d.aRetenir}</span>
                    </p>
                  )}
                </div>
              </div>
            )}
          </motion.section>
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 max-w-2xl w-full mx-auto flex items-center justify-between gap-3">
        <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => aller(index - 1)} disabled={index === 0} className="inline-flex items-center gap-2 min-h-[52px] px-5 rounded-2xl bg-white font-bold disabled:opacity-40">
          <ArrowLeft className="w-5 h-5" aria-hidden="true" /> Précédent
        </motion.button>
        {!fin && (
          <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => aller(index + 1)} className="inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-[#25232B] text-white font-bold">
            {index === total - 1 ? 'Terminer' : 'Suivant'} <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        )}
      </div>

      <Modale ouverte={sources} onFermer={() => setSources(false)} titre="Sources et références">
        <ul className="space-y-3">
          {c.sources.map((s) => (
            <li key={s.titre} className="text-[0.9375rem]">
              {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#673AB7] underline">{s.titre}</a> : <span className="font-semibold">{s.titre}</span>}
              <span className="block text-sm text-[#625C6B]">{s.editeur}{s.annee ? `, ${s.annee}` : ''}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4"><BandeauFiabilite c={c} demonstration={etat.demonstration} /></div>
      </Modale>
    </>,
    t.fond === '#F2ECFA' ? '#FFFFFF' : '#FAF6EE'
  );
};
