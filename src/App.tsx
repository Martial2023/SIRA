import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motionTokens, theme } from './theme/theme';
import { PwaTabId, SpaceId, StudioEntityType, StudioRoleId } from './types/care4all';
import { VitrineView } from './components/VitrineView';
import { parseLocation, ParsedRoute, pwaPath, spacePath } from './routing';
import { MODE_APERCU } from './lib/auth';
import { RouteProtegee } from './components/RouteProtegee';
import { EcranLancement } from './components/pwa/EcranLancement';
import { FournisseurToasts } from './components/ui/Superpositions';

// Espaces chargés à la demande : la vitrine s'affiche plus vite et l'état de chargement est réel.
const PwaShell = lazy(() => import('./components/pwa/PwaShell').then((m) => ({ default: m.PwaShell })));
const PwaEntree = lazy(() => import('./components/pwa/PwaEntree').then((m) => ({ default: m.PwaEntree })));
const StudioEspace = lazy(() => import('./components/studio/espace/StudioEspace').then((m) => ({ default: m.StudioEspace })));
const StudioLanding = lazy(() => import('./components/studio/StudioLanding').then((m) => ({ default: m.StudioLanding })));
const StudioInscription = lazy(() => import('./components/studio/StudioPublic').then((m) => ({ default: m.StudioInscription })));
const StudioConnexion = lazy(() => import('./components/studio/StudioPublic').then((m) => ({ default: m.StudioConnexion })));
const Catalogue = lazy(() => import('./components/ui/Catalogue').then((m) => ({ default: m.Catalogue })));
// Chargés seulement dans un build d'aperçu : en version publiée, la condition vaut `false` à la compilation
// et aucun fichier n'est produit pour ces écrans.
const BandeauApercu = MODE_APERCU ? lazy(() => import('./apercu/BandeauApercu').then((m) => ({ default: m.BandeauApercu }))) : () => null;
const AdminSeparateView = MODE_APERCU
  ? lazy(() => import('./components/admin/AdminSeparateView').then((m) => ({ default: m.AdminSeparateView })))
  : () => null;
const StudioSuivi = lazy(() => import('./components/studio/StudioPublic').then((m) => ({ default: m.StudioSuivi })));

/** Écran de chargement affiché pendant le téléchargement d'un espace. */
function Chargement() {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.15 }}
      className="min-h-[60vh] flex flex-col items-center justify-center gap-3"
    >
      <Loader2 className="w-8 h-8 animate-spin" style={{ color: theme.palette.primary }} aria-hidden="true" />
      <span className="text-sm font-semibold" style={{ color: theme.palette.muted }}>Chargement…</span>
    </motion.div>
  );
}

/** Groupe d'écrans partageant une même mise en page (la transition ne se joue qu'en changeant de groupe). */
function cleTransition(route: ParsedRoute): string {
  if (route.space === 'entree') return `entree-${route.entree}`;
  if (route.space === 'studio') {
    if (route.studioRole === 'espace') return 'studio-espace';
    return `studio-${route.studioRole.startsWith('inscription') ? 'inscription' : route.studioRole}`;
  }
  return route.space;
}


interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * L'administration n'est pas incluse dans l'application publique :
 * son prototype (components/admin) servira de référence à l'application séparée.
 */
export function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const route = parseLocation(location.pathname);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const isFirstRender = useRef(true);
  useEffect(() => {
    isFirstRender.current = false;
  }, []);

  // Détection de la possibilité d'installer la PWA
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Chaque changement d'écran repart du haut de la page (les ancres #section ne sont pas concernées)
  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname, location.hash]);

  if (!route) return <Navigate to="/" replace />;

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleNavigateSpace = (
    targetSpace: SpaceId,
    options?: { pwaTab?: PwaTabId; studioRole?: StudioRoleId }
  ) => {
    navigate(spacePath(targetSpace, options));
  };

  return (
    // Adresse complète (avec ?campagne=…, ?fiche=…) : un lien partagé retrouve sa cible après la connexion.
    <RouteProtegee route={route} chemin={location.pathname + location.search}>
    <MotionConfig reducedMotion="user">
    <FournisseurToasts>
      <div className="min-h-screen flex flex-col bg-cream text-ink font-body">
        {MODE_APERCU && (
          <Suspense fallback={<div className="h-8 bg-[#25232B]" />}>
            <BandeauApercu />
          </Suspense>
        )}
        <div className="flex-1">
          {/*
            Ne pas mettre `initial={false}` ici : dans Motion, cela bloque l'état initial de TOUS les
            composants animés de la page (Hero, révélations au défilement…), qui apparaissent alors sans animation.
            Au premier affichage, l'enveloppe n'anime que la position (contenu jamais transparent).
          */}
          <AnimatePresence mode="wait">
            <motion.div
              key={cleTransition(route)}
              initial={isFirstRender.current ? { y: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: motionTokens.base, ease: motionTokens.ease }}
              className="min-h-full"
            >
              {route.space === 'vitrine' && (
                <VitrineView
                  siraPortraitUrl={null}
                  onNavigateSpace={handleNavigateSpace}
                  canInstallPwa={Boolean(deferredPrompt)}
                  onTriggerInstallPwa={handleInstallPwa}
                />
              )}

              <Suspense fallback={route.space === 'pwa' || route.space === 'entree' ? <EcranLancement /> : <Chargement />}>
                {route.space === 'pwa' && (
                  <PwaShell
                    siraPortraitUrl={null}
                    activeTab={route.pwaTab}
                    contenu={route.contenu}
                    onChangeTab={(tab) => navigate(pwaPath(tab))}
                  />
                )}

                {route.space === 'entree' && <PwaEntree ecran={route.entree} />}

                {route.space === 'catalogue' && <Catalogue />}
                {MODE_APERCU && route.space === 'moderation' && <AdminSeparateView />}

                {route.space === 'studio' && route.studioRole === 'presentation' && <StudioLanding />}
                {route.space === 'studio' && route.studioRole.startsWith('inscription') && (
                  <StudioInscription
                    key={route.studioRole}
                    profilInitial={
                      route.studioRole === 'inscription' ? undefined : (route.studioRole.replace('inscription-', '') as StudioEntityType)
                    }
                  />
                )}
                {route.space === 'studio' && route.studioRole === 'connexion' && <StudioConnexion />}
                {route.space === 'studio' && route.studioRole === 'suivi' && <StudioSuivi />}
                {route.space === 'studio' && route.studioRole === 'espace' && <StudioEspace module={route.espaceModule} />}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </FournisseurToasts>
    </MotionConfig>
    </RouteProtegee>
  );
}

export default App;
