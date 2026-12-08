import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, SearchX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FiltresBibliotheque, ThemeId, useBibliotheque } from '../../../api/contenus';
import { DEMO_BIBLIOTHEQUE } from '../../../data/demo-contenus';
import { ORDRE_THEMES, THEMES_SANTE } from '../../../theme/themes-sante';
import { BarreRecherche, Badge, EtatErreur, EtatVide, Onglets, SqueletteCarte } from '../../ui';
import { Stagger, StaggerItem } from '../../motion/primitives';
import { CarteContenu, useFavoris } from './communs';
import { motionTokens } from '../../../theme/theme';

const TYPES: { id: FiltresBibliotheque['type']; label: string }[] = [
  { id: 'tous', label: 'Tout' },
  { id: 'capsule', label: 'Capsules' },
  { id: 'article', label: 'Articles' },
  { id: 'video', label: 'Vidéos' },
];

/** Bibliothèque Santé & Conseils : recherche, thèmes, types, cartes illustrées. */
export const Bibliotheque: React.FC = () => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [filtres, setFiltres] = useState<FiltresBibliotheque>({ q: '', theme: 'tous', type: 'tous' });
  const etat = useBibliotheque(filtres, DEMO_BIBLIOTHEQUE);
  const favori = useFavoris();
  const filtresActifs = filtres.q.trim() !== '' || filtres.theme !== 'tous' || filtres.type !== 'tous';
  const reinitialiser = () => setFiltres({ q: '', theme: 'tous', type: 'tous' });

  return (
    <div className="space-y-7">
      <header className="relative overflow-hidden rounded-[2rem] bg-[#F5C84B] px-6 pt-7 pb-8 sm:px-8">
        <span aria-hidden="true" className="absolute -right-12 -top-16 w-56 h-56 bg-white/35" style={{ borderRadius: '58% 42% 55% 45% / 46% 56% 44% 54%' }} />
        <span aria-hidden="true" className="absolute right-10 bottom-6 w-10 h-10 rounded-full bg-[#673AB7]" />
        <p className="relative text-sm font-bold uppercase tracking-[0.12em]">Santé &amp; Conseils</p>
        <h1 className="relative mt-2 font-display font-extrabold text-[2.125rem] sm:text-[2.75rem] lg:text-[3.25rem] leading-[1.02] tracking-[-0.035em] max-w-2xl [text-wrap:balance]">
          Comprendre sa santé, <span className="italic font-bold">sans tabou.</span>
        </h1>
        <p className="relative mt-3 max-w-xl text-base sm:text-lg">Des capsules et des articles simples pour mieux connaître son corps et prévenir les risques.</p>
        <div className="relative mt-6 max-w-2xl">
          <BarreRecherche
            valeur={filtres.q}
            onChange={(q) => setFiltres((f) => ({ ...f, q }))}
            libelle="Rechercher un conseil de santé"
            placeholder="Rechercher : règles, paludisme, dépistage…"
          />
        </div>
      </header>

      {/* Thèmes : tuiles colorées défilantes */}
      <section aria-label="Thèmes">
        <ul className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 snap-x" role="group" aria-label="Filtrer par thème">
          {(['tous', ...ORDRE_THEMES] as const).map((id) => {
            const t = id === 'tous' ? null : THEMES_SANTE[id];
            const actif = filtres.theme === id;
            const Icone = t?.icone;
            return (
              <li key={id} className="snap-start shrink-0">
                <motion.button
                  type="button"
                  aria-pressed={actif}
                  onClick={() => setFiltres((f) => ({ ...f, theme: id as ThemeId | 'tous' }))}
                  whileTap={{ scale: 0.94 }}
                  className={`relative w-[6.75rem] h-[6.75rem] rounded-[1.5rem] p-3 flex flex-col justify-between text-left border-2 transition-colors ${actif ? 'border-[#25232B]' : 'border-transparent'}`}
                  style={{ backgroundColor: t ? t.fond : '#FFFFFF' }}
                >
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white">
                    {Icone ? <Icone className="w-5 h-5 text-[#25232B]" aria-hidden="true" /> : <span className="font-display font-extrabold text-sm">Tout</span>}
                  </span>
                  <span className="text-[0.8125rem] font-bold leading-tight">{t ? t.court : 'Tous les thèmes'}</span>
                  {actif && (
                    <motion.span layoutId="theme-actif" className="absolute -top-1.5 -right-1.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#25232B] text-white">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </motion.span>
                  )}
                </motion.button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Onglets libelle="Type de contenu" onglets={TYPES} actif={filtres.type} onChange={(type) => setFiltres((f) => ({ ...f, type }))} />
        <p aria-live="polite" className="text-sm font-semibold text-[#625C6B]">
          {etat.etat === 'pret' && `${etat.donnees.length} contenu${etat.donnees.length > 1 ? 's' : ''}`}
          {etat.etat === 'pret' && etat.demonstration && <Badge ton="orange" className="ml-2">Démonstration</Badge>}
        </p>
      </div>

      {etat.etat === 'chargement' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{[0, 1, 2].map((i) => <SqueletteCarte key={i} />)}</div>
      )}
      {etat.etat === 'erreur' && <EtatErreur message="Impossible de charger la bibliothèque. Vérifiez votre connexion puis réessayez." onReessayer={etat.reessayer} />}
      {etat.etat === 'pret' && etat.donnees.length === 0 && (
        <EtatVide
          titre={filtresActifs ? 'Aucun contenu ne correspond' : 'Aucun contenu publié pour l’instant'}
          message={filtresActifs ? 'Essayez un autre mot-clé ou un autre thème.' : 'Les fiches validées par des professionnels de santé apparaîtront ici.'}
          icone={<SearchX className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
          teinte="jaune"
          action={filtresActifs ? { libelle: 'Effacer les filtres', onClick: reinitialiser } : undefined}
        />
      )}
      {etat.etat === 'pret' && etat.donnees.length > 0 && (
        <Stagger key={JSON.stringify(filtres)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5" initial={reduce ? 'visible' : 'hidden'}>
          {etat.donnees.map((c, i) => {
            const grande = !filtresActifs && i === 0;
            return (
              <StaggerItem key={c.id} className={grande ? 'sm:col-span-2 lg:row-span-1' : ''}>
                <CarteContenu c={c} grande={grande} favori={favori} demonstration={etat.demonstration} onOuvrir={() => navigate(`/app/sante-conseils/${c.slug}`)} />
              </StaggerItem>
            );
          })}
        </Stagger>
      )}

      <p className="text-sm text-[#625C6B]">
        Ces contenus apportent des informations générales. Ils ne remplacent pas l’avis d’un professionnel de santé.
      </p>
    </div>
  );
};

export const transitionDouce = { duration: 0.35, ease: motionTokens.ease };
