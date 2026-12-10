import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert, WifiOff } from 'lucide-react';
import { ecranProtege, entreePath, ParsedRoute, studioPath } from '../routing';
import { MODE_APERCU, onboardingDejaVu } from '../lib/auth';
import { peutAcceder, Session, useActionsSession, useSession } from '../lib/session';
import { EcranLancement } from './pwa/EcranLancement';
import { redirectionApercu } from '../apercu/profils';

/** Destination d'un visiteur sans session valide qui demande un écran protégé (destination conservée dans `suite`). */
export function redirectionConnexion(route: ParsedRoute, chemin: string, session: Session): string {
  const suite = encodeURIComponent(chemin);
  if (route.space === 'studio') return `${studioPath('connexion')}?suite=${suite}`;
  if (session.statut === 'expiree') return `${entreePath('connexion')}?raison=session-expiree&suite=${suite}`;
  return entreePath(onboardingDejaVu() ? 'connexion' : 'onboarding', chemin);
}

/**
 * Écrans Studio selon les organisations renvoyées par NestJS (`GET /moi`). Ce n'est qu'un confort d'affichage :
 * chaque appel de l'espace est de toute façon contrôlé par le serveur (appartenance, statut, rôle).
 */
export function decisionStudio(route: ParsedRoute, session: Session): 'ok' | 'refus' | 'suivi' {
  if (session.statut !== 'connecte' || route.space !== 'studio') return 'ok';
  const organisations = session.utilisateur.organisations ?? [];
  if (route.studioRole === 'suivi') return organisations.length ? 'ok' : 'refus';
  if (route.studioRole === 'espace') {
    if (!organisations.length) return 'refus';
    return organisations.some((o) => o.statutVerification === 'approuve') ? 'ok' : 'suivi';
  }
  return 'ok';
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
  // Serveur injoignable : ce n'est pas une déconnexion. On ne redirige pas et on n'affiche rien de privé.
  if (session.statut === 'indisponible') return <EcranIndisponible raison={session.raison} />;
  if (!peutAcceder(session)) return <Navigate to={redirectionConnexion(route, chemin, session)} replace />;
  // Mode aperçu (jamais en version publiée) : écrans réservés à certains profils fictifs
  if (MODE_APERCU && session.statut === 'apercu') {
    const ailleurs = redirectionApercu(session.profil, route);
    if (ailleurs) return <Navigate to={ailleurs} replace />;
  }
  const studio = decisionStudio(route, session);
  if (studio === 'suivi') return <Navigate to={studioPath('suivi')} replace />;
  if (studio === 'refus') return <AccesRefuse />;
  return <>{children}</>;
};

const CadreEtat: React.FC<{ icone: React.ReactNode; titre: string; children: React.ReactNode }> = ({ icone, titre, children }) => (
  <main className="min-h-screen flex items-center justify-center px-4 bg-[#FAF6EE] text-[#25232B]">
    <div className="max-w-md w-full text-center rounded-3xl bg-white border border-[#E6DFD3] p-8">
      <span className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#F2ECFA] text-[#673AB7]">{icone}</span>
      <h1 className="mt-5 font-display font-extrabold text-2xl tracking-[-0.02em]">{titre}</h1>
      {children}
    </div>
  </main>
);

export const EcranIndisponible: React.FC<{ raison: 'reseau' | 'serveur' }> = ({ raison }) => {
  const { verifier } = useActionsSession();
  const [essai, setEssai] = React.useState(false);
  return (
    <CadreEtat icone={<WifiOff className="w-8 h-8" aria-hidden="true" />} titre="Impossible de vérifier votre session">
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-[#625C6B]">
        {raison === 'reseau'
          ? 'Le service Care4All ne répond pas. Vérifiez votre connexion internet.'
          : 'Le service Care4All rencontre un problème temporaire.'}{' '}
        Vous n’avez pas été déconnecté.
      </p>
      <button
        type="button"
        disabled={essai}
        onClick={async () => {
          setEssai(true);
          await verifier();
          setEssai(false);
        }}
        className="mt-6 inline-flex items-center justify-center min-h-[2.75rem] px-6 rounded-xl font-bold text-white bg-[#673AB7] hover:bg-[#56309A] disabled:opacity-60"
      >
        {essai ? 'Vérification…' : 'Réessayer'}
      </button>
    </CadreEtat>
  );
};

export const AccesRefuse: React.FC = () => (
  <CadreEtat icone={<ShieldAlert className="w-8 h-8" aria-hidden="true" />} titre="Accès réservé aux organisations">
    <p className="mt-2 text-[0.9375rem] leading-relaxed text-[#625C6B]">
      Votre compte n’est rattaché à aucune organisation vérifiée. L’espace professionnel est réservé aux membres d’une ONG,
      d’un cabinet d’expert ou d’une structure sanitaire.
    </p>
    <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
      <Link to="/app" className="inline-flex items-center justify-center min-h-[2.75rem] px-5 rounded-xl font-bold text-white bg-[#673AB7] hover:bg-[#56309A]">
        Aller à Care4All
      </Link>
      <Link to={studioPath('inscription')} className="inline-flex items-center justify-center min-h-[2.75rem] px-5 rounded-xl font-bold border-[1.5px] border-[#673AB7] text-[#673AB7]">
        Rejoindre Studio
      </Link>
    </div>
  </CadreEtat>
);
