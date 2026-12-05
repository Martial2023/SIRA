import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CloudOff, RefreshCw } from 'lucide-react';
import { Bouton } from './Bouton';
import { TEINTES, Teinte } from './Cartes';

/**
 * États d'interface communs : vide, erreur, hors ligne, chargement (squelettes).
 * Chaque état explique la situation et propose une action ; aucun écran vide sans explication.
 */

export const EtatVide: React.FC<{
  titre: string;
  message: string;
  icone: React.ReactNode;
  teinte?: Teinte;
  action?: { libelle: string; onClick: () => void };
}> = ({ titre, message, icone, teinte = 'lavande', action }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.45 }}
    className="flex flex-col items-center text-center px-6 py-10 rounded-3xl"
    style={{ backgroundColor: TEINTES[teinte].fond }}
    role="status"
  >
    <span className="relative inline-flex items-center justify-center w-20 h-20 rounded-[1.75rem] bg-white shadow-sm">
      <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#F5C84B]" aria-hidden="true" />
      {icone}
    </span>
    <h2 className="mt-5 font-display font-extrabold text-xl sm:text-2xl tracking-[-0.02em]">{titre}</h2>
    <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-[#625C6B]">{message}</p>
    {action && (
      <Bouton className="mt-5" onClick={action.onClick}>
        {action.libelle}
      </Bouton>
    )}
  </motion.div>
);

export const EtatErreur: React.FC<{ titre?: string; message: string; onReessayer?: () => void }> = ({
  titre = 'Une erreur est survenue',
  message,
  onReessayer,
}) => (
  <div role="alert" className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-3xl border border-[#E94E91] bg-[#FCE5EF]">
    <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white shrink-0">
      <AlertTriangle className="w-6 h-6 text-[#E94E91]" aria-hidden="true" />
    </span>
    <div className="flex-1">
      <p className="font-display font-bold">{titre}</p>
      <p className="mt-0.5 text-[0.9375rem] leading-relaxed">{message}</p>
    </div>
    {onReessayer && (
      <Bouton variante="danger" taille="sm" icone={<RefreshCw className="w-4 h-4" />} onClick={onReessayer}>
        Réessayer
      </Bouton>
    )}
  </div>
);

/** Indique la connexion du navigateur (événements `online` / `offline`). */
export function useEnLigne() {
  const [enLigne, setEnLigne] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine);
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    return () => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
    };
  }, []);
  return enLigne;
}

/** Bandeau hors ligne : apparaît dès que la connexion est perdue, disparaît à son retour. */
export const BandeauHorsLigne: React.FC = () => {
  const enLigne = useEnLigne();
  return (
    <AnimatePresence>
      {!enLigne && (
        <motion.div
          role="status"
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          className="sticky top-0 z-50 flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-[#25232B] text-white"
        >
          <CloudOff className="w-4 h-4" aria-hidden="true" />
          Vous êtes hors ligne : certaines informations peuvent ne pas être à jour.
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/** Squelette de chargement (pulsation douce, désactivée si l'utilisateur réduit les animations). */
export const Squelette: React.FC<{ className?: string; rond?: boolean }> = ({ className = 'h-4 w-full', rond }) => (
  <span aria-hidden="true" className={`block bg-[#EDE6DA] motion-safe:animate-pulse ${rond ? 'rounded-full' : 'rounded-xl'} ${className}`} />
);

/** Squelette d'une carte de contenu. */
export const SqueletteCarte: React.FC = () => (
  <div className="rounded-3xl bg-white border border-[#E6DFD3] p-4 space-y-3" aria-busy="true" aria-label="Chargement">
    <Squelette className="h-32 w-full" />
    <Squelette className="h-4 w-2/3" />
    <Squelette className="h-3 w-full" />
    <Squelette className="h-3 w-5/6" />
  </div>
);
