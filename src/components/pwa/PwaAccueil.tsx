import React, { useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  Droplets,
  HeartHandshake,
  MapPin,
  Megaphone,
  MessagesSquare,
  Microscope,
  PlayCircle,
  Stethoscope,
  User,
} from 'lucide-react';
import { PwaTabId } from '../../types/care4all';
import { CampagneResume } from '../../api/studio/contrats';
import { ActeurResume, ContenuResume, EtatDonnees, pwaApi, useDonnees } from '../../api/pwa';
import { DEMO_ACTEURS, DEMO_CAMPAGNES, DEMO_CONTENUS } from '../../data/demo-pwa';
import { enregistrerLocalite, LOCALITES, lireLocalite } from '../../lib/localite';
import { prenomSession, useSession } from '../../lib/session';
import { EditorialIllustration } from '../EditorialIllustrations';
import { Stagger, StaggerItem, liftable, iconHover } from '../motion/primitives';
import { Badge, BadgeDemo as BadgeFictif, BarreRecherche, BoutonIcone, CarteIllustree, EtatErreur, EtatVide, Modale, SqueletteCarte, useToast } from '../ui';
import { motionTokens } from '../../theme/theme';

const { ease } = motionTokens;

const ICONE_THEME: Record<string, typeof BookOpen> = { capsule: BookOpen, article: BookOpen, video: PlayCircle };
/** Campagne d'un organisateur fictif (annuaire de démonstration) : la route publique renvoie son origine. */
const estDemo = (c: CampagneResume) => (c as CampagneResume & { organisateur?: { origine?: string } }).organisateur?.origine === 'demonstration';

const TEINTE_TYPE_CAMPAGNE: Record<CampagneResume['type'], { fond: string; plein: string; icone: typeof Calendar; label: string }> = {
  depistage: { fond: '#DDF5F2', plein: '#16B5B5', icone: Microscope, label: 'Dépistage' },
  collecte_sang: { fond: '#FCE5EF', plein: '#E94E91', icone: Droplets, label: 'Don de sang' },
  sensibilisation: { fond: '#FDF3D6', plein: '#F5C84B', icone: Megaphone, label: 'Sensibilisation' },
  campagne: { fond: '#F2ECFA', plein: '#673AB7', icone: Stethoscope, label: 'Consultation' },
};

/** Badge signalant des données de démonstration (mode aperçu uniquement). */
const BadgeDemo: React.FC<{ visible: boolean }> = ({ visible }) => (visible ? <Badge ton="orange">Démonstration</Badge> : null);

/** En-tête de section éditoriale avec lien « Voir tout ». */
const EnteteSection: React.FC<{ titre: string; sousTitre?: string; voirTout?: () => void; demo?: boolean }> = ({ titre, sousTitre, voirTout, demo }) => (
  <div className="flex items-end justify-between gap-4 mb-4">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display font-extrabold text-[1.5rem] sm:text-[1.75rem] tracking-[-0.025em] leading-tight">{titre}</h2>
        <BadgeDemo visible={Boolean(demo)} />
      </div>
      {sousTitre && <p className="mt-1 text-[0.9375rem] text-[#625C6B]">{sousTitre}</p>}
    </div>
    {voirTout && (
      <button type="button" onClick={voirTout} className="group shrink-0 inline-flex items-center gap-1 px-2 rounded-xl text-sm font-bold text-[#673AB7]">
        Voir tout <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    )}
  </div>
);

/** Rendu commun des listes chargées : chargement, erreur, vide, données. */
function Liste<T>({ etat, vide, rendu, squelettes = 3 }: { etat: EtatDonnees<T>; vide: React.ReactNode; rendu: (d: T[]) => React.ReactNode; squelettes?: number }) {
  if (etat.etat === 'chargement')
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: squelettes }).map((_, i) => <SqueletteCarte key={i} />)}
      </div>
    );
  if (etat.etat === 'erreur') return <EtatErreur message="Impossible de charger ces informations. Vérifiez votre connexion puis réessayez." onReessayer={etat.reessayer} />;
  if (!etat.donnees.length) return <>{vide}</>;
  return <>{rendu(etat.donnees)}</>;
}

const formatDate = (iso: string) => new Date(iso);

