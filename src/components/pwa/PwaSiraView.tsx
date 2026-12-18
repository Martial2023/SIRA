import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeInfo,
  BookOpen,
  Calendar,
  Clock,
  Globe,
  Info,
  MapPin,
  Mic,
  Phone,
  RotateCcw,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Square,
  Stethoscope,
  Trash2,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PwaTabId } from '../../types/care4all';
import { SiraPortrait } from '../SiraPortrait';
import { useBackOr } from '../../routing';
import { theme } from '../../theme/theme';
import { ApiError } from '../../api/http';
import { siraApi, attendreReponseSira } from '../../api/sira';
import {
  LANGUES_TEXTE_SIRA,
  LANGUES_VOIX_SIRA,
  LIBELLES_LANGUES_SIRA,
  type EtatSira,
  type LangueSira,
  type OrientationSira,
  type ReponseSira,
} from '../../api/contrats-sira';
import { ServiceNonConnecteError } from '../../lib/auth';
import { useSession } from '../../lib/session';
import {
  DUREE_MAX_NOTE_SECONDES,
  MESSAGES_ERREUR_MICRO,
  enregistrementPossible,
  formaterDuree,
  langueLisible,
  useEnregistreurVocal,
  useLectureVocale,
  type NoteVocale,
} from '../../lib/voix';

/**
 * Sira, agent de santé de Care4All, reliée à l'API Sira par NestJS (la clé de service reste sur le serveur).
 *
 * - Questions écrites (français, anglais) et notes vocales (français, anglais, fon, éwé).
 * - Mode asynchrone : « Sira réfléchit… » s'affiche pendant l'attente réelle (15 à 35 s pour un texte, ~90 s pour
 *   une note vocale en fon ou en éwé, jusqu'à 3 min au réveil des modèles).
 * - Réponses : texte, sources (fiches de la base de connaissance), orientations, alerte d'urgence, audio.
 * - Les orientations de l'annuaire de démonstration de Sira sont toujours signalées comme fictives.
 * - Aucune réponse n'est jamais inventée : sans Sira, l'écran le dit.
 */

type MessageSira =
  | { id: string; type: 'utilisateur'; texte: string; audio?: { url: string; dureeSecondes: number }; transcription?: string; transcriptionFr?: string }
  | { id: string; type: 'attente'; depuis: number; vocal: boolean }
  | { id: string; type: 'sira'; reponse: ReponseSira; audioUrl?: string }
  | { id: string; type: 'historique'; role: 'utilisateur' | 'sira'; texte: string }
  | { id: string; type: 'systeme'; texte: string; ton?: 'info' | 'erreur' };

interface PwaSiraViewProps {
  siraPortraitUrl: string | null;
  onOpenTab: (tab: PwaTabId) => void;
}

const ACCUEIL =
  'Bonjour, je suis Sira, l’agent de santé de Care4All. Je vous informe et vous oriente, sans poser de diagnostic ni prescrire de traitement. Posez votre question par écrit, ou envoyez une note vocale en français, anglais, fon ou éwé.';

const RESOURCE_SHORTCUTS: { tab: PwaTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { tab: 'apprendre', label: 'Santé & Conseils', icon: BookOpen },
  { tab: 'activites', label: 'Campagnes & Soins', icon: Calendar },
  { tab: 'protection', label: 'Aide & Protection', icon: ShieldAlert },
];

const LIBELLES_ETAT: Record<EtatSira, { texte: string; fond: string }> = {
  pret: { texte: 'Disponible', fond: '#DDF5F2' },
  reveil: { texte: 'Se réveille (1 à 3 min)', fond: '#FFF0DA' },
  panne: { texte: 'Momentanément indisponible', fond: '#FCE5EF' },
  non_configuree: { texte: 'Pas encore connectée', fond: '#F3EDE2' },
};

const code = (e: unknown) => (e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : undefined);

