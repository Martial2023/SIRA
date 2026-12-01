import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Pause,
  Play,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { LearnCategory } from '../../types/care4all';
import { LEARN_CATEGORIES } from '../../data/mockData';
import { EditorialIllustration } from '../EditorialIllustrations';
import { theme } from '../../theme/theme';

interface PwaLearnViewProps {
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onOpenProtection: () => void;
}

export const PwaLearnView: React.FC<PwaLearnViewProps> = ({
  favorites,
  onToggleFavorite,
  onOpenProtection,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<LearnCategory | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const p = theme.palette;

  const accentMap = {
    violet: { bg: p.tintViolet, fg: p.primary },
    turquoise: { bg: p.tintTurquoise, fg: p.ink },
    rose: { bg: p.tintRose, fg: p.ink },
    orange: { bg: p.tintOrange, fg: p.ink },
    yellow: { bg: p.tintYellow, fg: p.ink },
  };

  if (selectedCategory) {
    const slides = selectedCategory.slides;
    const currentSlide = slides[slideIndex];
    const progressPct = Math.round(((slideIndex + 1) / slides.length) * 100);
    const isFav = favorites.includes(selectedCategory.id);
    const slideAccent = accentMap[currentSlide.accent];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory(null);
              setSlideIndex(0);
              setIsPlayingAudio(false);
            }}
            className="inline-flex items-center gap-2 text-sm font-bold"
            style={{ color: p.primary }}
          >
            <ArrowLeft className="w-4 h-4" />
            Toutes les catégories
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlayingAudio((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border bg-white"
              style={{
                borderColor: isPlayingAudio ? p.secondary : p.border,
                color: isPlayingAudio ? p.secondary : p.ink,
                borderRadius: '10px',
              }}
            >
              {isPlayingAudio ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <Volume2 className="w-3.5 h-3.5" />
              {isPlayingAudio ? 'Pause audio (simulé)' : 'Écouter la capsule'}
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(selectedCategory.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border"
              style={{
                borderColor: isFav ? p.rose : p.border,
                backgroundColor: isFav ? p.tintRose : '#FFFFFF',
                color: isFav ? p.rose : p.ink,
                borderRadius: '10px',
              }}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
              {isFav ? 'Enregistré' : 'Favori'}
            </button>
          </div>
        </div>

        {isPlayingAudio && (
          <div
            className="p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3"
            style={{ backgroundColor: p.tintTurquoise, borderColor: p.secondary, color: p.ink }}
          >
            <span>{selectedCategory.audioSummary}</span>
            <span className="font-bold shrink-0">Audio démo actif</span>
          </div>
        )}

        {/* Barre de progression des diapositives */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: p.muted }}>
            <span>
              {selectedCategory.title} — Diapositive {slideIndex + 1} sur {slides.length}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: p.surfaceAlt }}>
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${progressPct}%`, backgroundColor: p.primary }}
            />
          </div>
        </div>

        {/* Diapositive interactive */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${selectedCategory.id}-${slideIndex}`}
            initial={{ opacity: 0, x: 30, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -30, scale: 0.95 }}
            transition={{ duration: theme.motion.duration, ease: theme.motion.ease }}
            className={`${theme.styles.card} p-6 sm:p-8`}
            style={{ backgroundColor: slideAccent.bg }}
          >
            <span
              className={theme.styles.badge}
              style={{ backgroundColor: '#FFFFFF', color: slideAccent.fg }}
            >
              Point clé {slideIndex + 1}
            </span>
            <h2 className={`mt-4 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
              {currentSlide.title}
            </h2>
            <p className="mt-4 text-base leading-relaxed max-w-2xl" style={{ color: p.ink }}>
              {currentSlide.body}
            </p>

            <div className="mt-6 bg-white border p-4 rounded-2xl flex items-start gap-3" style={{ borderColor: p.border }}>
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" style={{ color: p.secondary }} />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                  À retenir
                </div>
                <p className="text-sm font-medium mt-0.5">{currentSlide.keyTakeaway}</p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Contrôles diapositives + Source */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs" style={{ color: p.muted }}>
            {selectedCategory.source}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={slideIndex === 0}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
              className="px-4 py-2 text-sm font-bold border bg-white disabled:opacity-40"
              style={{
                borderColor: p.border,
                borderRadius: '10px',
              }}
            >
              Précédent
            </button>
            {slideIndex < slides.length - 1 ? (
              <button
                type="button"
                onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                className={`inline-flex items-center gap-1.5 px-5 py-2 text-sm ${theme.styles.buttonPrimary}`}
              >
                Suivant <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setSlideIndex(0);
                }}
                className={`inline-flex items-center gap-1.5 px-5 py-2 text-sm ${theme.styles.buttonSecondary}`}
              >
                Terminer la capsule <CheckCircle2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={`${theme.styles.card} p-6 grid md:grid-cols-12 gap-6 items-center`} style={{ backgroundColor: p.tintYellow }}>
        <div className="md:col-span-8 space-y-2">
          <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>
            Accès libre sans inscription • Contenus de démonstration
          </span>
          <h1 className={`text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
            Apprendre en capsules courtes & visuelles
          </h1>
          <p className="text-sm sm:text-base" style={{ color: p.ink }}>
            Des explications vérifiables sur la puberté, la santé sexuelle, les IST/VIH, la santé mentale, le don de
            sang et la prévention des violences.
          </p>
        </div>
        <div className="md:col-span-4">
          <EditorialIllustration variant="learn" />
        </div>
      </div>

      {/* Bandeau discret Aide & Protection */}
      <div
        className={`${theme.styles.card} p-4 flex flex-wrap items-center justify-between gap-3`}
        style={{ backgroundColor: p.tintRose }}
      >
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 shrink-0" style={{ color: p.rose }} />
          <div className="text-sm">
            <strong>Besoin d’aide discrète ?</strong> Violences, harcèlement ou sextorsion : accès direct à des contacts officiels sans signalement automatique.
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenProtection}
          className={`px-4 py-2 text-xs font-bold ${theme.styles.buttonAccent}`}
        >
          Aide & Protection
        </button>
      </div>

      {/* Grille des catégories */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {LEARN_CATEGORIES.map((cat) => {
          const isFav = favorites.includes(cat.id);
          const tone = accentMap[cat.accent];
          return (
            <div
              key={cat.id}
              className={`${theme.styles.cardInteractive} p-5 flex flex-col justify-between`}
              style={{ backgroundColor: p.surface }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-1 text-xs font-bold rounded-full"
                    style={{ backgroundColor: tone.bg, color: tone.fg }}
                  >
                    {cat.duration}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(cat.id)}
                    className="p-1.5 rounded-lg hover:bg-black/5"
                    aria-label="Ajouter aux favoris"
                  >
                    <Bookmark
                      className="w-4 h-4"
                      style={{ color: isFav ? p.rose : p.muted }}
                      fill={isFav ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>

                <h2 className="mt-3 font-display font-bold text-xl">{cat.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: p.muted }}>
                  {cat.subtitle}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t flex items-center justify-between" style={{ borderColor: p.border }}>
                <span className="text-xs font-semibold" style={{ color: p.muted }}>
                  Audio & sources inclus
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setSlideIndex(0);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold ${theme.styles.buttonPrimary}`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Ouvrir
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

