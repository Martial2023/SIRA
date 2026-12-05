import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Calendar, CheckCircle2, MapPin, ShieldCheck, Users } from 'lucide-react';
import { ActivityItem } from '../../types/care4all';
import { SIMULATED_ACTIVITIES } from '../../data/mockData';
import { useBackOr } from '../../routing';
import { theme } from '../../theme/theme';

interface PwaActivitiesViewProps {
  registeredIds: string[];
  onRegister: (id: string) => void;
}

const FILTERS: { id: 'all' | ActivityItem['type']; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'collecte_sang', label: 'Collectes de sang' },
  { id: 'depistage', label: 'Dépistages' },
  { id: 'live', label: 'Lives' },
  { id: 'sensibilisation', label: 'Sensibilisations' },
  { id: 'campagne', label: 'Campagnes' },
];

export const PwaActivitiesView: React.FC<PwaActivitiesViewProps> = ({
  registeredIds,
  onRegister,
}) => {
  const [filter, setFilter] = useState<'all' | ActivityItem['type']>('all');
  const [selectedActivity, setSelectedActivity] = useState<ActivityItem | null>(null);
  const [confirmConsent, setConfirmConsent] = useState(false);

  const p = theme.palette;
  const goBack = useBackOr('/app');
  const filtered =
    filter === 'all'
      ? SIMULATED_ACTIVITIES
      : SIMULATED_ACTIVITIES.filter((a) => a.type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            className="p-2 rounded-lg border bg-white"
            style={{ borderColor: p.border }}
            aria-label="Retour"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
              Calendrier communautaire • Données simulées
            </span>
            <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
              Activités, dépistages & Lives
            </h1>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <motion.button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            whileTap={{ scale: 0.95 }}
            aria-pressed={filter === f.id}
            className="relative px-3.5 py-1.5 text-sm font-bold border rounded-lg transition-colors duration-200"
            style={{
              borderColor: filter === f.id ? p.primary : p.border,
              backgroundColor: p.surface,
              color: filter === f.id ? '#FFFFFF' : p.ink,
            }}
          >
            {filter === f.id && (
              <motion.span
                layoutId="filtre-activite-actif"
                className="absolute inset-0 rounded-[7px]"
                style={{ backgroundColor: p.primary }}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
              />
            )}
            <span className="relative">{f.label}</span>
          </motion.button>
        ))}
      </div>

      {/* Mini calendrier visuel des dates de décembre */}
      <div className={`${theme.styles.card} p-4`}>
        <div className="text-xs font-extrabold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: p.muted }}>
          <Calendar className="w-4 h-4" /> Aperçu calendrier — Décembre 2026 (Démo)
        </div>
        <div className="grid grid-cols-5 gap-2">
          {SIMULATED_ACTIVITIES.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                setSelectedActivity(act);
                setConfirmConsent(false);
              }}
              className="p-2.5 text-left border rounded-xl transition-all hover:opacity-90"
              style={{
                borderColor: selectedActivity?.id === act.id ? p.primary : p.border,
                backgroundColor: p.bg,
              }}
            >
              <div className="text-xs font-extrabold" style={{ color: p.primary }}>
                {act.dateLabel.split(' ').slice(0, 3).join(' ')}
              </div>
              <div className="text-xs font-bold truncate mt-0.5">{act.typeLabel}</div>
              <div className="text-xs truncate" style={{ color: p.muted }}>
                {act.city}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Fiche détaillée + inscription avec confirmation explicite */}
      {selectedActivity && (
        <div className={`${theme.styles.card} p-6 space-y-4`} style={{ backgroundColor: p.tintViolet }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.primary }}>
                {selectedActivity.typeLabel} • Organisateur vérifié (démo)
              </span>
              <h2 className="mt-2 font-display font-bold text-xl">{selectedActivity.title}</h2>
              <p className="text-xs font-semibold mt-1" style={{ color: p.muted }}>
                {selectedActivity.organizer}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedActivity(null)}
              className="text-xs font-bold underline"
            >
              Fermer la fiche
            </button>
          </div>

          <p className="text-sm">{selectedActivity.description}</p>
          <div className="grid sm:grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-xl border" style={{ borderColor: p.border }}>
            <div>
              <strong>Date & heure :</strong> {selectedActivity.dateLabel} ({selectedActivity.timeLabel})
            </div>
            <div>
              <strong>Lieu :</strong> {selectedActivity.venue} ({selectedActivity.city})
            </div>
            <div className="sm:col-span-2">
              <strong>Conditions :</strong> {selectedActivity.requirements}
            </div>
          </div>

          {registeredIds.includes(selectedActivity.id) ? (
            <div className="p-3.5 rounded-xl bg-white border flex items-center gap-2 text-sm font-bold" style={{ borderColor: p.secondary, color: p.ink }}>
              <CheckCircle2 className="w-5 h-5" />
              Inscription confirmée (simulation locale — aucune transmission réelle en Phase 1).
            </div>
          ) : (
            <div className="space-y-3 bg-white p-4 rounded-xl border" style={{ borderColor: p.border }}>
              <label className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmConsent}
                  onChange={(e) => setConfirmConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Je confirme vouloir réserver une place pour cette activité de démonstration et j’accepte les
                  conditions de participation affichées ci-dessus.
                </span>
              </label>
              <button
                type="button"
                disabled={!confirmConsent}
                onClick={() => onRegister(selectedActivity.id)}
                className={`px-5 py-2.5 text-sm disabled:opacity-45 ${theme.styles.buttonPrimary}`}
              >
                Confirmer mon inscription (démo)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Liste des activités */}
      <motion.div layout className="grid md:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
        {filtered.map((act) => {
          const isReg = registeredIds.includes(act.id);
          return (
            <motion.div
              key={act.id}
              layout
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3, ease: theme.motion.ease }}
              className={`${theme.styles.cardInteractive} p-5 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={theme.styles.badge} style={{ backgroundColor: p.surfaceAlt }}>
                    {act.typeLabel}
                  </span>
                  {act.organizerVerifiedDemo && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: p.ink }}>
                      <ShieldCheck className="w-3.5 h-3.5" /> Organisateur vérifié (démo)
                    </span>
                  )}
                </div>

                <h3 className="mt-3 font-display font-bold text-lg">{act.title}</h3>
                <div className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> {act.dateLabel} • {act.timeLabel}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> {act.city} — {act.venue}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> {act.spotsRemaining} places restantes (démo)
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t flex items-center justify-between" style={{ borderColor: p.border }}>
                {isReg ? (
                  <span className="text-xs font-bold inline-flex items-center gap-1" style={{ color: p.ink }}>
                    <CheckCircle2 className="w-4 h-4" /> Inscrit (démo)
                  </span>
                ) : (
                  <span className="text-xs font-semibold" style={{ color: p.muted }}>
                    Confirmation requise
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedActivity(act);
                    setConfirmConsent(false);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-bold ${theme.styles.buttonPrimary}`}
                >
                  Voir & s’inscrire
                </button>
              </div>
            </motion.div>
          );
        })}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