function messageErreur(e: unknown): string {
  if (e instanceof ServiceNonConnecteError || code(e) === 'SIRA_NON_CONNECTE') return 'Sira n’est pas encore connectée : votre message n’a été ni envoyé ni enregistré.';
  if (code(e) === 'SIRA_REVEIL') return 'Sira se réveille : réessayez dans une minute.';
  if (e instanceof ApiError && e.status === 429) return 'Vous avez envoyé beaucoup de messages en peu de temps. Patientez quelques minutes.';
  if (e instanceof ApiError && e.status === 401) return 'Votre session a expiré : reconnectez-vous pour continuer.';
  if (e instanceof ApiError && e.message) return e.message;
  return 'Sira ne répond pas pour le moment. Vérifiez votre connexion puis réessayez.';
}

/** Audio renvoyé par Sira (base64) → URL locale lisible par `<audio>`. */
function urlAudio(a: { type: string; base64: string }): string | undefined {
  try {
    const binaire = atob(a.base64);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i);
    return URL.createObjectURL(new Blob([octets], { type: a.type }));
  } catch {
    return undefined;
  }
}

/** Mise en forme minimale du texte de Sira (gras `**…**`, listes `*`, `-`, `1.`), sans HTML injecté. */
const enGras = (ligne: string) =>
  ligne.split(/\*\*(.+?)\*\*/g).map((morceau, i) => (i % 2 ? <strong key={i}>{morceau}</strong> : morceau));

/** Texte sans marques de mise en forme, pour la lecture à voix haute. */
const sansMarques = (t: string) => t.replace(/\*+/g, '').replace(/^\s*[-•]\s+/gm, '');

export const TexteSira: React.FC<{ texte: string }> = ({ texte }) => (
  <div className="space-y-1.5">
    {texte
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, i) => {
        const puce = l.match(/^[*\-•]\s+(.*)$/);
        const numero = l.match(/^(\d+)[.)]\s+(.*)$/);
        if (puce) return <p key={i} className="pl-4 -indent-3">• {enGras(puce[1])}</p>;
        if (numero) return <p key={i} className="pl-4 -indent-3">{numero[1]}. {enGras(numero[2])}</p>;
        return <p key={i}>{enGras(l)}</p>;
      })}
  </div>
);

const TYPES_ORIENTATION: Record<OrientationSira['type'], { libelle: string; icone: React.ComponentType<{ className?: string }> }> = {
  professionnel: { libelle: 'Professionnel de santé', icone: Stethoscope },
  structure: { libelle: 'Structure de santé', icone: MapPin },
  campagne: { libelle: 'Campagne', icone: Calendar },
};

const CarteOrientation: React.FC<{ o: OrientationSira }> = ({ o }) => {
  const p = theme.palette;
  const T = TYPES_ORIENTATION[o.type];
  const lieu = [o.lieu, o.adresse, o.quartier, o.ville, o.pays].filter(Boolean).join(', ');
  const date = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : null);
  return (
    <li className="rounded-xl border bg-white p-3 space-y-1.5 text-xs" style={{ borderColor: o.demo ? '#F5C2D7' : p.border }}>
      <div className="flex flex-wrap items-center gap-1.5">
        <T.icone className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="font-bold uppercase tracking-wide text-[0.6875rem]" style={{ color: p.muted }}>
          {T.libelle}
        </span>
        {o.demo && (
          <span className="ml-auto rounded-full bg-[#FCE5EF] px-2 py-0.5 font-bold text-[0.6875rem]" title="Fiche fictive de l’annuaire de démonstration de Sira">
            Exemple fictif (démo)
          </span>
        )}
      </div>
      <p className="font-display font-bold text-sm">{o.nom}</p>
      {(o.specialite || o.typeStructure) && <p>{o.specialite ?? o.typeStructure}</p>}
      {o.description && <p style={{ color: p.muted }}>{o.description}</p>}
      {lieu && (
        <p className="flex items-start gap-1">
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" /> {lieu}
        </p>
      )}
      {(o.debut || o.fin) && (
        <p className="flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> {[date(o.debut), date(o.fin)].filter(Boolean).join(' → ')}
        </p>
      )}
      {o.horaires && (
        <p className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {o.horaires}
        </p>
      )}
      {o.teleconsultation && (
        <p className="flex items-center gap-1">
          <Video className="w-3.5 h-3.5" aria-hidden="true" /> Téléconsultation possible
        </p>
      )}
      {o.langues.length > 0 && <p>Langues : {o.langues.map((l) => LIBELLES_LANGUES_SIRA[l as LangueSira] ?? l).join(', ')}</p>}
      {/* Pas de numéro cliquable pour une fiche fictive : on n'appelle pas un contact de démonstration */}
      {(o.telephone || o.contact) &&
        (o.demo ? (
          <p className="flex items-center gap-1" style={{ color: p.muted }}>
            <Phone className="w-3.5 h-3.5" aria-hidden="true" /> {o.telephone ?? o.contact} (fictif)
          </p>
        ) : (
          <a className="flex items-center gap-1 font-bold underline" href={o.telephone ? `tel:${o.telephone.replace(/[^+\d]/g, '')}` : undefined}>
            <Phone className="w-3.5 h-3.5" aria-hidden="true" /> {o.telephone ?? o.contact}
          </a>
        ))}
      {o.lien && !o.demo && (
        <a className="inline-block font-bold underline" href={o.lien} target="_blank" rel="noopener noreferrer">
          En savoir plus
        </a>
      )}
    </li>
  );
};

