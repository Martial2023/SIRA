import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { API_URL, ApiError, EVENEMENT_SESSION_PERDUE } from '../api/http';
import { authApi, UtilisateurConnecte } from '../api/auth';
import { MODE_APERCU } from './auth';
import { lireProfilApercu, profilApercu, ProfilApercuId } from '../apercu/profils';

/**
 * Session de l'utilisateur, vérifiée auprès de NestJS (`GET /moi`) à l'ouverture et après chaque refus 401.
 *
 * - `verification`  : vérification en cours (écran de lancement) ;
 * - `connecte`      : session valide, utilisateur et organisations relus sur le serveur ;
 * - `expiree`       : le serveur signale une session expirée → connexion avec message, destination conservée ;
 * - `anonyme`       : pas de session (ou API non configurée) ;
 * - `indisponible`  : le serveur n'a pas pu répondre (réseau coupé, erreur 5xx). Ce n'est PAS une déconnexion :
 *                     l'interface propose de réessayer, sans rediriger ni afficher de données privées ;
 * - `apercu`        : mode développeur uniquement : profil fictif, sans jeton ni droit serveur.
 * Aucune session n'est jamais simulée.
 */
export type Session =
  | { statut: 'verification' }
  | { statut: 'connecte'; utilisateur: UtilisateurConnecte }
  | { statut: 'expiree' }
  | { statut: 'anonyme' }
  | { statut: 'indisponible'; raison: 'reseau' | 'serveur' }
  | { statut: 'apercu'; profil: ProfilApercuId };

export interface ActionsSession {
  /** Relit la session sur le serveur (après une erreur réseau, par exemple). */
  verifier: () => Promise<void>;
  /**
   * Déconnexion réelle : le serveur révoque la session. Renvoie `false` si la révocation n'a pas été confirmée
   * (rien n'est alors annoncé comme réussi). En cas de succès, la page est rechargée vers `destination`,
   * ce qui efface toutes les données personnelles gardées en mémoire.
   */
  deconnecter: (destination: string) => Promise<boolean>;
}

const ContexteSession = createContext<Session>({ statut: 'anonyme' });
const ContexteActions = createContext<ActionsSession>({ verifier: async () => {}, deconnecter: async () => false });

/** Aperçu : le profil « visiteur » reproduit l'absence de session (protections actives). */
function sessionApercu(): Session {
  const profil = lireProfilApercu();
  return profil === 'visiteur' ? { statut: 'anonyme' } : { statut: 'apercu', profil };
}

/** Traduit la réponse de `GET /moi` en état de session. */
export function sessionDepuisErreur(e: unknown): Session {
  if (e instanceof ApiError) {
    const code = (e.details as { code?: string } | undefined)?.code;
    if (e.status === 401) return code === 'SESSION_EXPIREE' ? { statut: 'expiree' } : { statut: 'anonyme' };
    return { statut: 'indisponible', raison: 'serveur' };
  }
  return { statut: 'indisponible', raison: 'reseau' };
}

export const FournisseurSession: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session>(() =>
    MODE_APERCU ? sessionApercu() : API_URL ? { statut: 'verification' } : { statut: 'anonyme' }
  );

  const verifier = useCallback(async () => {
    if (MODE_APERCU || !API_URL) return;
    try {
      setSession({ statut: 'connecte', utilisateur: await authApi.moi() });
    } catch (e) {
      setSession(sessionDepuisErreur(e));
    }
  }, []);

  const deconnecter = useCallback(async (destination: string) => {
    if (MODE_APERCU || !API_URL) return false;
    try {
      await authApi.deconnexion();
    } catch {
      return false;
    }
    window.location.replace(destination);
    return true;
  }, []);

  useEffect(() => {
    void verifier();
    // Un appel d'API refusé en 401 (session expirée ou révoquée ailleurs) : la session est relue sur le serveur.
    const surPerte = () => void verifier();
    window.addEventListener(EVENEMENT_SESSION_PERDUE, surPerte);
    return () => window.removeEventListener(EVENEMENT_SESSION_PERDUE, surPerte);
  }, [verifier]);

  const actions = useMemo(() => ({ verifier, deconnecter }), [verifier, deconnecter]);
  return (
    <ContexteActions.Provider value={actions}>
      <ContexteSession.Provider value={session}>{children}</ContexteSession.Provider>
    </ContexteActions.Provider>
  );
};

export const useSession = () => useContext(ContexteSession);
export const useActionsSession = () => useContext(ContexteActions);

/** Accès aux écrans privés : session réelle, ou mode aperçu développeur. */
export const peutAcceder = (s: Session) => s.statut === 'connecte' || s.statut === 'apercu';

/** Prénom à afficher dans la salutation (jamais inventé). */
export const prenomSession = (s: Session) => {
  if (s.statut === 'connecte') return s.utilisateur.prenom;
  if (MODE_APERCU && s.statut === 'apercu') {
    const prenom = profilApercu(s.profil).prenom;
    return prenom ? `${prenom} (fictif)` : null;
  }
  return null;
};
