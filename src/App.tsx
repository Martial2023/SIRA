import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motionTokens } from './theme/theme';
import { PwaTabId, SpaceId, StudioRoleId } from './types/care4all';
import { VitrineView } from './components/VitrineView';
import { PwaShell } from './components/pwa/PwaShell';
import { StudioView } from './components/studio/StudioView';
import { parseLocation, pwaPath, spacePath, studioPath } from './routing';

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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-cream text-ink font-body">
        <div className="flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route.space}
              initial={{ opacity: 0, y: 12 }}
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

              {route.space === 'pwa' && (
                <PwaShell
                  siraPortraitUrl={null}
                  activeTab={route.pwaTab}
                  onChangeTab={(tab) => navigate(pwaPath(tab))}
                />
              )}

              {route.space === 'studio' && (
                <StudioView
                  activeRole={route.studioRole}
                  onChangeRole={(role) => navigate(studioPath(role))}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
