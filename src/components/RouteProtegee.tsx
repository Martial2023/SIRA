import React from 'react';
import { Navigate } from 'react-router-dom';
import { ecranProtege, entreePath, ParsedRoute, studioPath } from '../routing';
import { onboardingDejaVu } from '../lib/auth';
import { peutAcceder, Session, useSession } from '../lib/session';
import { EcranLancement } from './pwa/EcranLancement';

/** Destination d'un visiteur sans session valide qui demande un écran protégé (destination conservée dans `suite`). */
export function redirectionConnexion(route: ParsedRoute, chemin: string, session: Session): string {
  const suite = encodeURIComponent(chemin);
  if (route.space === 'studio') return `${studioPath('connexion')}?suite=${suite}`;
  if (session.statut === 'expiree') return `${entreePath('connexion')}?raison=session-expiree&suite=${suite}`;
  return entreePath(onboardingDejaVu() ? 'connexion' : 'onboarding', chemin);
}

/**
 * Protection de route : un écran privé n'est rendu que si la session (vérifiée par NestJS) l'autorise.
 * Pendant la vérification de la session, l'écran de lancement reste affiché.
 * À placer AUTOUR des transitions animées : `chemin` est figé à l'adresse demandée.
 */
export const RouteProtegee: React.FC<{ route: ParsedRoute; chemin: string; children: React.ReactNode }> = ({ route, chemin, children }) => {
  const session = useSession();
  if (!ecranProtege(route)) return <>{children}</>;
  if (session.statut === 'verification') return <EcranLancement />;
  if (!peutAcceder(session)) return <Navigate to={redirectionConnexion(route, chemin, session)} replace />;
  return <>{children}</>;
};
