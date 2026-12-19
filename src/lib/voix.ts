import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Voix de Sira côté navigateur.
 *
 * - **Notes vocales** : enregistrées par `MediaRecorder` dans un format accepté par Sira (`/v1/chat/voice` :
 *   ogg/opus, webm, mp3, m4a, wav). La transcription (dont fon et éwé) est faite par Sira, jamais par un service
 *   tiers du navigateur : aucune donnée de santé dictée n'est envoyée ailleurs. L'audio reste en mémoire et n'est
 *   jamais écrit sur l'appareil.
 * - **Écoute des réponses** : synthèse vocale de l'appareil (`speechSynthesis`), en privilégiant les voix locales.
 *   Une fois Sira connectée, sa propre synthèse (`/v1/speech/synthesize`, dont fon et éwé) prendra le relais.
 */

export const DUREE_MAX_NOTE_SECONDES = 120;

/** Formats par ordre de préférence ; Safari ne sait produire que `audio/mp4` (m4a), accepté par Sira. */
const FORMATS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'];

export function formatAudioPrefere(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return undefined;
  return FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
}

export function enregistrementPossible(): boolean {
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface NoteVocale {
  blob: Blob;
  /** URL locale (`blob:`) pour la réécoute ; à libérer avec `URL.revokeObjectURL`. */
  url: string;
  dureeSecondes: number;
  type: string;
}

export type ErreurMicro = 'refuse' | 'absent' | 'non_pris_en_charge' | 'inconnue';

export const MESSAGES_ERREUR_MICRO: Record<ErreurMicro, string> = {
  refuse: 'L’accès au micro a été refusé. Autorisez-le dans les réglages du navigateur pour enregistrer une note vocale.',
  absent: 'Aucun micro n’a été détecté sur cet appareil.',
  non_pris_en_charge: 'Ce navigateur ne permet pas d’enregistrer une note vocale. Vous pouvez écrire votre message.',
  inconnue: 'Le micro n’a pas pu démarrer. Réessayez dans un instant.',
};

function erreurDepuis(e: unknown): ErreurMicro {
  const nom = (e as { name?: string })?.name;
  if (nom === 'NotAllowedError' || nom === 'SecurityError') return 'refuse';
  if (nom === 'NotFoundError' || nom === 'OverconstrainedError') return 'absent';
  return 'inconnue';
}

type EtatEnregistreur = 'inactif' | 'demande' | 'enregistrement';

/** Enregistreur de note vocale : démarrer, arrêter (renvoie la note), annuler (rien n'est conservé). */
export function useEnregistreurVocal(dureeMax = DUREE_MAX_NOTE_SECONDES) {
  const [etat, setEtat] = useState<EtatEnregistreur>('inactif');
  const [duree, setDuree] = useState(0);
  const [niveau, setNiveau] = useState(0);
  const [erreur, setErreur] = useState<ErreurMicro | null>(null);
  const [noteAutoArretee, setNoteAutoArretee] = useState<NoteVocale | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const flux = useRef<MediaStream | null>(null);
  const morceaux = useRef<Blob[]>([]);
  const debut = useRef(0);
  const minuterie = useRef<number | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const anim = useRef<number | null>(null);
  const resolution = useRef<((n: NoteVocale | null) => void) | null>(null);
  const garder = useRef(true);

  const liberer = useCallback(() => {
    if (minuterie.current !== null) window.clearInterval(minuterie.current);
    if (anim.current !== null) cancelAnimationFrame(anim.current);
    minuterie.current = anim.current = null;
    flux.current?.getTracks().forEach((t) => t.stop());
    flux.current = null;
    void audioCtx.current?.close().catch(() => undefined);
    audioCtx.current = null;
    recorder.current = null;
    setNiveau(0);
  }, []);

  const arreter = useCallback((): Promise<NoteVocale | null> => {
    const r = recorder.current;
    if (!r || r.state === 'inactive') return Promise.resolve(null);
    garder.current = true;
    return new Promise((res) => {
      resolution.current = res;
      r.stop();
    });
  }, []);

  const annuler = useCallback(() => {
    garder.current = false;
    const r = recorder.current;
    if (r && r.state !== 'inactive') r.stop();
    else liberer();
    setEtat('inactif');
    setDuree(0);
  }, [liberer]);

  const demarrer = useCallback(async () => {
    setErreur(null);
    setNoteAutoArretee(null);
    if (!enregistrementPossible()) {
      setErreur('non_pris_en_charge');
      return;
    }
    setEtat('demande');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      flux.current = stream;
      const type = formatAudioPrefere();
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      recorder.current = r;
      morceaux.current = [];
      garder.current = true;
      r.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) morceaux.current.push(ev.data);
      };
      r.onstop = () => {
        const dureeSecondes = Math.max(1, Math.round((Date.now() - debut.current) / 1000));
        const typeFinal = r.mimeType || type || 'audio/webm';
        let note: NoteVocale | null = null;
        if (garder.current && morceaux.current.length) {
          const blob = new Blob(morceaux.current, { type: typeFinal });
          note = { blob, url: URL.createObjectURL(blob), dureeSecondes, type: typeFinal };
        }
        morceaux.current = [];
        liberer();
        setEtat('inactif');
        setDuree(0);
        if (resolution.current) {
          resolution.current(note);
          resolution.current = null;
        } else if (note) {
          // Arrêt automatique à la durée maximale : la note est proposée à l'envoi
          setNoteAutoArretee(note);
        }
      };
      debut.current = Date.now();
      r.start(1000);
      setEtat('enregistrement');
      setDuree(0);
      minuterie.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - debut.current) / 1000);
        setDuree(s);
        if (s >= dureeMax && recorder.current?.state === 'recording') recorder.current.stop();
      }, 250);

      // Niveau sonore (retour visuel uniquement, rien n'est analysé ni conservé)
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        audioCtx.current = ctx;
        const analyseur = ctx.createAnalyser();
        analyseur.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analyseur);
        const donnees = new Uint8Array(analyseur.fftSize);
        const boucle = () => {
          analyseur.getByteTimeDomainData(donnees);
          let somme = 0;
          for (const v of donnees) somme += ((v - 128) / 128) ** 2;
          setNiveau(Math.min(1, Math.sqrt(somme / donnees.length) * 3));
          anim.current = requestAnimationFrame(boucle);
        };
        boucle();
      }
    } catch (e) {
      liberer();
      setEtat('inactif');
      setErreur(erreurDepuis(e));
    }
  }, [dureeMax, liberer]);

  // Quitter l'écran pendant un enregistrement : le micro est coupé, rien n'est gardé
  useEffect(
    () => () => {
      garder.current = false;
      if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
      liberer();
    },
    [liberer],
  );

  return { etat, duree, niveau, erreur, noteAutoArretee, consommerNoteAuto: () => setNoteAutoArretee(null), demarrer, arreter, annuler, effacerErreur: () => setErreur(null) };
}

