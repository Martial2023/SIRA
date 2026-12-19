import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { CONFIGURATION, Configuration } from '../config/configuration';
import {
  EtatSira,
  LangueSira,
  MessageHistoriqueSira,
  OrientationSira,
  ReponseSira,
  SuiviTacheSira,
  TacheSira,
} from '../contrats/sira.contrats';
import { erreurApi } from '../securite/erreurs';

/* Formats de l'API Sira (documentation OpenAPI de l'équipe IA) */
interface ReferralSira {
  kind: 'professional' | 'facility' | 'campaign';
  id: string;
  name: string;
  description?: string | null;
  specialty?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  address?: string | null;
  url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  district?: string | null;
  hours?: string | null;
  languages?: string[];
  contact?: string | null;
  teleconsultation?: boolean | null;
  facility_type?: string | null;
  where?: string | null;
  demo?: boolean;
}
interface ChatResponseSira {
  session_id: string;
  reply: string;
  reply_language: LangueSira;
  intent: ReponseSira['intention'];
  emergency?: boolean;
  referrals?: ReferralSira[];
  sources?: { id: string; title: string; section: string; references?: string[] }[];
  audio?: { language: LangueSira; mime_type: string; base64: string } | null;
  transcript?: string | null;
  transcript_translation?: string | null;
  disclaimer: string;
  warnings?: string[];
  latency_ms: number;
}

export interface OptionsMessage {
  langue?: LangueSira;
  ville?: string;
  pays?: 'BJ' | 'TG';
}

