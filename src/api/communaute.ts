import { apiFetch } from './http';
import type { PageResultats, ThemeId } from './contrats-publics';
import type { MotifSignalement, PseudonymeVue, QuestionDetail, QuestionResume } from './contrats-communaute';

/** Communauté ⇄ NestJS : lecture sans session, publication / réponse / signalement avec session et pseudonyme. */
export const communauteApi = {
  questions: (f: { theme?: ThemeId; q?: string; page?: number }) => {
    const p = new URLSearchParams({ limite: '20', page: String(f.page ?? 1) });
    if (f.theme) p.set('theme', f.theme);
    if (f.q?.trim()) p.set('q', f.q.trim());
    return apiFetch<PageResultats<QuestionResume>>(`/public/communaute/questions?${p}`);
  },
  question: (id: string) => apiFetch<QuestionDetail>(`/public/communaute/questions/${encodeURIComponent(id)}`),
  pseudonyme: () => apiFetch<PseudonymeVue>('/moi/pseudonyme'),
  choisirPseudonyme: (pseudonyme: string) => apiFetch<PseudonymeVue>('/moi/pseudonyme', { method: 'PUT', json: { pseudonyme } }),
  poser: (d: { theme: ThemeId; titre: string; corps: string }) => apiFetch<{ id: string }>('/communaute/questions', { method: 'POST', json: d }),
  repondre: (questionId: string, corps: string) =>
    apiFetch<{ id: string }>(`/communaute/questions/${questionId}/reponses`, { method: 'POST', json: { corps } }),
  supprimerQuestion: (id: string) => apiFetch<void>(`/communaute/questions/${id}`, { method: 'DELETE' }),
  supprimerReponse: (id: string) => apiFetch<void>(`/communaute/reponses/${id}`, { method: 'DELETE' }),
  signaler: (type: 'questions' | 'reponses', id: string, motif: MotifSignalement, detail?: string) =>
    apiFetch<{ recu: true; masque: boolean }>(`/communaute/${type}/${id}/signalement`, { method: 'POST', json: { motif, ...(detail ? { detail } : {}) } }),
};
