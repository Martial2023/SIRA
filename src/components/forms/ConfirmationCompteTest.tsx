import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, MailCheck, RotateCcw } from 'lucide-react';
import { messageErreurAuth } from '../../api/auth';
import { ApiError, apiFetch } from '../../api/http';

/**
 * DÉVELOPPEMENT UNIQUEMENT : jamais compilé dans la version publique (`MODE === 'production'`, vérifié par
 * `npm run verifier:public`). Ne s'affiche que si le SERVEUR a annoncé une confirmation de test (compte à adresse
 * réservée, CONFIRMATION_TEST_AUTO_SECONDES configuré) : rien ne peut l'activer depuis l'URL ou le navigateur.
 * Le délai est contrôlé par le serveur (date d'éligibilité enregistrée) ; ce compte à rebours n'est qu'un affichage.
 */
export const CONFIRMATION_TEST_DISPONIBLE = import.meta.env.MODE !== 'production';

/** 204 confirmé ; 409 CONFIRMATION_EN_ATTENTE (resteSecondes) ; 403 non éligible ; 401 identifiants ; 404 désactivé. */
const confirmerCompteTest = (email: string, motDePasse: string) => apiFetch<void>('/auth/confirmation-test', { method: 'POST', json: { email, motDePasse } });

type Etat = { etat: 'attente'; reste: number } | { etat: 'envoi' } | { etat: 'confirme' } | { etat: 'echec'; message: string };

export const ConfirmationCompteTest: React.FC<{
  email: string;
  motDePasse: string;
  delaiSecondes: number;
  /** Action proposée une fois l'adresse confirmée (ex. « Se connecter ») */
  suite: React.ReactNode;
}> = ({ email, motDePasse, delaiSecondes, suite }) => {
  const [etat, setEtat] = useState<Etat>({ etat: 'attente', reste: Math.max(0, delaiSecondes) });
  const actif = useRef(true);
  useEffect(() => () => void (actif.current = false), []);

  const confirmer = useCallback(async () => {
    setEtat({ etat: 'envoi' });
    try {
      await confirmerCompteTest(email.trim(), motDePasse);
      if (actif.current) setEtat({ etat: 'confirme' });
    } catch (e) {
      if (!actif.current) return;
      const d = e instanceof ApiError ? (e.details as { code?: string; resteSecondes?: number } | undefined) : undefined;
      if (d?.code === 'CONFIRMATION_EN_ATTENTE') return setEtat({ etat: 'attente', reste: Math.max(1, d.resteSecondes ?? 1) });
      const m = messageErreurAuth(e, 'verification');
      setEtat({ etat: 'echec', message: d?.code === 'CONFIRMATION_TEST_NON_ELIGIBLE' ? 'Ce compte n’est pas un compte de test.' : `${m.titre} ${m.detail}` });
    }
  }, [email, motDePasse]);

  useEffect(() => {
    if (etat.etat !== 'attente') return;
    if (etat.reste <= 0) {
      void confirmer();
      return;
    }
    const t = setTimeout(() => setEtat({ etat: 'attente', reste: etat.reste - 1 }), 1000);
    return () => clearTimeout(t);
  }, [etat, confirmer]);

  if (etat.etat === 'confirme') {
    return (
      <div role="status" className="space-y-3">
        <MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />
        <h2 className="font-display font-bold text-xl">Adresse de test confirmée</h2>
        <p className="text-[0.9375rem] text-[#625C6B]">Le serveur a confirmé l’adresse de ce compte de test. Vous pouvez maintenant vous connecter.</p>
        {suite}
      </div>
    );
  }
  return (
    <div className="space-y-3" aria-live="polite">
      <h2 className="font-display font-bold text-xl">Compte créé — confirmation de test en cours</h2>
      <p className="text-[0.9375rem] text-[#625C6B]">
        Environnement de développement : aucun e-mail n’est envoyé. L’adresse de ce compte de test est confirmée automatiquement par le serveur.
      </p>
      {etat.etat === 'attente' && <p className="font-semibold" role="timer">Confirmation dans {etat.reste} s…</p>}
      {etat.etat === 'envoi' && (
        <p className="font-semibold inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Confirmation…
        </p>
      )}
      {etat.etat === 'echec' && (
        <div role="alert" className="p-4 rounded-2xl border border-[#F39924] bg-[#FFF0DA] space-y-2">
          <p><strong>La confirmation de test a échoué.</strong> {etat.message}</p>
          <button type="button" onClick={() => void confirmer()} className="inline-flex items-center gap-2 font-bold underline underline-offset-4 text-[#673AB7]">
            <RotateCcw className="w-4 h-4" aria-hidden="true" /> Réessayer
          </button>
        </div>
      )}
    </div>
  );
};