const TYPES_ORIENTATION = { professional: 'professionnel', facility: 'structure', campaign: 'campagne' } as const;
/** Une tâche abandonnée (onglet fermé) est oubliée au bout de 30 min. */
const DUREE_VIE_TACHE_MS = 30 * 60_000;
const lienSur = (u?: string | null) => (u && /^https?:\/\//i.test(u) ? u : undefined);
const texte = (v?: string | null) => (v && v.trim() ? v.trim() : undefined);

export function versOrientation(r: ReferralSira): OrientationSira {
  return {
    type: TYPES_ORIENTATION[r.kind] ?? 'structure',
    id: r.id,
    nom: r.name,
    description: texte(r.description),
    specialite: texte(r.specialty),
    typeStructure: texte(r.facility_type),
    ville: texte(r.city),
    pays: texte(r.country),
    quartier: texte(r.district),
    adresse: texte(r.address),
    lieu: texte(r.where),
    telephone: texte(r.phone),
    contact: texte(r.contact),
    horaires: texte(r.hours),
    langues: r.languages ?? [],
    teleconsultation: r.teleconsultation ?? undefined,
    lien: lienSur(r.url),
    debut: texte(r.starts_at),
    fin: texte(r.ends_at),
    demo: r.demo !== false, // par prudence : sans indication contraire, une fiche venue de Sira est traitée comme démonstration
  };
}

export function versReponse(c: ChatResponseSira): ReponseSira {
  return {
    reponse: c.reply,
    langue: c.reply_language,
    intention: c.intent,
    urgence: !!c.emergency || c.intent === 'emergency',
    orientations: (c.referrals ?? []).map(versOrientation),
    sources: (c.sources ?? []).map((s) => ({ id: s.id, titre: s.title, section: s.section, references: s.references ?? [] })),
    avertissement: c.disclaimer,
    alertes: c.warnings ?? [],
    ...(c.audio?.base64 ? { audio: { type: c.audio.mime_type, base64: c.audio.base64 } } : {}),
    ...(texte(c.transcript) ? { transcription: texte(c.transcript) } : {}),
    ...(texte(c.transcript_translation) ? { transcriptionFr: texte(c.transcript_translation) } : {}),
    dureeMs: c.latency_ms,
  };
}

/**
 * Passerelle vers l'API Sira. Conserve en mémoire uniquement :
 * - l'identifiant de conversation Sira de chaque personne (le contenu reste chez Sira) ;
 * - le propriétaire de chaque tâche en cours (personne ne peut lire la réponse d'un autre).
 * Un redémarrage du serveur ouvre simplement une nouvelle conversation.
 */
@Injectable()
export class SiraService {
  private readonly journal = new Logger('Sira');
  private readonly sessions = new Map<string, string>();
  private readonly taches = new Map<string, { utilisateurId: string; creeLe: number }>();

  constructor(@Inject(CONFIGURATION) private readonly config: Configuration) {}

  get configuree() {
    return !!this.config.sira;
  }

  /** Configuration de Sira ; sans elle, refus honnête (aucune réponse simulée). */
  private exiger() {
    const sira = this.config.sira;
    if (!sira) throw erreurApi(503, 'SIRA_NON_CONNECTE', 'Sira n’est pas encore connectée : votre message n’a été ni envoyé ni enregistré.');
    return sira;
  }

  /** Identifiant pseudonyme transmis à Sira : stable, non réversible sans la clé de service. */
  private pseudonyme(utilisateurId: string) {
    return createHash('sha256').update(`${this.exiger().cle}:${utilisateurId}`).digest('hex').slice(0, 32);
  }

  /**
   * `accepter404` : seulement pour une tâche ou une conversation (404 = expirée). Un 404 sans corps JSON vient de
   * l'hébergeur (service arrêté ou supprimé) : traité comme une indisponibilité.
   */
  private async appeler(chemin: string, init: RequestInit = {}, delaiMs = 30_000, accepter404 = false): Promise<Response> {
    const sira = this.exiger();
    let res: Response;
    try {
      res = await fetch(`${sira.url}${chemin}`, {
        ...init,
        headers: { Accept: 'application/json', 'X-API-Key': sira.cle, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(delaiMs),
        redirect: 'follow',
      });
    } catch (e) {
      this.journal.warn(`Sira injoignable (${chemin}) : ${(e as Error).name}`);
      throw erreurApi(502, 'SIRA_INJOIGNABLE', 'Sira ne répond pas pour le moment. Réessayez dans un instant.');
    }
    if (res.status === 401 || res.status === 403) {
      this.journal.error(`Clé de service refusée par Sira (${res.status}) : vérifier SIRA_API_KEY`);
      throw erreurApi(502, 'SIRA_CLE_REFUSEE', 'Sira est momentanément indisponible.');
    }
    if (res.status === 503) throw erreurApi(503, 'SIRA_REVEIL', 'Sira se réveille : réessayez dans un instant.');
    if (res.status === 404 && !(res.headers.get('content-type') ?? '').includes('json')) {
      this.journal.error(`Service Sira introuvable (${chemin}) : déploiement arrêté ou adresse SIRA_API_URL erronée`);
      throw erreurApi(502, 'SIRA_INJOIGNABLE', 'Sira est momentanément indisponible. Réessayez plus tard.');
    }
    if (!res.ok && !(res.status === 404 && accepter404)) {
      this.journal.warn(`Sira a répondu ${res.status} (${chemin})`);
      throw erreurApi(502, 'SIRA_ERREUR', 'Sira n’a pas pu traiter la demande. Réessayez dans un instant.');
    }
    return res;
  }

  async etat(): Promise<EtatSira> {
    const sira = this.config.sira;
    if (!sira) return 'non_configuree';
    try {
      const res = await fetch(`${sira.url}/ready`, { signal: AbortSignal.timeout(10_000) });
      const corps = (await res.json().catch(() => ({}))) as { status?: string };
      if (corps.status === 'ready') return 'pret';
      if (corps.status === 'warming') return 'reveil';
      return 'panne';
    } catch {
      return 'panne';
    }
  }

  /** Réveil anticipé des modèles (sans attendre la fin) : appelé à l'ouverture de la conversation. */
  reveiller() {
    if (!this.config.sira) return;
    this.appeler('/v1/warmup', { method: 'POST' }, 10_000).catch(() => undefined);
  }

  private enregistrerTache(utilisateurId: string, corps: { job_id: string; poll_interval_s?: number }): TacheSira {
    const maintenant = Date.now();
    for (const [id, t] of this.taches) if (maintenant - t.creeLe > DUREE_VIE_TACHE_MS) this.taches.delete(id);
    this.taches.set(corps.job_id, { utilisateurId, creeLe: maintenant });
    return { tache: corps.job_id, intervalleSecondes: Math.min(10, Math.max(2, corps.poll_interval_s ?? 3)) };
  }

  async envoyerTexte(utilisateurId: string, message: string, o: OptionsMessage): Promise<TacheSira> {
    const res = await this.appeler('/v1/chat/async', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        session_id: this.sessions.get(utilisateurId) ?? null,
        user_id: this.pseudonyme(utilisateurId),
        language: o.langue ?? null,
        channel: 'pwa',
        response_mode: 'text',
        country: o.pays ?? null,
        location: o.ville ?? null,
      }),
    });
    return this.enregistrerTache(utilisateurId, (await res.json()) as { job_id: string; poll_interval_s?: number });
  }

  async envoyerVoix(utilisateurId: string, audio: { contenu: Buffer; type: string; nom: string }, o: OptionsMessage & { langue: LangueSira }): Promise<TacheSira> {
    const f = new FormData();
    f.append('audio', new Blob([new Uint8Array(audio.contenu)], { type: audio.type }), audio.nom);
    f.append('language', o.langue);
    const session = this.sessions.get(utilisateurId);
    if (session) f.append('session_id', session);
    f.append('user_id', this.pseudonyme(utilisateurId));
    f.append('channel', 'pwa');
    // La voix française et anglaise de Sira est masculine : l'application lit le texte avec une voix féminine de l'appareil.
    f.append('response_mode', o.langue === 'fon' || o.langue === 'ewe' ? 'both' : 'text');
    f.append('voice_language', o.langue);
    f.append('audio_format', 'mp3');
    if (o.pays) f.append('country', o.pays);
    if (o.ville) f.append('location', o.ville);
    const res = await this.appeler('/v1/chat/voice/async', { method: 'POST', body: f }, 60_000);
    return this.enregistrerTache(utilisateurId, (await res.json()) as { job_id: string; poll_interval_s?: number });
  }

  async suivre(utilisateurId: string, tache: string): Promise<SuiviTacheSira> {
    const t = this.taches.get(tache);
    // Tâche inconnue ou appartenant à quelqu'un d'autre : même réponse (rien n'est divulgué)
    if (!t || t.utilisateurId !== utilisateurId) throw erreurApi(404, 'INTROUVABLE', 'Demande introuvable ou expirée.');
    const res = await this.appeler(`/v1/chat/jobs/${encodeURIComponent(tache)}`, {}, 30_000, true);
    if (res.status === 404) {
      this.taches.delete(tache);
      return { statut: 'erreur', message: 'La demande a expiré. Renvoyez votre message.' };
    }
    const corps = (await res.json()) as { status: 'pending' | 'done' | 'error'; result?: ChatResponseSira | null; error?: { code: string; message: string } | null };
    if (corps.status === 'pending') return { statut: 'en_cours' };
    this.taches.delete(tache);
    if (corps.status === 'error' || !corps.result) {
      this.journal.warn(`Tâche Sira en erreur : ${corps.error?.code ?? 'inconnue'}`);
      return { statut: 'erreur', message: 'Sira n’a pas pu répondre à ce message. Réessayez, ou reformulez votre question.' };
    }
    this.sessions.set(utilisateurId, corps.result.session_id);
    return { statut: 'terminee', reponse: versReponse(corps.result) };
  }

  async historique(utilisateurId: string): Promise<MessageHistoriqueSira[]> {
    const session = this.sessions.get(utilisateurId);
    if (!session || !this.config.sira) return [];
    const res = await this.appeler(`/v1/sessions/${encodeURIComponent(session)}`, {}, 30_000, true);
    if (res.status === 404) {
      this.sessions.delete(utilisateurId);
      return [];
    }
    const corps = (await res.json()) as { messages?: { role: 'user' | 'assistant'; content: string; at: string }[] };
    return (corps.messages ?? []).map((m) => ({ role: m.role === 'user' ? 'utilisateur' : 'sira', texte: m.content, le: m.at }));
  }

  /** Droit à l'effacement : la conversation est supprimée chez Sira, puis oubliée ici. */
  async effacer(utilisateurId: string): Promise<void> {
    const session = this.sessions.get(utilisateurId);
    if (session && this.config.sira) {
      try {
        await this.appeler(`/v1/sessions/${encodeURIComponent(session)}`, { method: 'DELETE' }, 30_000, true);
      } catch (e) {
        if (e instanceof HttpException) throw e;
      }
    }
    this.sessions.delete(utilisateurId);
    for (const [id, t] of this.taches) if (t.utilisateurId === utilisateurId) this.taches.delete(id);
  }
}
