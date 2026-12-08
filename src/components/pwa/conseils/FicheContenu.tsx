import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, BookOpen, Clock, ExternalLink, Layers, PlayCircle, RefreshCw, SearchX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useBibliotheque, useContenu } from '../../../api/contenus';
import { DEMO_BIBLIOTHEQUE } from '../../../data/demo-contenus';
import { THEMES_SANTE } from '../../../theme/themes-sante';
import { Bouton, EtatErreur, EtatVide, Squelette } from '../../ui';
import { BandeauFiabilite, BoutonFavori, CarteContenu, formatDate, IllustrationTheme, libelleType, useFavoris } from './communs';
import { motionTokens } from '../../../theme/theme';

const { ease } = motionTokens;

/** Fiche détaillée d'un contenu : en-tête illustré, fiabilité, lecture confortable, sources, contenus liés. */
export const FicheContenu: React.FC<{ slug: string }> = ({ slug }) => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const etat = useContenu(slug, DEMO_BIBLIOTHEQUE);
  const favori = useFavoris();
  const themeId = etat.etat === 'pret' ? etat.donnees.themeId : 'tous';
  const lies = useBibliotheque({ q: '', theme: themeId, type: 'tous' }, DEMO_BIBLIOTHEQUE);
  const retour = () => navigate('/app/sante-conseils');

  const BoutonRetour = (
    <button type="button" onClick={retour} className="inline-flex items-center gap-2 pr-3 rounded-xl font-semibold text-[0.9375rem]">
      <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white border border-[#E6DFD3]">
        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
      </span>
      Bibliothèque
    </button>
  );

  if (etat.etat === 'chargement')
    return (
      <div className="space-y-5" aria-busy="true">
        {BoutonRetour}
        <Squelette className="h-64 w-full" />
        <Squelette className="h-6 w-2/3" />
        <Squelette className="h-4 w-full" />
      </div>
    );
  if (etat.etat === 'erreur') return <div className="space-y-5">{BoutonRetour}<EtatErreur message="Impossible de charger ce contenu." onReessayer={etat.reessayer} /></div>;
  if (etat.etat === 'introuvable')
    return (
      <div className="space-y-5">
        {BoutonRetour}
        <EtatVide titre="Contenu introuvable" message="Ce contenu n’existe pas ou n’est plus publié." icone={<SearchX className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />} action={{ libelle: 'Retour à la bibliothèque', onClick: retour }} />
      </div>
    );

  const c = etat.donnees;
  const t = THEMES_SANTE[c.themeId];
  const autres = lies.etat === 'pret' ? lies.donnees.filter((x) => x.id !== c.id).slice(0, 3) : [];
  const TypeIcone = c.type === 'capsule' ? Layers : c.type === 'video' ? PlayCircle : BookOpen;

  return (
    <article className="space-y-8">
      {BoutonRetour}

      {/* En-tête illustré */}
      <motion.header
        initial={reduce ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease }}
        className="relative overflow-hidden rounded-[2rem] grid grid-cols-1 md:grid-cols-12 items-center"
        style={{ backgroundColor: t.fond }}
      >
        <div className="relative z-10 md:col-span-7 p-6 sm:p-8 lg:p-10 space-y-4">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.8125rem] font-bold"><t.icone className="w-4 h-4" aria-hidden="true" /> {t.label}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#25232B] text-white px-3 py-1 text-[0.8125rem] font-bold"><TypeIcone className="w-4 h-4" aria-hidden="true" /> {libelleType(c)}</span>
          </div>
          <h1 className="font-display font-extrabold text-[2rem] sm:text-[2.5rem] lg:text-[2.875rem] leading-[1.05] tracking-[-0.03em] [text-wrap:balance]">{c.titre}</h1>
          <p className="text-base sm:text-lg leading-relaxed max-w-xl">{c.resume}</p>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-[#625C6B]">
            <div className="inline-flex items-center gap-1"><Clock className="w-4 h-4" aria-hidden="true" /><dt className="sr-only">Durée</dt><dd>{c.duree} min de {c.type === 'video' ? 'vidéo' : 'lecture'}</dd></div>
            <div className="inline-flex items-center gap-1"><RefreshCw className="w-4 h-4" aria-hidden="true" /><dt className="sr-only">Mise à jour</dt><dd>Mis à jour le {formatDate(c.misAJourLe)}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-3 pt-1">
            {c.type === 'capsule' && c.diapositives?.length ? (
              <Bouton taille="lg" icone={<Layers className="w-5 h-5" />} onClick={() => navigate(`/app/sante-conseils/${c.slug}/lecture`)}>
                Lire la capsule
              </Bouton>
            ) : null}
            <BoutonFavori variante="large" actif={favori.estFavori(c.id)} chargement={favori.enCours === c.id} onClick={() => favori.basculer(c)} titre={c.titre} />
          </div>
        </div>
        <div className="relative md:col-span-5 px-10 pb-8 md:p-8">
          <IllustrationTheme c={c} className="max-w-[15rem] md:max-w-[18rem] mx-auto" />
        </div>
      </motion.header>

      <BandeauFiabilite c={c} demonstration={etat.demonstration} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="min-w-0 lg:col-span-8 space-y-8">
          {/* Corps : article (sections) ou aperçu des diapositives */}
          {c.sections?.map((s) => (
            <section key={s.titre} className="max-w-prose">
              <h2 className="font-display font-bold text-2xl tracking-[-0.02em]">{s.titre}</h2>
              {s.paragraphes.map((para) => (
                <p key={para.slice(0, 24)} className="mt-3 text-lg leading-[1.75] text-[#25232B]">{para}</p>
              ))}
            </section>
          ))}
          {c.diapositives && (
            <section aria-label="Au programme de la capsule">
              <h2 className="font-display font-bold text-2xl tracking-[-0.02em]">Au programme</h2>
              <ol className="mt-4 space-y-3">
                {c.diapositives.map((d, i) => (
                  <li key={d.titre} className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-[#E6DFD3]">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0 font-display font-extrabold" style={{ backgroundColor: t.fond }}>{i + 1}</span>
                    <span>
                      <span className="block font-display font-bold">{d.titre}</span>
                      <span className="block mt-1 text-[0.9375rem] text-[#625C6B] leading-relaxed">{d.texte}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <p className="p-4 rounded-2xl bg-[#F3EDE2] text-[0.9375rem] leading-relaxed">
            Ces informations sont générales et ne remplacent pas l’avis d’un professionnel de santé. En cas de doute ou
            d’urgence, rendez-vous dans le centre de santé le plus proche.
          </p>
        </div>

        {/* Sources et références */}
        <aside className="min-w-0 lg:col-span-4">
          <section aria-labelledby="sources-titre" className="rounded-[1.75rem] bg-white border border-[#E6DFD3] p-5 lg:sticky lg:top-6">
            <h2 id="sources-titre" className="font-display font-bold text-xl">Sources et références</h2>
            <ul className="mt-3 space-y-3">
              {c.sources.map((s) => (
                <li key={s.titre} className="text-[0.9375rem] leading-relaxed">
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#673AB7] underline underline-offset-2 inline-flex items-center gap-1">
                      {s.titre} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="font-semibold">{s.titre}</span>
                  )}
                  <span className="block text-sm text-[#625C6B]">{s.editeur}{s.annee ? `, ${s.annee}` : ''}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-[#625C6B]">Publié le {formatDate(c.publieLe)} • mis à jour le {formatDate(c.misAJourLe)}</p>
          </section>
        </aside>
      </div>

      {autres.length > 0 && (
        <section aria-label="Sur le même thème">
          <h2 className="font-display font-extrabold text-[1.5rem] sm:text-[1.75rem] tracking-[-0.025em] mb-4">Sur le même thème</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {autres.map((x) => (
              <CarteContenu key={x.id} c={x} favori={favori} demonstration={lies.etat === 'pret' && lies.demonstration} onOuvrir={() => navigate(`/app/sante-conseils/${x.slug}`)} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