export const PwaAccueil: React.FC<{ onChangeTab: (t: PwaTabId) => void; siraUrl: string | null }> = ({ onChangeTab }) => {
  const session = useSession();
  const prenom = prenomSession(session);
  const reduce = useReducedMotion();
  const toast = useToast();
  const idLocalite = useId();
  const [recherche, setRecherche] = useState('');
  const [notifications, setNotifications] = useState(false);
  const [localite, setLocalite] = useState<string | null>(() => lireLocalite());

  const une = useDonnees<ContenuResume>(pwaApi.contenusUne, DEMO_CONTENUS.slice(0, 3));
  const recents = useDonnees<ContenuResume>(pwaApi.contenusRecents, DEMO_CONTENUS);
  const pres = useDonnees<CampagneResume>(() => pwaApi.campagnes(localite ?? undefined), DEMO_CAMPAGNES.filter((c) => !localite || c.ville === localite), localite ?? '');
  const avenir = useDonnees<CampagneResume>(() => pwaApi.campagnes(), DEMO_CAMPAGNES);
  const acteurs = useDonnees<ActeurResume>(pwaApi.acteursEnAvant, DEMO_ACTEURS);

  const heure = new Date().getHours();
  const salutation = heure < 5 || heure >= 18 ? 'Bonsoir' : 'Bonjour';

  return (
    <div className="space-y-10 lg:space-y-14">
      {/* ===== En-tête : salutation, notifications, avatar, recherche ===== */}
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#625C6B]">
              {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              {localite ? ` • ${localite}` : ''}
            </p>
            <p className="font-display font-extrabold text-[1.625rem] sm:text-3xl tracking-[-0.025em] truncate">
              {salutation}
              {prenom ? `, ${prenom}` : ''} 👋
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <BoutonIcone libelle="Notifications" icone={<Bell className="w-5 h-5" />} onClick={() => setNotifications(true)} />
            <button type="button" onClick={() => onChangeTab('profil')} aria-label="Mon profil" className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#673AB7] text-white font-display font-extrabold">
              {prenom ? prenom.charAt(0).toUpperCase() : <User className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <BarreRecherche
          valeur={recherche}
          onChange={setRecherche}
          libelle="Rechercher dans Care4All"
          onValider={() => toast('info', 'La recherche dans tout Care4All sera disponible prochainement.')}
        />
      </header>

      {/* ===== Hero ===== */}
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
        className="relative overflow-hidden rounded-[2rem] bg-[#673AB7] text-white grid grid-cols-1 md:grid-cols-12 items-center"
        aria-labelledby="hero-accueil"
      >
        <div className="relative z-10 md:col-span-7 p-6 sm:p-8 lg:p-10">
          <Badge ton="neutre">Votre santé, notre engagement commun</Badge>
          <h1 id="hero-accueil" className="mt-4 font-display font-extrabold text-[2rem] sm:text-[2.5rem] lg:text-[3rem] leading-[1.04] tracking-[-0.03em] [text-wrap:balance]">
            Prenez soin de vous, à votre rythme.
          </h1>
          <p className="mt-3 text-base sm:text-lg text-white/90 max-w-md leading-relaxed">
            Des conseils fiables, des initiatives près de chez vous et Sira pour vous orienter.
          </p>
          <motion.button
            type="button"
            onClick={() => onChangeTab('apprendre')}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="group mt-6 inline-flex items-center gap-2 min-h-[52px] px-6 rounded-2xl bg-white text-[#673AB7] font-bold"
          >
            Découvrir les conseils <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </motion.button>
        </div>
        <div className="relative md:col-span-5 h-56 sm:h-64 md:h-full md:min-h-[20rem]" aria-hidden="true">
          <span className="absolute -right-10 -bottom-12 md:-bottom-16 w-[115%] md:w-[120%] aspect-square bg-[#F5C84B]" style={{ borderRadius: '58% 42% 55% 45% / 46% 56% 44% 54%' }} />
          <div className="absolute inset-x-6 bottom-4 md:inset-x-4 md:top-1/2 md:-translate-y-1/2 md:bottom-auto max-w-[19rem] mx-auto">
            <EditorialIllustration variant="hero" animated={!reduce} />
          </div>
        </div>
      </motion.section>

      {/* ===== Accès rapides (grille asymétrique) ===== */}
      <section aria-labelledby="acces-rapides">
        <h2 id="acces-rapides" className="sr-only">Accès rapides</h2>
        <Stagger className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 [grid-auto-rows:minmax(8.5rem,auto)]">
          <StaggerItem className="row-span-2">
            <CarteIllustree format="haute" className="h-full" titre="Conseils" sousTitre="Comprendre sa santé, sans tabou" teinte="jaune" onClick={() => onChangeTab('apprendre')} visuel={<BookOpen className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
          <StaggerItem>
            <CarteIllustree className="h-full" titre="Campagnes" sousTitre="Près de chez vous" teinte="turquoise" onClick={() => onChangeTab('activites')} visuel={<Calendar className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
          <StaggerItem>
            <CarteIllustree className="h-full" titre="Annuaire" sousTitre="ONG, experts, structures" teinte="menthe" onClick={() => onChangeTab('annuaire')} visuel={<Stethoscope className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
          <StaggerItem className="lg:row-span-2">
            <CarteIllustree format="haute" className="h-full" titre="Sira" sousTitre="Votre alliée pour vous orienter" teinte="violet" onClick={() => onChangeTab('sira')} visuel={<HeartHandshake className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
          <StaggerItem>
            <CarteIllustree className="h-full" titre="Lives" sousTitre="Lives et replays" teinte="peche" onClick={() => onChangeTab('lives')} visuel={<PlayCircle className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
          <StaggerItem className="col-span-2 lg:col-span-1">
            <CarteIllustree className="h-full" titre="Communauté" sousTitre="Échanges modérés" teinte="peche" onClick={() => onChangeTab('communaute')} visuel={<MessagesSquare className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.5} />} />
          </StaggerItem>
        </Stagger>
      </section>

      {/* ===== À la une ===== */}
      <section aria-label="À la une">
        <EnteteSection titre="À la une" sousTitre="Des contenus validés par des professionnels de santé." voirTout={() => onChangeTab('apprendre')} demo={une.etat === 'pret' && une.demonstration} />
        <Liste
          etat={une}
          vide={<EtatVide titre="Bientôt à la une" message="Les premiers contenus validés seront mis en avant ici." icone={<BookOpen className="w-9 h-9 text-[#673AB7]" />} teinte="jaune" />}
          rendu={(liste) => (
            <Stagger className="grid grid-cols-1 md:grid-cols-3 md:grid-rows-2 gap-4">
              {liste.map((c, i) => {
                const Icone = ICONE_THEME[c.type];
                const fond = ['#FDF3D6', '#DDF5F2', '#F2ECFA'][i % 3];
                return (
                  <StaggerItem key={c.id} className={i === 0 ? 'md:col-span-2 md:row-span-2' : ''}>
                    <motion.article {...liftable} className="h-full rounded-[1.75rem] overflow-hidden bg-white border border-[#E6DFD3] flex flex-col">
                      <div className={`relative flex items-center justify-center ${i === 0 ? 'h-32 md:flex-1 md:min-h-[12rem]' : 'h-24'}`} style={{ backgroundColor: fond }}>
                        <motion.span variants={iconHover} className="inline-flex"><Icone className="w-14 h-14 text-[#25232B]" strokeWidth={1.25} aria-hidden="true" /></motion.span>
                        <span className="absolute top-3 left-3"><Badge ton="neutre">{c.theme}</Badge></span>
                      </div>
                      <div className={`p-5 flex flex-col gap-2 ${i === 0 ? '' : 'flex-1'}`}>
                        <h3 className={`font-display font-bold leading-snug ${i === 0 ? 'text-xl md:text-2xl' : 'text-lg'}`}>{c.titre}</h3>
                        <p className="text-[0.9375rem] text-[#625C6B] leading-relaxed">{c.resume}</p>
                        <p className="mt-auto pt-2 flex items-center gap-1.5 text-sm font-semibold text-[#625C6B]">
                          <Clock className="w-4 h-4" aria-hidden="true" /> {c.duree} min • {c.type === 'video' ? 'Vidéo' : c.type === 'article' ? 'Article' : 'Capsule'}
                        </p>
                      </div>
                    </motion.article>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
        />
      </section>

      {/* ===== Près de vous + Sira ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section aria-label="Près de vous" className="min-w-0 lg:col-span-7 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-6">
          <EnteteSection titre="Près de vous" voirTout={() => onChangeTab('activites')} demo={pres.etat === 'pret' && pres.demonstration} />
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <MapPin className="w-5 h-5 text-[#673AB7]" aria-hidden="true" />
            <label htmlFor={idLocalite} className="text-sm font-semibold">Votre localité</label>
            <select
              id={idLocalite}
              value={localite ?? ''}
              onChange={(e) => {
                const v = e.target.value || null;
                setLocalite(v);
                enregistrerLocalite(v);
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE] text-[0.9375rem] font-semibold focus:border-[#673AB7] outline-none"
            >
              <option value="">Toutes les localités</option>
              {LOCALITES.map((g) => (
                <optgroup key={g.pays} label={g.pays}>
                  {g.villes.map((v) => <option key={v} value={v}>{v}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <p className="sr-only">Aucune géolocalisation automatique : la localité est celle que vous choisissez.</p>
          <Liste
            etat={pres}
            squelettes={2}
            vide={<EtatVide titre="Aucune initiative publiée ici pour l’instant" message="Les campagnes validées de votre localité apparaîtront ici." icone={<MapPin className="w-9 h-9 text-[#25232B]" />} teinte="menthe" />}
            rendu={(liste) => (
              <ul className="space-y-3">
                {liste.slice(0, 3).map((c) => {
                  const t = TEINTE_TYPE_CAMPAGNE[c.type];
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => onChangeTab('activites')} className="group w-full flex items-center gap-4 p-3 rounded-2xl text-left hover:bg-[#FAF6EE] transition-colors">
                        <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl shrink-0" style={{ backgroundColor: t.fond }}>
                          <t.icone className="w-6 h-6 text-[#25232B]" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display font-bold leading-snug">{c.titre}</span>
                          {estDemo(c) && <BadgeFictif className="mt-1" />}
                          <span className="block text-sm text-[#625C6B]">
                            {formatDate(c.debut).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} • {c.ville}
                          </span>
                        </span>
                        <ArrowRight className="w-5 h-5 text-[#673AB7] shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          />
        </section>

        <section aria-label="Sira" className="relative overflow-hidden min-w-0 lg:col-span-5 rounded-[2rem] bg-[#F2ECFA] p-6 flex flex-col">
          <span aria-hidden="true" className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#F5C84B]" />
          <div className="relative flex-1 grid grid-cols-5 gap-2 items-end">
            <div className="col-span-3 self-center space-y-3">
              <Badge ton="plein">Agent IA</Badge>
              <h2 className="font-display font-extrabold text-[1.625rem] leading-[1.08] tracking-[-0.025em]">Une question ? Sira vous oriente.</h2>
              <p className="text-[0.9375rem] text-[#625C6B] leading-relaxed">Informations, ressources et initiatives adaptées. Sira est en cours d’intégration.</p>
            </div>
            <img src="/assets/sira-full-turquoise-600.webp" alt="Illustration officielle de Sira" width={600} height={800} loading="lazy" decoding="async" className="col-span-2 relative w-full max-h-56 object-contain mix-blend-multiply" />
          </div>
          <motion.button
            type="button"
            onClick={() => onChangeTab('sira')}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="relative mt-4 inline-flex items-center justify-center gap-2 min-h-[52px] rounded-2xl bg-[#673AB7] text-white font-bold"
          >
            Parler à Sira <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </motion.button>
        </section>
      </div>

      {/* ===== Initiatives à venir : cartes de jour colorées ===== */}
      <section aria-label="Initiatives à venir">
        <EnteteSection titre="Initiatives à venir" sousTitre="Dates, lieux et conditions des prochaines campagnes." voirTout={() => onChangeTab('activites')} demo={avenir.etat === 'pret' && avenir.demonstration} />
        <Liste
          etat={avenir}
          squelettes={4}
          vide={<EtatVide titre="Aucune initiative programmée" message="Les campagnes publiées par les acteurs vérifiés de Care4All Studio apparaîtront ici." icone={<Calendar className="w-9 h-9 text-[#25232B]" />} teinte="menthe" />}
          rendu={(liste) => (
            <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {liste.slice(0, 4).map((c) => {
                const t = TEINTE_TYPE_CAMPAGNE[c.type];
                const d = formatDate(c.debut);
                return (
                  <StaggerItem key={c.id}>
                    <motion.button type="button" onClick={() => onChangeTab('activites')} {...liftable} className="w-full h-full text-left rounded-[1.75rem] p-5 flex flex-col gap-3" style={{ backgroundColor: t.plein, color: t.plein === '#673AB7' ? '#FFFFFF' : '#25232B' }}>
                      <span className="flex items-start justify-between">
                        <span>
                          <span className="block text-sm font-bold uppercase tracking-wider">{d.toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
                          <span className="block font-display font-extrabold text-5xl leading-none tracking-[-0.04em]">{d.getDate()}</span>
                          <span className="block text-sm font-bold uppercase">{d.toLocaleDateString('fr-FR', { month: 'short' })}</span>
                        </span>
                        <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-white/90">
                          <t.icone className="w-5 h-5 text-[#25232B]" aria-hidden="true" />
                        </span>
                      </span>
                      <span className="font-display font-bold text-lg leading-snug">{c.titre}</span>
                      {estDemo(c) && <BadgeFictif className="self-start" />}
                      <span className="mt-auto text-sm font-semibold">
                        {t.label} • {c.ville}
                        {typeof c.placesRestantes === 'number' ? ` • ${c.placesRestantes} places` : ''}
                      </span>
                    </motion.button>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
        />
      </section>

      {/* ===== À découvrir ===== */}
      <section aria-label="À découvrir">
        <EnteteSection titre="À découvrir" voirTout={() => onChangeTab('apprendre')} demo={recents.etat === 'pret' && recents.demonstration} />
        <Liste
          etat={recents}
          vide={<EtatVide titre="Aucun contenu publié pour l’instant" message="Les fiches et capsules validées apparaîtront ici." icone={<BookOpen className="w-9 h-9 text-[#25232B]" />} teinte="jaune" />}
          rendu={(liste) => (
            <ul className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible">
              {liste.map((c, i) => (
                <li key={c.id} className="snap-start shrink-0 w-[72%] sm:w-auto">
                  <button type="button" onClick={() => onChangeTab('apprendre')} className="w-full h-full text-left rounded-[1.5rem] p-4 border border-transparent hover:border-[#673AB7] transition-colors" style={{ backgroundColor: ['#FCE5EF', '#FFF0DA', '#DDF5F2', '#F2ECFA'][i % 4] }}>
                    <span className="block text-sm font-bold">{c.theme}</span>
                    <span className="block mt-1 font-display font-bold leading-snug">{c.titre}</span>
                    <span className="block mt-2 text-sm text-[#625C6B]">{c.duree} min</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        />
      </section>

      {/* ===== Acteurs de santé ===== */}
      <section aria-label="Acteurs de santé">
        <EnteteSection titre="Acteurs de santé" sousTitre="ONG, experts et structures approuvés." voirTout={() => onChangeTab('annuaire')} demo={acteurs.etat === 'pret' && acteurs.demonstration} />
        <Liste
          etat={acteurs}
          vide={<EtatVide titre="Bientôt dans l’annuaire" message="Les acteurs de santé approuvés via Care4All Studio seront présentés ici." icone={<Building2 className="w-9 h-9 text-[#25232B]" />} teinte="menthe" />}
          rendu={(liste) => (
            <Stagger className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {liste.slice(0, 3).map((a) => {
                const Icone = a.type === 'ong' ? HeartHandshake : a.type === 'expert' ? Stethoscope : Building2;
                return (
                  <StaggerItem key={a.id}>
                    <motion.button type="button" onClick={() => onChangeTab('annuaire')} {...liftable} className="w-full h-full text-left rounded-[1.75rem] bg-white border border-[#E6DFD3] p-5 flex items-center gap-4">
                      <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#DDF5F2] shrink-0">
                        <Icone className="w-7 h-7 text-[#25232B]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-display font-bold leading-snug">
                          {a.nom}
                          {a.verifie && <BadgeCheck className="w-4 h-4 shrink-0 text-[#16B5B5]" aria-label="Vérifié" />}
                        </span>
                        <span className="block text-sm text-[#625C6B]">{a.specialite} • {a.ville}</span>
                      </span>
                    </motion.button>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
        />
      </section>

      <Modale ouverte={notifications} onFermer={() => setNotifications(false)} titre="Notifications">
        <EtatVide titre="Aucune notification" message="Vous serez prévenu ici des campagnes et contenus qui vous intéressent, selon vos préférences." icone={<Bell className="w-9 h-9 text-[#673AB7]" />} />
      </Modale>
    </div>
  );
};
