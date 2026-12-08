import React, { createContext, useContext, useEffect, useState } from 'react';
import { API_URL, ApiError } from '../api/http';
import { authApi, UtilisateurConnecte } from '../api/auth';
import { MODE_APERCU } from './auth';

/**
 * Session de l'utilisateur, vérifiée auprès de NestJS (`GET /moi`) à l'ouverture de l'application.
 *
 * - `verification` : la vérification est en cours (écran de lancement) ;
 * - `connecte`     : session valide (seul état qui ouvre les écrans privés en version publique) ;
 * - `expiree`      : le serveur signale une session expirée → connexion avec message, destination conservée ;
 * - `anonyme`      : pas de session (ou API non configurée) ;
 * - `apercu`       : mode développeur uniquement, sans utilisateur ni droits simulés.
 * Aucune session n'est jamais simulée.
 */
export type Session =
  | { statut: 'verification' }
  | { statut: 'connecte'; utilisateur: UtilisateurConnecte }
  | { statut: 'expiree' }
  | { statut: 'anonyme' }
  | { statut: 'apercu' };

const ContexteSession = createContext<Session>({ statut: 'anonyme' });

export const FournisseurSession: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session>(() =>
    MODE_APERCU ? { statut: 'apercu' } : API_URL ? { statut: 'verification' } : { statut: 'anonyme' }
  );

  useEffect(() => {
    if (MODE_APERCU || !API_URL) return;
    let actif = true;
    authApi
      .moi()
      .then((utilisateur) => actif && setSession({ statut: 'connecte', utilisateur }))
      .catch((e) => {
        if (!actif) return;
        const code = e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : undefined;
        setSession(e instanceof ApiError && e.status === 401 && code === 'SESSION_EXPIREE' ? { statut: 'expiree' } : { statut: 'anonyme' });
      });
    return () => {
      actif = false;
    };
  }, []);

  return <ContexteSession.Provider value={session}>{children}</ContexteSession.Provider>;
};

export const useSession = () => useContext(ContexteSession);

/** Accès aux écrans privés : session réelle, ou mode aperçu développeur. */
export const peutAcceder = (s: Session) => s.statut === 'connecte' || s.statut === 'apercu';

/** Prénom à afficher dans la salutation (jamais inventé). */
export const prenomSession = (s: Session) => (s.statut === 'connecte' ? s.utilisateur.prenom : null);