export const PwaSiraView: React.FC<PwaSiraViewProps> = ({ siraPortraitUrl, onOpenTab }) => {
  const session = useSession();
  const ville = session.statut === 'connecte' ? session.utilisateur.localite : undefined;
  const [showIntro, setShowIntro] = useState(true);
  const [introStep, setIntroStep] = useState(0);
  const [langue, setLangue] = useState<LangueSira>('fr');
  const [showSettings, setShowSettings] = useState(false);
  const [input, setInput] = useState('');
  const [etat, setEtat] = useState<EtatSira | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [maintenant, setMaintenant] = useState(Date.now());
  const goBack = useBackOr('/app');
  const p = theme.palette;

  const [messages, setMessages] = useState<MessageSira[]>([{ id: 'accueil', type: 'systeme', texte: ACCUEIL }]);
  const enregistreur = useEnregistreurVocal();
  const lecture = useLectureVocale();
  const [lectureAuto, setLectureAuto] = useState(false);
  const urlsAudio = useRef<string[]>([]);
  const finConversation = useRef<HTMLDivElement>(null);
  const arret = useRef({ annule: false });
  const lectureAutoRef = useRef(lectureAuto);
  lectureAutoRef.current = lectureAuto;
  const langueEcrite = LANGUES_TEXTE_SIRA.includes(langue);

  // Ouverture : réveil anticipé de Sira, état, et reprise de la conversation en cours
  useEffect(() => {
    const a = { annule: false };
    arret.current = a;
    siraApi.reveiller().catch(() => undefined);
    siraApi
      .etat()
      .then((r) => !a.annule && setEtat(r.etat))
      .catch((e) => !a.annule && setEtat(e instanceof ServiceNonConnecteError ? 'non_configuree' : 'panne'));
    siraApi
      .historique()
      .then((h) => {
        if (a.annule || !h.length) return;
        setShowIntro(false);
        setMessages((prev) => [
          ...prev,
          { id: 'reprise', type: 'systeme', texte: 'Reprise de votre conversation avec Sira.' },
          ...h.map((m, i) => ({ id: `h-${i}`, type: 'historique' as const, role: m.role, texte: m.texte })),
        ]);
      })
      .catch(() => undefined);
    const urls = urlsAudio.current;
    return () => {
      a.annule = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Chronomètre de l'attente (affiché dans « Sira réfléchit… »)
  const enAttente = messages.some((m) => m.type === 'attente');
  useEffect(() => {
    if (!enAttente) return;
    const t = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [enAttente]);

  useEffect(() => {
    finConversation.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length]);

  const garderUrl = (u?: string) => {
    if (u) urlsAudio.current.push(u);
    return u;
  };

  const lireReponse = useCallback(
    (id: string, r: ReponseSira, audioUrl?: string) => {
      if (audioUrl) {
        lecture.arreter();
        void new Audio(audioUrl).play().catch(() => undefined);
        return;
      }
      lecture.lire(id, sansMarques(r.reponse), r.langue);
    },
    [lecture],
  );

  /** Attend la réponse d'une tâche et remplace la bulle d'attente. */
  const recevoir = async (attenteId: string, envoi: () => Promise<{ tache: string; intervalleSecondes: number }>, utilisateurId?: string) => {
    setEnvoiEnCours(true);
    try {
      const tache = await envoi();
      const suivi = await attendreReponseSira(tache, arret.current);
      if (arret.current.annule) return;
      if (suivi.statut === 'terminee') {
        const r = suivi.reponse;
        const audioUrl = r.audio ? garderUrl(urlAudio(r.audio)) : undefined;
        setEtat('pret');
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id === attenteId) return { id: attenteId, type: 'sira', reponse: r, audioUrl };
            if (utilisateurId && m.id === utilisateurId && m.type === 'utilisateur') return { ...m, transcription: r.transcription, transcriptionFr: r.transcriptionFr };
            return m;
          }),
        );
        if (lectureAutoRef.current) lireReponse(attenteId, r, audioUrl);
      } else {
        const texte = suivi.statut === 'erreur' ? suivi.message : 'Sira n’a pas répondu.';
        setMessages((prev) => prev.map((m) => (m.id === attenteId ? { id: attenteId, type: 'systeme', texte, ton: 'erreur' } : m)));
      }
    } catch (e) {
      if (code(e) === 'SIRA_NON_CONNECTE' || e instanceof ServiceNonConnecteError) setEtat('non_configuree');
      setMessages((prev) => prev.map((m) => (m.id === attenteId ? { id: attenteId, type: 'systeme', texte: messageErreur(e), ton: 'erreur' } : m)));
    } finally {
      setEnvoiEnCours(false);
    }
  };

  const handleSend = () => {
    const question = input.trim();
    if (!question || envoiEnCours || !langueEcrite) return;
    setInput('');
    const stamp = Date.now();
    lecture.arreter();
    setMessages((prev) => [...prev, { id: `u-${stamp}`, type: 'utilisateur', texte: question }, { id: `a-${stamp}`, type: 'attente', depuis: stamp, vocal: false }]);
    void recevoir(`a-${stamp}`, () => siraApi.envoyer(question, { langue, ville }));
  };

  const envoyerNoteVocale = (note: NoteVocale | null) => {
    if (!note || envoiEnCours) return;
    garderUrl(note.url);
    const stamp = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: `v-${stamp}`, type: 'utilisateur', texte: 'Note vocale', audio: { url: note.url, dureeSecondes: note.dureeSecondes } },
      { id: `a-${stamp}`, type: 'attente', depuis: stamp, vocal: true },
    ]);
    void recevoir(`a-${stamp}`, () => siraApi.envoyerVoix(note.blob, langue, ville), `v-${stamp}`);
  };

  // Durée maximale atteinte : la note est envoyée comme si l'on avait appuyé sur « Envoyer la note »
  useEffect(() => {
    if (enregistreur.noteAutoArretee) {
      envoyerNoteVocale(enregistreur.noteAutoArretee);
      enregistreur.consommerNoteAuto();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enregistreur.noteAutoArretee]);

  const nouvelleConversation = async () => {
    if (!window.confirm('Effacer cette conversation ? Elle sera aussi supprimée chez Sira.')) return;
    try {
      await siraApi.effacer();
      lecture.arreter();
      setMessages([{ id: `accueil-${Date.now()}`, type: 'systeme', texte: 'Conversation effacée. Vous pouvez poser une nouvelle question.' }]);
    } catch (e) {
      setMessages((prev) => [...prev, { id: `e-${Date.now()}`, type: 'systeme', texte: messageErreur(e), ton: 'erreur' }]);
    }
  };

  /** Bouton « Écouter / Arrêter » : audio de Sira s'il existe, sinon voix de l'appareil (fr, en). */
  const boutonEcoute = (id: string, texte: string, langueTexte: string, audioUrl?: string) => {
    if (audioUrl) return null; // lecteur audio affiché à la place
    if (!lecture.disponible) return null;
    const possible = langueLisible(langueTexte);
    const enCours = lecture.lectureId === id;
    return (
      <button
        type="button"
        disabled={!possible}
        onClick={() => (enCours ? lecture.arreter() : lecture.lire(id, sansMarques(texte), langueTexte))}
        aria-pressed={enCours}
        title={possible ? undefined : 'Lecture à voix haute indisponible dans cette langue sur cet appareil'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold border bg-white disabled:opacity-50"
        style={{ borderColor: enCours ? p.primary : p.border, color: enCours ? p.primary : p.ink, borderRadius: '8px' }}
      >
        {enCours ? <Square className="w-3.5 h-3.5" aria-hidden="true" /> : <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />}
        {enCours ? 'Arrêter la lecture' : 'Écouter'}
      </button>
    );
  };

  const introSteps = [
    {
      title: 'Rencontrer Sira',
      body: 'Sira est l’agent IA d’information et d’orientation en santé communautaire de Care4All. Vous pouvez lui écrire ou lui parler.',
    },
    {
      title: 'Ce que Sira fait (et ne fait pas)',
      body: 'Elle explique avec des mots simples, cite ses sources et vous oriente vers des structures, des professionnels et des campagnes. Elle ne pose aucun diagnostic et ne prescrit rien.',
    },
    {
      title: 'En phase pilote',
      body: 'Sira répond en français et en anglais à l’écrit, et aussi en fon et en éwé par note vocale. Certaines orientations proviennent encore d’un annuaire de démonstration : elles sont signalées « Exemple fictif ».',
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

  const bulle = (contenu: React.ReactNode, utilisateur: boolean) => (
    <div
      className="p-3.5 sm:p-4 text-sm leading-relaxed border"
      style={{
        backgroundColor: utilisateur ? p.primary : p.surface,
        color: utilisateur ? '#FFFFFF' : p.ink,
        borderColor: utilisateur ? p.primary : p.border,
        borderRadius: '14px',
      }}
    >
      {contenu}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Bandeau Sira supérieur */}
      <div className={`${theme.styles.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={goBack} className="p-2 rounded-lg border bg-white" style={{ borderColor: p.border }} aria-label="Retour">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <SiraPortrait customUrl={siraPortraitUrl} size="md" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-lg sm:text-xl">Sira</h1>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: p.tintOrange, color: p.ink }}>
                Agent de santé Sira de Care4All
              </span>
              {etat && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: LIBELLES_ETAT[etat].fond, color: p.ink }} role="status">
                  {LIBELLES_ETAT[etat].texte}
                </span>
              )}
            </div>
            <p className="text-xs" style={{ color: p.muted }}>
              Agent IA d’orientation santé • Pas de diagnostic ni de prescription
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            style={{ borderColor: showSettings ? p.primary : p.border, color: showSettings ? p.primary : p.ink, borderRadius: '8px' }}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Langue : {LIBELLES_LANGUES_SIRA[langue]}
          </button>
          <button
            type="button"
            onClick={nouvelleConversation}
            disabled={envoiEnCours}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border bg-white disabled:opacity-50"
            style={{ borderColor: p.border, borderRadius: '8px' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Nouvelle conversation
          </button>
        </div>
      </div>

      {/* Langue de la conversation */}
      <AnimatePresence>
        {showSettings && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className={`${theme.styles.card} p-5 space-y-4`} style={{ backgroundColor: p.tintViolet }}>
              <div>
                <h2 className="font-display font-bold text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4" /> Langue de la conversation
                </h2>
                <p className="text-xs mt-0.5" style={{ color: p.muted }}>
                  Français et anglais : à l’écrit et à l’oral. Fon et éwé : par note vocale (Sira répond aussi à voix haute). La qualité en
                  fon et en éwé est en cours d’évaluation avec des locuteurs natifs.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Langue">
                {LANGUES_VOIX_SIRA.map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={langue === l}
                    onClick={() => setLangue(l)}
                    className="text-left p-2.5 rounded-xl border bg-white"
                    style={{ borderColor: langue === l ? p.primary : p.border, boxShadow: langue === l ? `0 0 0 1px ${p.primary}` : undefined }}
                  >
                    <div className="text-xs font-bold">{LIBELLES_LANGUES_SIRA[l]}</div>
                    <div className="text-xs mt-0.5" style={{ color: p.muted }}>
                      {LANGUES_TEXTE_SIRA.includes(l) ? 'Écrit et vocal' : 'Vocal uniquement'}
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
                style={{ width: introStep === idx ? '28px' : '10px', backgroundColor: introStep === idx ? p.primary : p.border }}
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
            <button type="button" onClick={() => setShowIntro(false)} className="px-4 py-2 text-xs font-bold underline" style={{ color: p.muted }}>
              Passer
            </button>
            {introStep < 2 ? (
              <button type="button" onClick={() => setIntroStep((s) => s + 1)} className={`px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}>
                Continuer
              </button>
            ) : (
              <button type="button" onClick={() => setShowIntro(false)} className={`px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}>
                Parler à Sira
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className={`${theme.styles.card} overflow-hidden flex flex-col`}>
          <div className="p-4 sm:p-5 space-y-4 max-h-[560px] overflow-y-auto" style={{ backgroundColor: p.bg }} aria-live="polite">
            {messages.map((msg) => {
              if (msg.type === 'systeme') {
                return (
                  <div
                    key={msg.id}
                    role={msg.ton === 'erreur' ? 'alert' : 'note'}
                    className="p-3.5 rounded-xl border text-sm space-y-3"
                    style={{ backgroundColor: msg.ton === 'erreur' ? p.tintOrange : p.surface, borderColor: p.border }}
                  >
                    <div className="flex items-start gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: p.primary }} />
                      <p>{msg.texte}</p>
                    </div>
                    {msg.ton !== 'erreur' && boutonEcoute(msg.id, msg.texte, 'fr')}
                    {msg.ton === 'erreur' && resourceShortcuts}
                  </div>
                );
              }

              if (msg.type === 'attente') {
                const s = Math.max(0, Math.floor((maintenant - msg.depuis) / 1000));
                return (
                  <div key={msg.id} className="flex gap-3 justify-start" role="status">
                    <SiraPortrait customUrl={siraPortraitUrl} size="sm" />
                    {bulle(
                      <div className="space-y-1">
                        <p className="font-semibold flex items-center gap-2">
                          <span className="inline-flex gap-1" aria-hidden="true">
                            {[0, 1, 2].map((i) => (
                              <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#673AB7] animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
                            ))}
                          </span>
                          {msg.vocal ? 'Sira écoute votre note…' : 'Sira réfléchit…'} <span className="tabular-nums font-normal">{formaterDuree(s)}</span>
                        </p>
                        {s >= 20 && (
                          <p className="text-xs" style={{ color: p.muted }}>
                            {msg.vocal ? 'Une note vocale en fon ou en éwé peut prendre environ 1 min 30.' : 'Sira sort peut-être de veille : la première réponse peut prendre jusqu’à 3 min.'}
                          </p>
                        )}
                      </div>,
                      false,
                    )}
                  </div>
                );
              }

              if (msg.type === 'utilisateur' || (msg.type === 'historique' && msg.role === 'utilisateur')) {
                return (
                  <div key={msg.id} className="flex gap-3 justify-end">
                    <div className="max-w-[85%] sm:max-w-[75%] space-y-1.5">
                      {bulle(
                        msg.type === 'utilisateur' && msg.audio ? (
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold">
                              Note vocale ({LIBELLES_LANGUES_SIRA[langue]}) · {formaterDuree(msg.audio.dureeSecondes)}
                            </div>
                            <audio controls preload="metadata" src={msg.audio.url} className="max-w-full h-10" aria-label={`Réécouter ma note vocale de ${formaterDuree(msg.audio.dureeSecondes)}`} />
                          </div>
                        ) : (
                          <p>{msg.texte}</p>
                        ),
                        true,
                      )}
                      {msg.type === 'utilisateur' && msg.transcription && (
                        <p className="text-xs text-right" style={{ color: p.muted }}>
                          Sira a compris : « {msg.transcription} »{msg.transcriptionFr && msg.transcriptionFr !== msg.transcription ? ` (en français : « ${msg.transcriptionFr} »)` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              }

              if (msg.type === 'historique') {
                return (
                  <div key={msg.id} className="flex gap-3 justify-start">
                    <SiraPortrait customUrl={siraPortraitUrl} size="sm" />
                    <div className="max-w-[85%] sm:max-w-[75%]">{bulle(<TexteSira texte={msg.texte} />, false)}</div>
                  </div>
                );
              }

              const r = msg.reponse;
              return (
                <div key={msg.id} className="flex gap-3 justify-start">
                  <SiraPortrait customUrl={siraPortraitUrl} size="sm" />
                  <div className="max-w-[90%] sm:max-w-[80%] space-y-2">
                    {r.urgence && (
                      <div role="alert" className="rounded-xl border-2 p-3 text-sm space-y-2" style={{ borderColor: '#E94E91', backgroundColor: '#FCE5EF' }}>
                        <p className="font-bold flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" aria-hidden="true" /> Situation urgente
                        </p>
                        <p>Rendez-vous sans attendre au centre de santé le plus proche, ou faites-vous accompagner. Les contacts d’aide sont dans Aide & Protection.</p>
                        <button type="button" onClick={() => onOpenTab('protection')} className={`px-3 py-1.5 text-xs ${theme.styles.buttonPrimary}`}>
                          Ouvrir Aide & Protection
                        </button>
                      </div>
                    )}
                    {bulle(
                      <div className="space-y-2">
                        <TexteSira texte={r.reponse} />
                        {msg.audioUrl && <audio controls preload="metadata" src={msg.audioUrl} className="max-w-full h-10" aria-label="Écouter la réponse de Sira" />}
                        {r.sources.length > 0 && (
                          <div className="pt-2 border-t text-xs space-y-0.5" style={{ borderColor: p.border, color: p.muted }}>
                            <p className="font-bold flex items-center gap-1">
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Sources
                            </p>
                            <ul>
                              {r.sources.map((s) => (
                                <li key={`${s.id}-${s.section}`}>
                                  {s.titre}
                                  {s.section ? ` — ${s.section}` : ''}
                                  {s.references.length ? ` (${s.references.join(', ')})` : ''}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>,
                      false,
                    )}
                    {r.orientations.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold">Orientations proposées par Sira</p>
                        {r.orientations.some((o) => o.demo) && (
                          <p className="text-xs flex items-start gap-1" style={{ color: p.muted }}>
                            <BadgeInfo className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
                            Les fiches « Exemple fictif » viennent de l’annuaire de démonstration de Sira : ne les contactez pas. Consultez l’Annuaire Care4All pour des
                            structures réelles.
                          </p>
                        )}
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {r.orientations.map((o) => (
                            <CarteOrientation key={`${o.type}-${o.id}`} o={o} />
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">{boutonEcoute(msg.id, r.reponse, r.langue, msg.audioUrl)}</div>
                    <p className="text-[0.6875rem]" style={{ color: p.muted }}>
                      {r.avertissement}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={finConversation} />
          </div>

          {/* Rubriques disponibles dès maintenant */}
          <div className="px-4 py-2.5 border-t bg-white space-y-1.5" style={{ borderColor: p.border }}>
            <div className="text-xs font-bold" style={{ color: p.muted }}>
              Aussi dans Care4All :
            </div>
            {resourceShortcuts}
          </div>

          {enregistreur.erreur && (
            <div role="alert" className="px-4 py-2.5 border-t text-xs font-semibold flex items-start justify-between gap-3" style={{ borderColor: p.border, backgroundColor: p.tintOrange, color: p.ink }}>
              <span>{MESSAGES_ERREUR_MICRO[enregistreur.erreur]}</span>
              <button type="button" onClick={enregistreur.effacerErreur} className="underline shrink-0">
                Fermer
              </button>
            </div>
          )}

          {/* Barre de saisie : texte, ou enregistrement d'une note vocale */}
          {enregistreur.etat === 'enregistrement' ? (
            <div className="p-3 sm:p-4 border-t bg-white flex items-center gap-2" style={{ borderColor: p.border }} role="group" aria-label="Enregistrement d’une note vocale">
              <button type="button" onClick={enregistreur.annuler} className="p-2.5 border shrink-0" style={{ borderColor: p.border, borderRadius: '10px', color: p.ink }} aria-label="Annuler la note vocale">
                <Trash2 className="w-4 h-4" />
              </button>
              <div className="flex-1 min-w-0 flex items-center gap-3 px-3.5 py-2.5 border rounded-[10px]" style={{ borderColor: '#E94E91' }}>
                <span className="w-2.5 h-2.5 rounded-full bg-[#E94E91] animate-pulse shrink-0" aria-hidden="true" />
                <span className="text-sm font-bold tabular-nums">{formaterDuree(enregistreur.duree)}</span>
                <span className="text-xs truncate" style={{ color: p.muted }}>
                  {LIBELLES_LANGUES_SIRA[langue]} · max. {formaterDuree(DUREE_MAX_NOTE_SECONDES)}
                </span>
                <span className="ml-auto flex items-end gap-0.5 h-5" aria-hidden="true">
                  {[0.5, 0.8, 1, 0.7, 0.4].map((k, i) => (
                    <span key={i} className="w-1 rounded-full bg-[#673AB7] transition-[height] duration-100" style={{ height: `${Math.max(15, Math.min(100, enregistreur.niveau * k * 100))}%` }} />
                  ))}
                </span>
              </div>
              <button type="button" onClick={async () => envoyerNoteVocale(await enregistreur.arreter())} className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm ${theme.styles.buttonPrimary}`}>
                <Send className="w-4 h-4" />
                <span>Envoyer la note</span>
              </button>
            </div>
          ) : (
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
                onClick={() => {
                  lecture.arreter();
                  void enregistreur.demarrer();
                }}
                disabled={enregistreur.etat === 'demande' || envoiEnCours || !enregistrementPossible()}
                className="p-2.5 border shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ borderColor: langueEcrite ? p.border : p.primary, backgroundColor: langueEcrite ? p.surfaceAlt : p.tintViolet, color: p.ink, borderRadius: '10px' }}
                aria-label={enregistrementPossible() ? 'Enregistrer une note vocale' : 'Note vocale — non disponible sur ce navigateur'}
                title={enregistrementPossible() ? `Enregistrer une note vocale (${LIBELLES_LANGUES_SIRA[langue]})` : 'Ce navigateur ne permet pas d’enregistrer une note vocale'}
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
                maxLength={2000}
                disabled={!langueEcrite}
                onChange={(e) => setInput(e.target.value)}
                placeholder={langueEcrite ? `Écrire à Sira (${LIBELLES_LANGUES_SIRA[langue]})…` : `En ${LIBELLES_LANGUES_SIRA[langue]}, envoyez une note vocale 🎤`}
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border bg-white disabled:bg-[#F3EDE2]"
                style={{ borderColor: p.border, borderRadius: '10px' }}
              />

              {lecture.disponible && (
                <button
                  type="button"
                  onClick={() => {
                    if (lectureAuto) lecture.arreter();
                    setLectureAuto((v) => !v);
                  }}
                  aria-pressed={lectureAuto}
                  className="p-2.5 border shrink-0"
                  style={{ borderColor: lectureAuto ? p.primary : p.border, color: lectureAuto ? p.primary : p.ink, borderRadius: '10px' }}
                  aria-label="Lire les réponses de Sira à voix haute"
                  title={lectureAuto ? 'Lecture automatique activée' : 'Lire automatiquement les réponses de Sira'}
                >
                  {lectureAuto ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}

              <button
                type="submit"
                disabled={envoiEnCours || !langueEcrite}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-60 ${theme.styles.buttonPrimary}`}
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Envoyer</span>
              </button>
            </form>
          )}

          <div className="px-4 py-2 text-xs flex items-start gap-2 border-t" style={{ backgroundColor: p.surfaceAlt, borderColor: p.border, color: p.muted }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Sira n’établit aucun diagnostic et ne prescrit aucun traitement. En cas d’urgence ou de danger immédiat, rendez-vous au centre de santé ou
              au commissariat le plus proche. Ne partagez pas votre nom ni votre numéro dans la conversation.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
