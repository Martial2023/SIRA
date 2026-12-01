import React, { useState } from 'react';
import { CheckCircle2, FileText, KeyRound, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { AdminReviewItem, VerificationStatus } from '../../types/care4all';
import { SIMULATED_ADMIN_REVIEWS } from '../../data/mockData';
import { theme } from '../../theme/theme';

interface AdminSeparateViewProps {
}

/**
 * Application d'administration privée présentée séparément en Phase 1.
 * Déploiement & authentification indépendants — aucun lien depuis Vitrine, PWA ou Studio.
 */
export const AdminSeparateView: React.FC<AdminSeparateViewProps> = () => {
  const [mfaUnlocked, setMfaUnlocked] = useState(false);
  const [mfaCode, setMfaCode] = useState('482910');
  const [reviews, setReviews] = useState<AdminReviewItem[]>(SIMULATED_ADMIN_REVIEWS);
  const [auditLogs, setAuditLogs] = useState<string[]>([
    '26/11 10:20 — [Fictif] Lecture dossier rev-101 par modérateur_benin_01',
    '25/11 16:45 — [Fictif] Complément demandé sur rev-102 (PV assemblée)',
  ]);

  const p = theme.palette;

  const updateDecision = (id: string, status: VerificationStatus, reason: string) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    setAuditLogs((prev) => [`Maintenant — [Démo] Dossier ${id} → ${status} (${reason})`, ...prev]);
  };

  return (
    <div style={{ backgroundColor: '#12101B', color: '#F8FAFC' }} className="min-h-[82vh] py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Bandeau d'isolement strict */}
        <div className="p-4 rounded-2xl border border-amber-400/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="text-xs sm:text-sm">
              <strong>Administration privée séparée (déploiement & auth distincts)</strong> — Aucun lien vers cette
              interface n’existe dans la Vitrine, la PWA ou Care4All Studio. Données 100 % fictives.
            </div>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/10">
            Prototype visuel Phase 1
          </span>
        </div>

        {!mfaUnlocked ? (
          <div className="max-w-md mx-auto p-6 sm:p-8 rounded-2xl border border-white/15 bg-[#1B1829] space-y-4">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <KeyRound className="w-4 h-4" /> Connexion sécurisée + MFA administrative
            </div>
            <h1 className="font-display font-extrabold text-2xl">Portail d’administration Care4All</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Simulation de l’authentification forte à double facteur (TOTP / clé matérielle) réservée aux équipes
              habilitées. Aucune inscription administrateur publique.
            </p>
            <div>
              <label className="block text-xs font-bold mb-1 text-slate-300">Code MFA de démonstration</label>
              <input
                type="text"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#12101B] border border-white/20 text-sm text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setMfaUnlocked(true)}
              className="w-full py-2.5 rounded-xl font-bold text-sm text-[#14111D]"
              style={{ backgroundColor: p.yellow }}
            >
              Simuler la connexion MFA
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
                  Vérification humaine des justificatifs & modération
                </h1>
                <p className="text-xs text-slate-300 mt-1">
                  Rôle actif : Modérateur habilité [Fictif] • Décisions journalisées
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMfaUnlocked(false)}
                className="px-3.5 py-2 text-xs font-bold rounded-xl border border-white/20 hover:bg-white/10"
              >
                Verrouiller la session
              </button>
            </div>

            {/* File d'examen humain */}
            <div className="grid md:grid-cols-3 gap-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="p-5 rounded-2xl border border-white/15 bg-[#1B1829] flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/10">
                        {rev.applicantType}
                      </span>
                      <span className="text-[11px] font-bold text-amber-300 uppercase">
                        {rev.status}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-base">{rev.name}</h2>
                    <p className="text-xs text-slate-300">{rev.specialtyOrScope} • {rev.city}</p>
                    <p className="text-[11px] text-slate-400">Soumis : {rev.submittedAt}</p>

                    <div className="pt-2 space-y-1">
                      <div className="text-[11px] font-bold text-slate-300">Justificatifs privés :</div>
                      {rev.documents.map((doc) => (
                        <div key={doc} className="flex items-center gap-1.5 text-[11px] text-teal-300">
                          <FileText className="w-3.5 h-3.5" /> {doc}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-slate-300 bg-black/25 p-2.5 rounded-lg">{rev.notes}</p>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => updateDecision(rev.id, 'approuve', 'Pièces conformes')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-teal-600 text-white"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approuver
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDecision(rev.id, 'complement_demande', 'Pièce complémentaire requise')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" /> Complément
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDecision(rev.id, 'refuse', 'Justificatif non recevable')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-600 text-white"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Refuser
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Journal d'audit */}
            <div className="p-5 rounded-2xl border border-white/15 bg-[#1B1829] space-y-2">
              <h2 className="font-display font-bold text-sm">Journaux d’audit immuables (aperçu fictif)</h2>
              <ul className="space-y-1 text-xs text-slate-300 font-mono">
                {auditLogs.map((log, i) => (
                  <li key={`${log}-${i}`}>• {log}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

