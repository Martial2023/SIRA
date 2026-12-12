import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Globe,
  Info,
  Mic,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { PwaTabId, SiraLanguageId } from '../../types/care4all';
import { SIMULATED_ACTIVITIES, SIRA_LANGUAGES } from '../../data/mockData';
import { SiraPortrait } from '../SiraPortrait';
import { useBackOr } from '../../routing';
import { theme } from '../../theme/theme';

/**
 * Interface de Sira — APERÇU NON CONNECTÉ.
 *
 * L'agent Sira est développé séparément par l'équipe (voir rapport §8 et §10.2-10.3).
 * Tant qu'il n'est pas intégré, cette vue :
 * - ne génère AUCUNE réponse (plus de routage par mots-clés) ;
 * - ne transmet ni n'enregistre les messages ;
 * - n'affiche aucun indicateur de « réflexion » simulé ;
 * - oriente uniquement vers les rubriques de l'application.
 *
 * Les composants de réponse (`sira`) et de confirmation d'action (`pendingAction`)
 * sont conservés pour l'intégration : ils seront alimentés par l'API Sira réelle.
 */

interface SiraMessage {
  id: string;
  sender: 'user' | 'sira' | 'system';
  text: string;
  sources?: string[];
  activityCardId?: string;
  pendingAction?: {
    type: 'register_activity';
    activityId: string;
    activityTitle: string;
    summary: string;
    status: 'awaiting_confirmation' | 'confirmed' | 'cancelled';
  };
}

interface PwaSiraViewProps {
  siraPortraitUrl: string | null;
  onConfirmActivityRegistration: (activityId: string) => void;
  onOpenTab: (tab: PwaTabId) => void;
}

const NOT_CONNECTED_NOTICE =
  'Mes réponses automatiques arrivent bientôt : votre message n’a été ni envoyé ni enregistré. En attendant, vous pouvez consulter les rubriques ci-dessous.';

const RESOURCE_SHORTCUTS: { tab: PwaTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { tab: 'apprendre', label: 'Santé & Conseils', icon: BookOpen },
  { tab: 'activites', label: 'Campagnes & Soins', icon: Calendar },
  { tab: 'protection', label: 'Aide & Protection', icon: ShieldAlert },
];

