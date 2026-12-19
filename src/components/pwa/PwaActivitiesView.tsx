import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, Calendar, CalendarSearch, CheckCircle2, Loader2, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useBackOr } from '../../routing';
import { theme } from '../../theme/theme';
import { useSession } from '../../lib/session';
import { BadgeDemo, EtatErreur, EtatVide, SqueletteCarte } from '../ui';
import {
  activitesApi,
  CarteActivite,
  chargerDetail,
  FiltreActivite,
  messageErreurInscription,
  useActivites,
  useMesInscriptions,
} from '../../api/activites';

const FILTERS: { id: FiltreActivite; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'collecte_sang', label: 'Collectes de sang' },
  { id: 'depistage', label: 'Dépistages' },
  { id: 'sensibilisation', label: 'Sensibilisations' },
  { id: 'campagne', label: 'Campagnes' },
];

type EnvoiInscription = { etat: 'repos' } | { etat: 'envoi' } | { etat: 'erreur'; message: string } | { etat: 'succes'; message: string };

/**
 * Campagnes & Soins : campagnes publiées (NestJS → Neon). Une inscription n'est annoncée qu'après
 * la réponse du serveur ; en mode aperçu, aucune inscription n'est simulée.
 */
export const PwaActivitiesView: React.FC = () => {
  const [filter, setFilter] = useState<FiltreActivite>('all');
  const [selectedActivity, setSelectedActivity] = useState<CarteActivite | null>(null);
  const [detailErreur, setDetailErreur] = useState(false);
  const [confirmConsent, setConfirmConsent] = useState(false);
  const [envoi, setEnvoi] = useState<EnvoiInscription>({ etat: 'repos' });
  const [params, setParams] = useSearchParams();
  const session = useSession();
  const etat = useActivites(filter);
  const inscriptions = useMesInscriptions(session.statut === 'connecte');

  const p = theme.palette;
  const goBack = useBackOr('/app');
  const cartes = etat.etat === 'pret' ? etat.cartes : [];
  const demonstration = etat.etat === 'pret' && etat.demonstration;

  const ouvrir = (carte: CarteActivite) => {
    setSelectedActivity(carte);
    setConfirmConsent(false);
    setEnvoi({ etat: 'repos' });
    setDetailErreur(false);
    chargerDetail(carte)
      .then((d) => setSelectedActivity((s) => (s?.id === carte.id ? d : s)))
      .catch(() => setDetailErreur(true));
  };

  // Lien stable `/app/campagnes?campagne=<slug>` (partage, futur Sira) : ouvre la fiche publiée.
  const lien = params.get('campagne');
  useEffect(() => {
    if (!lien || selectedActivity?.slug === lien) return;
    activitesApi
      .detail(lien)
      .then((d) => {
        setSelectedActivity(d);
        setConfirmConsent(false);
        setEnvoi({ etat: 'repos' });
      })
      .catch(() => setDetailErreur(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lien]);

  const fermer = () => {
    setSelectedActivity(null);
    if (params.has('campagne')) {
      params.delete('campagne');
      setParams(params, { replace: true });
    }
  };

  const inscrire = async (carte: CarteActivite) => {
    setEnvoi({ etat: 'envoi' });
    try {
      const r = await activitesApi.inscrire(carte.id);
      inscriptions.setIds((s) => new Set(s).add(r.campagneId));
      setEnvoi({ etat: 'succes', message: 'Inscription enregistrée par Care4All.' });
      inscriptions.recharger();
    } catch (e) {
      setEnvoi({ etat: 'erreur', message: messageErreurInscription(e) });
    }
  };

  const annuler = async (carte: CarteActivite) => {
    setEnvoi({ etat: 'envoi' });
    try {
      await activitesApi.annuler(carte.id);
      inscriptions.setIds((s) => {
        const n = new Set(s);
        n.delete(carte.id);
        return n;
      });
      setEnvoi({ etat: 'succes', message: 'Inscription annulée.' });
      setConfirmConsent(false);
    } catch (e) {
      setEnvoi({ etat: 'erreur', message: messageErreurInscription(e) });
    }
  };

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
            <span className={theme.styles.badge} style={{ backgroundColor: demonstration ? p.tintOrange : p.tintTurquoise, color: p.ink }}>
              {demonstration ? 'Calendrier communautaire • Démonstration (aperçu)' : 'Calendrier communautaire • Campagnes publiées'}
            </span>
            <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
              Activités, dépistages & campagnes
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

      {/* Mini calendrier visuel des prochaines dates */}
      {cartes.length > 0 && (
        <div className={`${theme.styles.card} p-4`}>
          <div className="text-xs font-extrabold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: p.muted }}>
            <Calendar className="w-4 h-4" /> Prochaines dates{demonstration ? ' (Démo)' : ''}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {cartes.slice(0, 10).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => ouvrir(act)}
                className="p-2.5 text-left border rounded-xl transition-all hover:opacity-90 min-w-0"
                style={{
                  borderColor: selectedActivity?.id === act.id ? p.primary : p.border,
                  backgroundColor: p.bg,
                }}
              >
                <div className="text-xs font-extrabold truncate" style={{ color: p.primary }}>
                  {act.dateLabel.split(' ').slice(0, 3).join(' ')}
                </div>
                <div className="text-xs font-bold truncate mt-0.5">{act.typeLabel}</div>
                <div className="text-xs truncate" style={{ color: p.muted }}>
                  {act.ville}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {detailErreur && !selectedActivity && (
        <EtatErreur titre="Campagne introuvable" message="Cette campagne n’est pas (ou plus) publiée sur Care4All." />
      )}

      {/* Fiche détaillée + inscription avec confirmation explicite */}
      {selectedActivity && (
        <div className={`${theme.styles.card} p-6 space-y-4`} style={{ backgroundColor: p.tintViolet }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.primary }}>
                {selectedActivity.typeLabel}
                {selectedActivity.organisateurVerifie
                  ? ' • Organisateur vérifié'
                  : selectedActivity.signalee
                    ? ' • Signalée par Care4All'
                    : selectedActivity.demonstration
                      ? ' • Démonstration'
                      : ''}
              </span>
              <h2 className="mt-2 font-display font-bold text-xl">{selectedActivity.titre}</h2>
              <p className="text-xs font-semibold mt-1" style={{ color: p.muted }}>
                {selectedActivity.organisateur}
              </p>
            </div>
            <button type="button" onClick={fermer} className="text-xs font-bold underline">
              Fermer la fiche
            </button>
          </div>

          {selectedActivity.description ? (
            <p className="text-sm whitespace-pre-line">{selectedActivity.description}</p>
          ) : detailErreur ? (
            <p className="text-sm" style={{ color: p.muted }}>Le détail de la campagne n’a pas pu être chargé.</p>
          ) : (
            <p className="text-sm inline-flex items-center gap-2" style={{ color: p.muted }}>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Chargement du détail…
            </p>
          )}
          <div className="grid sm:grid-cols-2 gap-3 text-xs bg-white p-3.5 rounded-xl border" style={{ borderColor: p.border }}>
            <div>
              <strong>Date & heure :</strong> {selectedActivity.dateLabel} ({selectedActivity.heureLabel})
            </div>
            <div>
              <strong>Lieu :</strong> {selectedActivity.lieu} ({selectedActivity.ville})
            </div>
            {selectedActivity.conditions && (
              <div className="sm:col-span-2">
                <strong>Conditions :</strong> {selectedActivity.conditions}
              </div>
            )}
            <div className="sm:col-span-2">
              <strong>Participation :</strong> {selectedActivity.tarif ?? 'Gratuite'}
              {selectedActivity.placesRestantes != null && ` • ${selectedActivity.placesRestantes} place(s) restante(s)`}
            </div>
          </div>

          {selectedActivity.demonstration ? (
            <div role="note" className="p-3.5 rounded-xl bg-white border text-sm flex items-start gap-2" style={{ borderColor: p.border }}>
              <AlertCircle className="w-5 h-5 shrink-0" style={{ color: p.primary }} aria-hidden="true" />
              <span>
                <strong>Exemple fictif de démonstration</strong> : cette campagne n’existe pas. Aucune inscription n’est possible ni
                simulée.
              </span>
            </div>
          ) : selectedActivity.signalee ? (
            <div role="note" className="p-4 rounded-xl bg-white border text-sm space-y-2" style={{ borderColor: p.border }}>
              <p className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" style={{ color: p.primary }} aria-hidden="true" />
                <span>
                  <strong>Care4All n’est pas l’organisateur</strong> de cette campagne et n’est pas partenaire de{' '}
                  {selectedActivity.organisateur}. Nous la signalons pour vous informer : aucune inscription ne se fait
                  ici. Renseignez-vous auprès de l’organisateur ou du centre de santé le plus proche.
                </span>
              </p>
              <p className="text-xs" style={{ color: p.muted }}>
                Source :{' '}
                <a href={selectedActivity.signalee.url} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                  {selectedActivity.signalee.nom}
                </a>{' '}
                (consultée le {new Date(selectedActivity.signalee.verifieeLe).toLocaleDateString('fr-FR')}).
              </p>
            </div>
          ) : !selectedActivity.inscriptionsOuvertes ? (
            <div role="note" className="p-3.5 rounded-xl bg-white border text-sm" style={{ borderColor: p.border }}>
              Les inscriptions ne se font pas via Care4All pour cette campagne.
            </div>
          ) : inscriptions.ids.has(selectedActivity.id) ? (
            <div className="space-y-3 bg-white p-4 rounded-xl border" style={{ borderColor: p.secondary }}>
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: p.ink }}>
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                Vous êtes inscrit·e : inscription confirmée par Care4All.
              </div>
              <button
                type="button"
                disabled={envoi.etat === 'envoi'}
                onClick={() => annuler(selectedActivity)}
                className="text-xs font-bold underline disabled:opacity-50"
              >
                Annuler mon inscription
              </button>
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
                  Je confirme vouloir réserver une place pour cette activité et j’accepte les conditions de participation
                  affichées ci-dessus.
                </span>
              </label>
              <button
                type="button"
                disabled={!confirmConsent || envoi.etat === 'envoi' || selectedActivity.placesRestantes === 0}
                onClick={() => inscrire(selectedActivity)}
                aria-busy={envoi.etat === 'envoi'}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-45 ${theme.styles.buttonPrimary}`}
              >
                {envoi.etat === 'envoi' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {selectedActivity.placesRestantes === 0 ? 'Complet' : 'Confirmer mon inscription'}
              </button>
            </div>
          )}

          {(envoi.etat === 'erreur' || envoi.etat === 'succes') && (
            <p role={envoi.etat === 'erreur' ? 'alert' : 'status'} className="text-sm font-semibold" style={{ color: p.ink }}>
              {envoi.message}
            </p>
          )}
        </div>
      )}

      {/* Liste des activités */}
      {etat.etat === 'chargement' && (
        <div className="grid md:grid-cols-2 gap-4">
          <SqueletteCarte />
          <SqueletteCarte />
        </div>
      )}
      {etat.etat === 'erreur' && (
        <EtatErreur message="Les campagnes n’ont pas pu être chargées. Vérifiez votre connexion." onReessayer={etat.reessayer} />
      )}
      {etat.etat === 'pret' && cartes.length === 0 && (
        <EtatVide
          titre="Aucune campagne publiée pour le moment"
          message={
            filter === 'all'
              ? 'Les campagnes apparaîtront ici dès qu’une organisation vérifiée en publiera une.'
              : 'Aucune campagne de ce type n’est publiée pour le moment. Essayez un autre filtre.'
          }
          icone={<CalendarSearch className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
          teinte="menthe"
          action={filter === 'all' ? undefined : { libelle: 'Voir toutes les campagnes', onClick: () => setFilter('all') }}
        />
      )}
      <motion.div layout className="grid md:grid-cols-2 gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {cartes.map((act) => {
            const isReg = inscriptions.ids.has(act.id);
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
                    {act.organisateurVerifie ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: p.ink }}>
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Organisateur vérifié
                      </span>
                    ) : act.signalee ? (
                      <span className="text-xs font-bold" style={{ color: p.ink }}>
                        Signalée • source officielle
                      </span>
                    ) : act.demonstration ? (
                      <BadgeDemo />
                    ) : null}
                  </div>

                  <h3 className="mt-3 font-display font-bold text-lg">{act.titre}</h3>
                  <div className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> {act.dateLabel} • {act.heureLabel}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {act.ville} — {act.lieu}
                    </div>
                    {act.placesRestantes != null && (
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" /> {act.placesRestantes} place(s) restante(s){act.demonstration ? ' (démo)' : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t flex items-center justify-between" style={{ borderColor: p.border }}>
                  {isReg ? (
                    <span className="text-xs font-bold inline-flex items-center gap-1" style={{ color: p.ink }}>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Inscrit·e
                    </span>
                  ) : (
                    <span className="text-xs font-semibold" style={{ color: p.muted }}>
                      {act.demonstration ? 'Démonstration' : act.inscriptionsOuvertes ? 'Confirmation requise' : act.organisateur}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => ouvrir(act)}
                    className={`px-3.5 py-1.5 text-xs font-bold ${theme.styles.buttonPrimary}`}
                  >
                    {act.inscriptionsOuvertes ? 'Voir & s’inscrire' : 'Voir la campagne'}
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
