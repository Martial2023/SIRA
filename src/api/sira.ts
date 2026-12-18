import { apiFetch } from './http';
import type { EtatSiraVue, LangueSira, MessageHistoriqueSira, SuiviTacheSira, TacheSira } from './contrats-sira';

/** Sira ⇄ NestJS (la clé de service Sira reste sur le serveur). Toutes les routes exigent une session. */
export const siraApi = {
  etat: () => apiFetch<EtatSiraVue>('/sira/etat'),
  reveiller: () => apiFetch<{ recu: true }>('/sira/reveil', { method: 'POST' }),
  envoyer: (message: string, o: { langue?: LangueSira; ville?: string } = {}) =>
    apiFetch<TacheSira>('/sira/messages', { method: 'POST', json: { message, ...(o.langue ? { langue: o.langue } : {}), ...(o.ville ? { ville: o.ville } : {}) } }),
  envoyerVoix: (audio: Blob, langue: LangueSira, ville?: string) => {
    const f = new FormData();
    f.append('langue', langue);
    if (ville) f.append('ville', ville);
    const type = (audio.type || 'audio/webm').split(';')[0];
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    f.append('audio', audio, `note.${ext}`);
    return apiFetch<TacheSira>('/sira/voix', { method: 'POST', body: f });
  },
  suivre: (tache: string) => apiFetch<SuiviTacheSira>(`/sira/taches/${encodeURIComponent(tache)}`),
  historique: () => apiFetch<MessageHistoriqueSira[]>('/sira/conversation'),
  effacer: () => apiFetch<void>('/sira/conversation', { method: 'DELETE' }),
};

/** Durée maximale d'attente d'une réponse (réveil des modèles + note vocale en fon ou éwé). */
export const ATTENTE_MAX_SIRA_MS = 6 * 60_000;

/** Interroge la tâche jusqu'à la réponse ; `arret` permet d'abandonner (écran quitté). */
export async function attendreReponseSira(t: TacheSira, arret: { annule: boolean }): Promise<SuiviTacheSira> {
  const debut = Date.now();
  while (!arret.annule) {
    await new Promise((r) => setTimeout(r, t.intervalleSecondes * 1000));
    if (arret.annule) break;
    const s = await siraApi.suivre(t.tache);
    if (s.statut !== 'en_cours') return s;
    if (Date.now() - debut > ATTENTE_MAX_SIRA_MS) return { statut: 'erreur', message: 'Sira met trop de temps à répondre. Réessayez dans un instant.' };
  }
  return { statut: 'erreur', message: 'Demande abandonnée.' };
}