export const PwaSiraView: React.FC<PwaSiraViewProps> = ({
  siraPortraitUrl,
  onConfirmActivityRegistration,
  onOpenTab,
}) => {
  const [showIntro, setShowIntro] = useState(true);
  const [introStep, setIntroStep] = useState(0);
  const [selectedLang, setSelectedLang] = useState<SiraLanguageId>('fr');
  const [showSettings, setShowSettings] = useState(false);
  const [input, setInput] = useState('');
  const goBack = useBackOr('/app');

  const [messages, setMessages] = useState<SiraMessage[]>([
    {
      id: 'm-preview',
      sender: 'system',
      text: 'Bonjour, je suis Sira, l’agent de santé de Care4All. Je vous informe et vous oriente, sans poser de diagnostic ni prescrire de traitement. Mes réponses automatiques arrivent bientôt : en attendant, les rubriques ci-dessous sont disponibles.',
    },
  ]);

  const p = theme.palette;
  const activeLangObj = SIRA_LANGUAGES.find((l) => l.id === selectedLang) ?? SIRA_LANGUAGES[0];

  const handleSend = () => {
    const query = input.trim();
    if (!query) return;
    setInput('');
    const stamp = Date.now();
    // Le message reste uniquement dans l'état local de cet écran : rien n'est transmis ni conservé.
    setMessages((prev) => [
      ...prev,
      { id: `u-${stamp}`, sender: 'user', text: query },
      { id: `n-${stamp}`, sender: 'system', text: NOT_CONNECTED_NOTICE },
    ]);
  };

  const handleActionDecision = (msgId: string, decision: 'confirmed' | 'cancelled', activityId: string) => {
    if (decision === 'confirmed') {
      onConfirmActivityRegistration(activityId);
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.pendingAction
          ? { ...m, pendingAction: { ...m.pendingAction, status: decision } }
          : m
      )
    );
  };

  const introSteps = [
    {
      title: 'Rencontrer Sira',
      body: 'Sira est l’agent IA d’information et d’orientation en santé communautaire de Care4All. Son portrait officiel est utilisé exclusivement dans toute l’interface.',
    },
    {
      title: 'Ce que Sira fera (et ne fera pas)',
      body: 'Elle expliquera avec des mots simples, citera ses sources et préparera vos inscriptions uniquement après votre confirmation explicite. Elle ne pose aucun diagnostic médical et ne prescrit rien.',
    },
    {
      title: 'Bientôt disponible',
      body: 'L’agent Sira est en cours d’intégration. Cet écran présente son interface : aucun message n’est encore transmis ni enregistré.',
    },
  ];

  const resourceShortcuts = (
    <div className="flex flex-wrap gap-2">
      {RESOURCE_SHORTCUTS.map(({ tab, label, icon: Icon }) => (
        <button
          key={tab}
          type="button"
          onClick={() => onOpenTab(tab)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border bg-white"
          style={{ borderColor: p.border, borderRadius: '8px', color: p.ink }}
        >
          <Icon className="w-3.5 h-3.5" />
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Bandeau Sira supérieur */}
      <div className={`${theme.styles.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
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
          <SiraPortrait customUrl={siraPortraitUrl} size="md" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-lg sm:text-xl">Sira</h1>
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: p.tintOrange, color: p.ink }}
              >
                Agent de santé Sira de Care4All
              </span>
            </div>
            <p className="text-xs" style={{ color: p.muted }}>
              Agent IA d’orientation santé • Pas de diagnostic ni de prescription
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowIntro(true);
              setIntroStep(0);
            }}
            className="px-3 py-1.5 text-xs font-semibold border bg-white"
            style={{ borderColor: p.border, borderRadius: '8px' }}
          >
            Présentation (3 étapes)
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border bg-white"
            style={{
              borderColor: showSettings ? p.primary : p.border,
              color: showSettings ? p.primary : p.ink,
              borderRadius: '8px',
            }}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Langues
          </button>
        </div>
      </div>

      {/* Langues envisagées (aucune n'est encore opérationnelle) */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className={`${theme.styles.card} p-5 space-y-4`} style={{ backgroundColor: p.tintViolet }}>
              <div>
                <h2 className="font-display font-bold text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4" /> Langues envisagées
                </h2>
                <p className="text-xs mt-0.5" style={{ color: p.muted }}>
                  Le français sera la première langue. Les langues nationales seront activées uniquement après
                  validation linguistique et tests avec des locuteurs natifs.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-2">
                {SIRA_LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setSelectedLang(lang.id)}
                    aria-pressed={selectedLang === lang.id}
                    className="text-left p-2.5 rounded-xl border bg-white transition-all"
                    style={{
                      borderColor: selectedLang === lang.id ? p.primary : p.border,
                      boxShadow: selectedLang === lang.id ? `0 0 0 1px ${p.primary}` : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{lang.label}</span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: lang.status === 'disponible_demo' ? p.tintTurquoise : p.tintOrange,
                          color: p.ink,
                        }}
                      >
                        {lang.status === 'disponible_demo' ? 'Prévue en premier' : 'À valider'}
                      </span>
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: p.muted }}>
                      {lang.nativeName}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Présentation facultative en 3 étapes */}
      {showIntro ? (
        <div className={`${theme.styles.card} p-6 sm:p-8 text-center max-w-2xl mx-auto space-y-5`}>
          <div className="flex justify-center">
            <SiraPortrait customUrl={siraPortraitUrl} size="xl" />
          </div>
          <div className="flex justify-center gap-2" aria-hidden="true">
            {introSteps.map((s, idx) => (
              <span
                key={s.title}
                className="h-2 rounded-full transition-all"
                style={{
                  width: introStep === idx ? '28px' : '10px',
                  backgroundColor: introStep === idx ? p.primary : p.border,
                }}
              />
            ))}
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.primary }}>
              Étape {introStep + 1} / 3 • Présentation facultative
            </div>
            <h2 className={`mt-1 text-2xl ${theme.styles.sectionTitle}`}>{introSteps[introStep].title}</h2>
            <p className="mt-2 text-sm sm:text-base max-w-lg mx-auto" style={{ color: p.muted }}>
              {introSteps[introStep].body}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="px-4 py-2 text-xs font-bold underline"
              style={{ color: p.muted }}
            >
              Passer
            </button>
            {introStep < 2 ? (
              <button
                type="button"
                onClick={() => setIntroStep((s) => s + 1)}
                className={`px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
              >
                Continuer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className={`px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
              >
                Voir l’interface
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Interface conversationnelle (aperçu) */
        <div className={`${theme.styles.card} overflow-hidden flex flex-col`}>
          <div
            className="p-4 sm:p-5 space-y-4 max-h-[460px] overflow-y-auto"
            style={{ backgroundColor: p.bg }}
            aria-live="polite"
          >
            {messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <div
                    key={msg.id}
                    role="note"
                    className="p-3.5 rounded-xl border text-sm space-y-3"
                    style={{ backgroundColor: p.surface, borderColor: p.border }}
                  >
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: p.primary }} />
                      <p>{msg.text}</p>
                    </div>
                    {msg.id !== 'm-preview' && resourceShortcuts}
                  </div>
                );
              }

              const isUser = msg.sender === 'user';
              const linkedActivity = msg.activityCardId
                ? SIMULATED_ACTIVITIES.find((a) => a.id === msg.activityCardId)
                : null;

              return (
                <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && <SiraPortrait customUrl={siraPortraitUrl} size="sm" />}

                  <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                    <div
                      className="p-3.5 sm:p-4 text-sm leading-relaxed border"
                      style={{
                        backgroundColor: isUser ? p.primary : p.surface,
                        color: isUser ? '#FFFFFF' : p.ink,
                        borderColor: isUser ? p.primary : p.border,
                        borderRadius: '14px',
                      }}
                    >
                      <p>{msg.text}</p>
                      {!isUser && msg.sources && msg.sources.length > 0 && (
                        <div
                          className="mt-2.5 pt-2 border-t text-xs"
                          style={{ borderColor: p.border, color: p.muted }}
                        >
                          Sources : {msg.sources.join(' • ')}
                        </div>
                      )}
                    </div>

                    {/* Récapitulatif + confirmation explicite avant toute action (alimenté par l'API Sira) */}
                    {linkedActivity && msg.pendingAction && (
                      <div className={`${theme.styles.card} p-4 space-y-3`} style={{ backgroundColor: p.tintYellow }}>
                        <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                          Récapitulatif avant action (confirmation requise)
                        </div>
                        <div>
                          <div className="font-display font-bold text-sm">{msg.pendingAction.activityTitle}</div>
                          <div className="text-xs mt-0.5" style={{ color: p.muted }}>
                            {msg.pendingAction.summary}
                          </div>
                        </div>

                        {msg.pendingAction.status === 'awaiting_confirmation' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleActionDecision(msg.id, 'confirmed', msg.pendingAction!.activityId)}
                              className={`px-3.5 py-1.5 text-xs font-bold ${theme.styles.buttonPrimary}`}
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleActionDecision(msg.id, 'cancelled', msg.pendingAction!.activityId)}
                              className="px-3.5 py-1.5 text-xs font-bold border bg-white"
                              style={{ borderColor: p.border, borderRadius: '8px' }}
                            >
                              Annuler
                            </button>
                          </div>
                        )}

                        {msg.pendingAction.status === 'confirmed' && (
                          <div className="flex items-center gap-2 text-xs font-bold" style={{ color: p.ink }}>
                            <CheckCircle2 className="w-4 h-4" style={{ color: p.secondary }} />
                            Fiche ouverte : l’inscription ne sera enregistrée qu’après confirmation par Care4All.
                          </div>
                        )}

                        {msg.pendingAction.status === 'cancelled' && (
                          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: p.muted }}>
                            <AlertCircle className="w-4 h-4" />
                            Action annulée — rien n’a été transmis.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rubriques disponibles dès maintenant */}
          <div className="px-4 py-2.5 border-t bg-white space-y-1.5" style={{ borderColor: p.border }}>
            <div className="text-xs font-bold" style={{ color: p.muted }}>
              Disponible dès maintenant dans Care4All :
            </div>
            {resourceShortcuts}
          </div>

          {/* Barre de saisie */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 sm:p-4 border-t bg-white flex items-center gap-2"
            style={{ borderColor: p.border }}
          >
            <button
              type="button"
              disabled
              className="p-2.5 border shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: p.border, backgroundColor: p.surfaceAlt, color: p.ink, borderRadius: '10px' }}
              aria-label="Micro — disponible lorsque Sira sera connectée"
              title="Micro — disponible lorsque Sira sera connectée"
            >
              <Mic className="w-4 h-4" />
            </button>

            <label htmlFor="sira-input" className="sr-only">
              Message pour Sira
            </label>
            <input
              id="sira-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Écrire à Sira (${activeLangObj.label})…`}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border bg-white"
              style={{ borderColor: p.border, borderRadius: '10px' }}
            />

            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Envoyer</span>
            </button>
          </form>

          <div
            className="px-4 py-2 text-xs flex items-start gap-2 border-t"
            style={{ backgroundColor: p.surfaceAlt, borderColor: p.border, color: p.muted }}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Sira n’établit aucun diagnostic et ne prescrit aucun traitement. En cas d’urgence ou de danger immédiat,
              rendez-vous au centre de santé ou au commissariat le plus proche.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
