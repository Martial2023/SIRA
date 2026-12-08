import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { motionTokens } from '../../theme/theme';

/* ------------------------------------------------------------------ */
/* Modale (dialogue accessible : focus piégé, Échap, retour du focus)   */
/* ------------------------------------------------------------------ */

export const Modale: React.FC<{
  ouverte: boolean;
  onFermer: () => void;
  titre: string;
  description?: string;
  children: React.ReactNode;
  /** `feuille` : panneau ancré en bas sur mobile (bottom sheet), centré sur grand écran. */
  format?: 'centre' | 'feuille';
}> = ({ ouverte, onFermer, titre, description, children, format = 'feuille' }) => {
  const panneau = useRef<HTMLDivElement>(null);
  const precedent = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!ouverte) return;
    precedent.current = document.activeElement as HTMLElement;
    requestAnimationFrame(() => panneau.current?.querySelector<HTMLElement>('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus());
    const clavier = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Marque la touche comme traitée : un composant parent (ex. lecteur de capsule) ne doit pas se fermer aussi
        e.preventDefault();
        e.stopImmediatePropagation();
        onFermer();
      }
      if (e.key === 'Tab' && panneau.current) {
        const f = Array.from(panneau.current.querySelectorAll<HTMLElement>('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', clavier);
    return () => {
      document.removeEventListener('keydown', clavier);
      precedent.current?.focus();
    };
  }, [ouverte, onFermer]);

  const feuille = format === 'feuille';
  return (
    <AnimatePresence>
      {ouverte && (
        <motion.div className={`fixed inset-0 z-50 flex justify-center ${feuille ? 'items-end sm:items-center' : 'items-center'} p-0 sm:p-6`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#25232B]/55" onClick={onFermer} aria-hidden="true" />
          <motion.div
            ref={panneau}
            role="dialog"
            aria-modal="true"
            aria-label={titre}
            initial={feuille ? { y: '100%' } : { scale: 0.95, opacity: 0 }}
            animate={feuille ? { y: 0 } : { scale: 1, opacity: 1 }}
            exit={feuille ? { y: '100%' } : { scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.35, ease: motionTokens.ease }}
            className={`relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] ${feuille ? 'rounded-t-[2rem] sm:rounded-[2rem]' : 'rounded-[2rem] mx-4'}`}
          >
            {feuille && <span aria-hidden="true" className="sm:hidden absolute top-2.5 left-1/2 -translate-x-1/2 w-10 h-1.5 rounded-full bg-[#E6DFD3]" />}
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display font-extrabold text-xl tracking-[-0.02em]">{titre}</h2>
                {description && <p className="mt-1 text-[0.9375rem] text-[#625C6B]">{description}</p>}
              </div>
              <button type="button" onClick={onFermer} aria-label="Fermer" className="inline-flex items-center justify-center rounded-2xl bg-[#F3EDE2] shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

export type TypeToast = 'info' | 'succes' | 'erreur';
interface Toast {
  id: number;
  type: TypeToast;
  message: string;
}

const ContexteToasts = createContext<((type: TypeToast, message: string) => void) | null>(null);

/**
 * Fournisseur de notifications éphémères.
 * Règle : un toast de type `succes` n'est affiché qu'après une confirmation réelle du serveur.
 */
export const FournisseurToasts: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const afficher = useCallback((type: TypeToast, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, type, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const icones = { info: Info, succes: CheckCircle2, erreur: AlertCircle };
  const couleurs = { info: '#673AB7', succes: '#16B5B5', erreur: '#E94E91' };
  return (
    <ContexteToasts.Provider value={afficher}>
      {children}
      <div aria-live="polite" className="fixed z-[60] inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] lg:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => {
            const Icone = icones[t.type];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                className="pointer-events-auto flex items-center gap-3 max-w-md w-full px-4 py-3 rounded-2xl bg-[#25232B] text-white shadow-lg"
                role={t.type === 'erreur' ? 'alert' : 'status'}
              >
                <Icone className="w-5 h-5 shrink-0" style={{ color: couleurs[t.type] }} aria-hidden="true" />
                <span className="flex-1 text-[0.9375rem]">{t.message}</span>
                <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Fermer la notification" className="inline-flex items-center justify-center rounded-xl">
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ContexteToasts.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ContexteToasts);
  if (!ctx) throw new Error('useToast doit être utilisé dans FournisseurToasts');
  return ctx;
}
