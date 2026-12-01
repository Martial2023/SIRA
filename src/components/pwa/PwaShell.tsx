import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  EyeOff,
  Home,
  MapPin,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { PwaTabId } from '../../types/care4all';
import { LEARN_CATEGORIES, SIMULATED_ACTIVITIES } from '../../data/mockData';
import { SiraPortrait } from '../SiraPortrait';
import { EditorialIllustration } from '../EditorialIllustrations';
import { PwaLearnView } from './PwaLearnView';
import { PwaSiraView } from './PwaSiraView';
import { PwaActivitiesView } from './PwaActivitiesView';
import { useBackOr } from '../../routing';
import { quickExit, useQuickExitShortcut } from '../../lib/quickExit';
import { Care4AllBrand } from '../brand/Care4AllBrand';
import { theme } from '../../theme/theme';

interface PwaShellProps {
  siraPortraitUrl: string | null;
  activeTab: PwaTabId;
  onChangeTab: (tab: PwaTabId) => void;
}

export const PwaShell: React.FC<PwaShellProps> = ({
  siraPortraitUrl,
  activeTab,
  onChangeTab,
}) => {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(['don-de-sang']);
  const [registeredIds, setRegisteredIds] = useState<string[]>([]);
  const goBack = useBackOr(activeTab === 'accueil' ? '/' : '/app');
  useQuickExitShortcut();

  // États Profil
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [audioAuto, setAudioAuto] = useState(false);
  const [highContrastText, setHighContrastText] = useState(false);
  const [historyOptIn, setHistoryOptIn] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);

  const p = theme.palette;

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const registerActivity = (id: string) => {
    setRegisteredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const onboardingSlides = [
    {
      title: 'Découvrir Care4All librement',
      desc: 'Accédez sans compte aux fiches santé fiables, aux campagnes près de chez vous et aux contacts d’aide au Bénin.',
      accent: p.tintViolet,
    },
    {
      title: 'Apprendre et participer',
      desc: 'Parcourez des capsules visuelles courtes, écoutez l’audio et inscrivez-vous aux dépistages ou collectes de sang.',
      accent: p.tintTurquoise,
    },
    {
      title: 'Rencontrer Sira',
      desc: 'Posez vos questions à Sira en langage simple. Elle oriente avec bienveillance, sans jamais remplacer un médecin.',
      accent: p.tintYellow,
    },
  ];

  const matchingLearn = LEARN_CATEGORIES.filter(
    (c) =>
      !searchQuery.trim() ||
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.subtitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const navItems: { id: PwaTabId; label: string; icon?: React.ComponentType<{ className?: string }> }[] = [
    { id: 'accueil', label: 'Accueil', icon: Home },
    { id: 'apprendre', label: 'Apprendre', icon: BookOpen },
    { id: 'sira', label: 'Sira' },
    { id: 'activites', label: 'Activités', icon: Calendar },
    { id: 'profil', label: 'Profil', icon: User },
  ];

  return (
    // Le padding bas mobile réserve la hauteur de la barre de navigation fixe (+ zone sûre iOS/Android)
    // pour qu'aucun contenu ne soit masqué derrière elle.
    <div
      style={{ backgroundColor: p.bg, color: p.ink }}
      className="min-h-screen pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10"
    >
      {/* Onboarding 3 écrans (gestes tactiles + Passer) */}
      <AnimatePresence>
        {showOnboarding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          >
            <motion.div
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -50 && onboardingStep < 2) setOnboardingStep((s) => s + 1);
                if (info.offset.x > 50 && onboardingStep > 0) setOnboardingStep((s) => s - 1);
              }}
              className={`${theme.styles.card} max-w-md w-full p-6 sm:p-8 space-y-5`}
              style={{ backgroundColor: onboardingSlides[onboardingStep].accent }}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Onboarding • {onboardingStep + 1} / 3 (glisser possible)</span>
                <button
                  type="button"
                  onClick={() => setShowOnboarding(false)}
                  className="underline"
                >
                  Passer
                </button>
              </div>

              <div className="flex justify-center py-2">
                {onboardingStep === 0 ? (
                  <SiraPortrait
                    variant="full-traditional"
                    className="w-44 h-56 p-2"
                  />
                ) : onboardingStep === 1 ? (
                  <div className="w-48">
                    <EditorialIllustration variant="learn" />
                  </div>
                ) : (
                  <SiraPortrait customUrl={siraPortraitUrl} size="xl" />
                )}
              </div>

              <div className="text-center space-y-2">
                <h2 className="font-display font-extrabold text-2xl">
                  {onboardingSlides[onboardingStep].title}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: p.ink }}>
                  {onboardingSlides[onboardingStep].desc}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex gap-1.5">
                  {onboardingSlides.map((s, idx) => (
                    <span
                      key={s.title}
                      className="h-2 rounded-full transition-all"
                      style={{
                        width: onboardingStep === idx ? '24px' : '8px',
                        backgroundColor: onboardingStep === idx ? p.primary : p.border,
                      }}
                    />
                  ))}
                </div>
                {onboardingStep < 2 ? (
                  <button
                    type="button"
                    onClick={() => setOnboardingStep((s) => s + 1)}
                    className={`px-4 py-2 text-xs font-bold ${theme.styles.buttonPrimary}`}
                  >
                    Suivant →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowOnboarding(false);
                      onChangeTab('sira');
                    }}
                    className={`px-4 py-2 text-xs font-bold ${theme.styles.buttonSecondary}`}
                  >
                    Ouvrir Sira
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Une seule colonne explicite sur mobile : un `col-span-12` sans `grid-cols-12` créait
          12 colonnes implicites et comprimait tout le contenu dans la première (~230 px). */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Header mobile avec bouton retour — absent quand la vue fournit déjà le sien (Sira, Activités) */}
        <div className={activeTab === 'sira' || activeTab === 'activites' ? 'hidden' : 'lg:hidden'}>
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold border bg-white rounded-xl"
            style={{ borderColor: p.border }}
          >
            <ArrowLeft className="w-4 h-4" />
            Retour
          </button>
        </div>

        {/* SIDEBAR ORDINATEUR */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          <div className={`${theme.styles.card} p-4 sticky top-20 space-y-4`}>
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: p.border }}>
              <div>
                <Care4AllBrand size="sm" />
                <div className="mt-1 text-xs font-semibold" style={{ color: p.muted }}>
                  Accès public libre
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goBack}
                  className="text-xs font-bold underline"
                  style={{ color: p.muted }}
                >
                  Retour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStep(0);
                    setShowOnboarding(true);
                  }}
                  className="text-xs font-bold underline"
                  style={{ color: p.primary }}
                >
                  Intro
                </button>
              </div>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeTab(item.id)}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-bold text-left transition-all"
                    style={{
                      backgroundColor: active ? p.tintViolet : 'transparent',
                      color: active ? p.primary : p.ink,
                      borderRadius: '10px',
                    }}
                  >
                    {item.id === 'sira' ? (
                      <SiraPortrait customUrl={siraPortraitUrl} size="xs" />
                    ) : (
                      Icon && <Icon className="w-4 h-4" />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-3 border-t space-y-1.5" style={{ borderColor: p.border }}>
              <button
                type="button"
                onClick={() => onChangeTab('annuaire')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-bold text-left rounded-xl hover:bg-black/5"
                style={{ color: activeTab === 'annuaire' ? p.primary : p.muted }}
              >
                <Compass className="w-4 h-4" />
                Annuaire santé (Démo)
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('protection')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-xs font-bold text-left rounded-xl"
                style={{ backgroundColor: p.tintRose, color: p.ink }}
              >
                <ShieldAlert className="w-4 h-4" />
                Aide & protection (Discret)
              </button>
              <button
                type="button"
                onClick={quickExit}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-extrabold border rounded-xl bg-white"
                style={{ borderColor: p.rose, color: p.ink }}
              >
                <EyeOff className="w-3.5 h-3.5" />
                Sortie rapide
              </button>
            </div>
          </div>
        </aside>

        {/* CONTENU PRINCIPAL PWA */}
        <main className="min-w-0 lg:col-span-9">
          {/* Barre mobile rapide Aide & Sortie discrète */}
          <div className="lg:hidden flex items-center justify-between gap-2 mb-4">
            <button
              type="button"
              onClick={() => {
                setOnboardingStep(0);
                setShowOnboarding(true);
              }}
              className="px-3 py-1.5 text-xs font-bold border bg-white"
              style={{ borderColor: p.border, borderRadius: '999px' }}
            >
              Revoir l’onboarding
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeTab('protection')}
                className="px-3 py-1.5 text-xs font-bold"
                style={{ backgroundColor: p.tintRose, color: p.ink, borderRadius: '999px' }}
              >
                Aide VBG
              </button>
              <button
                type="button"
                onClick={quickExit}
                className="px-3 py-1.5 text-xs font-extrabold border bg-white"
                style={{ borderColor: p.rose, color: p.ink, borderRadius: '999px' }}
              >
                Sortie rapide
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -20, scale: 0.98 }}
              transition={{ duration: theme.motion.duration, ease: theme.motion.ease }}
            >
              {activeTab === 'accueil' && (
                <div className="space-y-6">
                  {/* Salutations contextuelles + Recherche */}
                  <div className={`${theme.styles.card} p-6 space-y-4`} style={{ backgroundColor: p.surface }}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: p.ink }}>
                          Bonsoir • Cotonou / Bénin (Accès libre)
                        </span>
                        <h1 className={`mt-1 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                          Comment prendre soin de votre santé aujourd’hui ?
                        </h1>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChangeTab('sira')}
                        className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
                      >
                        <SiraPortrait customUrl={siraPortraitUrl} size="xs" />
                        Demander à Sira
                      </button>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: p.muted }} />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Rechercher un sujet (don de sang, IST, puberté, VBG…)"
                        className="w-full pl-10 pr-4 py-3 text-sm border bg-white focus:outline-none"
                        style={{
                          borderColor: p.border,
                          borderRadius: '12px',
                        }}
                      />
                    </div>

                    {/* Raccourcis rapides */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Parler à Sira', bg: p.tintViolet, fg: p.primary, tab: 'sira' as PwaTabId },
                        { label: 'Capsules Apprendre', bg: p.tintYellow, fg: p.ink, tab: 'apprendre' as PwaTabId },
                        { label: 'Dépistages & sang', bg: p.tintTurquoise, fg: p.ink, tab: 'activites' as PwaTabId },
                        { label: 'Aide & Protection', bg: p.tintRose, fg: p.ink, tab: 'protection' as PwaTabId },
                      ].map((sc) => (
                        <button
                          key={sc.label}
                          type="button"
                          onClick={() => onChangeTab(sc.tab)}
                          className="p-3.5 text-left font-display font-bold text-xs sm:text-sm border transition-transform hover:-translate-y-0.5"
                          style={{
                            backgroundColor: sc.bg,
                            color: sc.fg,
                            borderColor: p.border,
                            borderRadius: '12px',
                          }}
                        >
                          {sc.label} →
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bloc Ressources filtrées */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="font-display font-bold text-lg">Ressources éducatives recommandées</h2>
                      <button
                        type="button"
                        onClick={() => onChangeTab('apprendre')}
                        className="text-xs font-bold inline-flex items-center gap-1"
                        style={{ color: p.primary }}
                      >
                        Tout voir <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {matchingLearn.slice(0, 3).map((cat) => (
                        <div
                          key={cat.id}
                          onClick={() => onChangeTab('apprendre')}
                          className={`${theme.styles.cardInteractive} p-4 cursor-pointer`}
                        >
                          <div className="text-xs font-bold" style={{ color: p.ink }}>
                            {cat.duration}
                          </div>
                          <h3 className="mt-1 font-display font-bold text-base">{cat.title}</h3>
                          <p className="mt-1 text-xs" style={{ color: p.muted }}>
                            {cat.subtitle}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Prochaines campagnes */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="font-display font-bold text-lg">Prochaines activités (données simulées)</h2>
                      <button
                        type="button"
                        onClick={() => onChangeTab('activites')}
                        className="text-xs font-bold inline-flex items-center gap-1"
                        style={{ color: p.primary }}
                      >
                        Calendrier <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {SIMULATED_ACTIVITIES.slice(0, 2).map((act) => (
                        <div key={act.id} className={`${theme.styles.card} p-4 flex items-center justify-between gap-3`}>
                          <div>
                            <div className="text-xs font-bold" style={{ color: p.primary }}>
                              {act.dateLabel} • {act.city}
                            </div>
                            <div className="font-display font-bold text-sm mt-0.5">{act.title}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onChangeTab('activites')}
                            className={`px-3 py-1.5 text-xs font-bold shrink-0 ${theme.styles.buttonSecondary}`}
                          >
                            Détails
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'apprendre' && (
                <PwaLearnView
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                  onOpenProtection={() => onChangeTab('protection')}
                />
              )}

              {activeTab === 'sira' && (
                <PwaSiraView
                  siraPortraitUrl={siraPortraitUrl}
                  onConfirmActivityRegistration={registerActivity}
                  onOpenTab={onChangeTab}
                />
              )}

              {activeTab === 'activites' && (
                <PwaActivitiesView
                  registeredIds={registeredIds}
                  onRegister={registerActivity}
                />
              )}

              {activeTab === 'annuaire' && (
                <div className="space-y-4">
                  <div className={`${theme.styles.card} p-6`}>
                    <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                      Annuaire Santé • Contacts simulés de démonstration
                    </span>
                    <h1 className={`mt-2 text-2xl ${theme.styles.sectionTitle}`}>
                      ONG, Experts et Structures sanitaires
                    </h1>
                    <div className="mt-4 grid md:grid-cols-2 gap-4">
                      {[
                        { name: 'Centre Santé Jeunes Akpakpa [Démo]', kind: 'Structure sanitaire', city: 'Cotonou', phone: '+229 01 00 00 01 (démo)' },
                        { name: 'ONG Bouclier Communautaire [Démo]', kind: 'ONG VBG & Prévention', city: 'Abomey-Calavi', phone: '+229 01 00 00 02 (démo)' },
                        { name: 'Dr. Mireille Houngbédji [Fictif]', kind: 'Médecin santé publique', city: 'Porto-Novo', phone: 'Consultation sur RDV (démo)' },
                      ].map((entry) => (
                        <div key={entry.name} className="p-4 rounded-xl border bg-white space-y-1" style={{ borderColor: p.border }}>
                          <div className="text-xs font-bold" style={{ color: p.primary }}>{entry.kind}</div>
                          <div className="font-display font-bold text-base">{entry.name}</div>
                          <div className="text-xs flex items-center gap-1" style={{ color: p.muted }}>
                            <MapPin className="w-3.5 h-3.5" /> {entry.city}
                          </div>
                          <div className="text-xs flex items-center gap-1 font-semibold">
                            <Phone className="w-3.5 h-3.5" /> {entry.phone}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'protection' && (
                <div className="space-y-5">
                  <div className={`${theme.styles.card} p-6 space-y-4`} style={{ backgroundColor: p.tintRose }}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>
                          Espace confidentiel • Aucun signalement automatique
                        </span>
                        <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                          Aide & Protection (VBG, harcèlement, sextorsion)
                        </h1>
                      </div>
                      <button
                        type="button"
                        onClick={quickExit}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm ${theme.styles.buttonAccent}`}
                      >
                        <EyeOff className="w-4 h-4" />
                        Sortie rapide immédiate
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed">
                      Si vous subissez des menaces, du chantage à l’image intime (sextorsion) ou des violences : vous
                      n’êtes pas responsable. Care4All ne déclenche jamais d’alerte à votre insu et ne stocke pas ces
                      consultations hors ligne.
                    </p>
                    <p className="text-xs leading-relaxed">
                      <strong>Sortie rapide :</strong> le bouton ou deux appuis sur la touche Échap ouvrent immédiatement
                      une page neutre. Pour plus de discrétion, utilisez la navigation privée ou effacez ensuite
                      l’historique de votre navigateur.
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                      <div>
                        <div className="font-display font-bold text-sm">Contacts officiels d’assistance</div>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Les numéros officiels du Bénin et du Togo seront affichés ici uniquement après vérification.
                          En cas de danger immédiat, rendez-vous au centre de santé ou au commissariat le plus proche.
                        </p>
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm">Réflexes de sécurité numérique</div>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Ne payez jamais, capturez les échanges, bloquez le compte puis demandez un accompagnement humain.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'profil' && (
                <div className="space-y-5">
                  <div className={`${theme.styles.card} p-6 space-y-5`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className={`text-2xl ${theme.styles.sectionTitle}`}>Mon Profil & Confidentialité</h1>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Mode démo sans inscription obligatoire • Paramètres locaux
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                        <ShieldCheck className="w-4 h-4" /> Données minimisées
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                        <div className="font-display font-bold text-sm">Mes favoris Apprendre ({favorites.length})</div>
                        <ul className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                          {favorites.length === 0 ? (
                            <li>Aucun favori enregistré.</li>
                          ) : (
                            favorites.map((fid) => (
                              <li key={fid}>• {LEARN_CATEGORIES.find((c) => c.id === fid)?.title ?? fid}</li>
                            ))
                          )}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                        <div className="font-display font-bold text-sm">Mes inscriptions démo ({registeredIds.length})</div>
                        <ul className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                          {registeredIds.length === 0 ? (
                            <li>Aucune inscription enregistrée pour le moment.</li>
                          ) : (
                            registeredIds.map((aid) => (
                              <li key={aid}>• {SIMULATED_ACTIVITIES.find((a) => a.id === aid)?.title ?? aid}</li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 border-t" style={{ borderColor: p.border }}>
                      <h2 className="font-display font-bold text-base">Préférences & accessibilité</h2>
                      {[
                        { label: 'Notifications de campagnes à proximité', checked: notifEnabled, set: setNotifEnabled },
                        { label: 'Lecture audio facilitée des capsules', checked: audioAuto, set: setAudioAuto },
                        { label: 'Contraste & lisibilité renforcés', checked: highContrastText, set: setHighContrastText },
                        { label: 'Conserver un historique Sira (désactivé par défaut)', checked: historyOptIn, set: setHistoryOptIn },
                      ].map((opt) => (
                        <label key={opt.label} className="flex items-center justify-between p-3 rounded-xl border cursor-pointer" style={{ borderColor: p.border }}>
                          <span className="text-sm font-medium">{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={opt.checked}
                            onChange={(e) => opt.set(e.target.checked)}
                          />
                        </label>
                      ))}
                    </div>

                    <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: p.border }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFavorites([]);
                          setRegisteredIds([]);
                          setDeleteRequested(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border rounded-xl"
                        style={{ borderColor: p.rose, color: p.ink }}
                      >
                        <Trash2 className="w-4 h-4" />
                        Effacer mes données locales / Suppression de compte (démo)
                      </button>
                      {deleteRequested && (
                        <span className="text-xs font-bold" style={{ color: p.ink }}>
                          Données locales de démonstration réinitialisées.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* BARRE DE NAVIGATION MOBILE : Accueil — Apprendre — Sira (portrait officiel) — Activités — Profil */}
      <nav
        aria-label="Navigation mobile Care4All"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-white px-2 pb-safe pt-1.5 flex items-center justify-around"
        style={{ borderColor: p.border }}
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          const Icon = item.icon;
          if (item.id === 'sira') {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab('sira')}
                className="flex flex-col items-center -mt-4"
              >
                <div
                  className="p-1 rounded-full bg-white border-2"
                  style={{ borderColor: active ? p.primary : p.border }}
                >
                  <SiraPortrait customUrl={siraPortraitUrl} size="sm" />
                </div>
                <span
                  className="text-xs font-extrabold mt-0.5"
                  style={{ color: active ? p.primary : p.ink }}
                >
                  Sira
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className="flex flex-col items-center py-1 px-2 text-[11px] font-bold"
              style={{ color: active ? p.primary : p.muted }}
            >
              {Icon && <Icon className="w-5 h-5 mb-0.5" />}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