/* ------------------------------------------------------------------ Écoute (synthèse vocale) */

/** Langues que la synthèse de l'appareil sait lire ; les langues nationales attendront la voix de Sira. */
const LANGUES_APPAREIL: Record<string, string> = { fr: 'fr-FR', en: 'en-US' };

export function langueLisible(langue: string): boolean {
  return langue in LANGUES_APPAREIL;
}

/** Découpe en phrases (certains navigateurs coupent les énoncés longs au bout de ~15 s). */
export function decouperEnPhrases(texte: string, max = 220): string[] {
  const phrases = texte.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*\s*/g) ?? [texte];
  const morceaux: string[] = [];
  let courant = '';
  for (const p of phrases) {
    if ((courant + p).length > max && courant) {
      morceaux.push(courant.trim());
      courant = '';
    }
    courant += p;
  }
  if (courant.trim()) morceaux.push(courant.trim());
  return morceaux;
}

/** Les navigateurs n'indiquent pas le genre des voix : on le reconnaît aux noms utilisés par Apple, Microsoft et Google. */
const VOIX_FEMININES = /\b(am[ée]lie|audrey|aur[ée]lie|marie|virginie|julie|hortense|denise|[ée]lo[ïi]se|vivienne|coralie|jacqueline|brigitte|c[ée]line|sylvie|caroline|charlotte|flo|sandy|shelley|grandma|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zoe|kathy|zira|aria|jenny|michelle|hazel|sonia|libby|female|femme|google français|google us english)\b/i;
const VOIX_MASCULINES = /\b(thomas|nicolas|jacques|daniel|paul|claude|henri|alain|antoine|jean|guillaume|eddy|reed|rocko|grandpa|fred|alex|aaron|arthur|gordon|oliver|ralph|albert|junior|david|mark|george|guy|ryan|james|male|homme)\b/i;

const estMasculine = (v?: SpeechSynthesisVoice) => !!v && !VOIX_FEMININES.test(v.name) && VOIX_MASCULINES.test(v.name);

/** Sira est une femme : voix féminine d'abord, masculine en dernier recours. */
export function choisirVoix(toutes: SpeechSynthesisVoice[], code: string): SpeechSynthesisVoice | undefined {
  const langue = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  // Voix de l'appareil d'abord : le texte n'est pas envoyé à un service en ligne
  const note = (v: SpeechSynthesisVoice) =>
    (v.localService ? 8 : 0) + (VOIX_FEMININES.test(v.name) ? 4 : estMasculine(v) ? 0 : 2) + (langue(v) === code.toLowerCase() ? 1 : 0);
  return toutes.filter((v) => langue(v).startsWith(code.slice(0, 2))).sort((a, b) => note(b) - note(a))[0];
}

export function useLectureVocale() {
  const disponible = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  const [lectureId, setLectureId] = useState<string | null>(null);
  const session = useRef(0);

  const arreter = useCallback(() => {
    session.current += 1;
    if (disponible) window.speechSynthesis?.cancel();
    setLectureId(null);
  }, [disponible]);

  const lire = useCallback(
    (id: string, texte: string, langue = 'fr') => {
      if (!disponible || !langueLisible(langue)) return false;
      window.speechSynthesis.cancel();
      const maSession = ++session.current;
      const code = LANGUES_APPAREIL[langue];
      const voix = choisirVoix(window.speechSynthesis.getVoices(), code);
      const morceaux = decouperEnPhrases(texte);
      setLectureId(id);
      morceaux.forEach((m, i) => {
        const u = new SpeechSynthesisUtterance(m);
        u.lang = code;
        if (voix) u.voice = voix;
        u.rate = 0.95;
        if (estMasculine(voix)) u.pitch = 1.6; // seule voix de l'appareil : rendue plus aiguë
        if (i === morceaux.length - 1) {
          u.onend = () => session.current === maSession && setLectureId(null);
        }
        u.onerror = () => session.current === maSession && setLectureId(null);
        window.speechSynthesis.speak(u);
      });
      return true;
    },
    [disponible],
  );

  useEffect(() => {
    // Chrome charge la liste des voix à la première demande : sans cela, la première lecture prendrait la voix par défaut.
    if (disponible) window.speechSynthesis.getVoices();
  }, [disponible]);

  useEffect(() => () => {
    if (disponible) window.speechSynthesis?.cancel();
  }, [disponible]);

  return { disponible, lectureId, lire, arreter };
}

export const formaterDuree = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
