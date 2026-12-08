import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Monitor, Smartphone, X } from 'lucide-react';
import { motionTokens, theme } from '../../../theme/theme';

const p = theme.palette;

export type FormatApercu = 'mobile' | 'desktop';

/** Bascule mobile / ordinateur avec indicateur animé. */
export const BasculeFormat: React.FC<{ format: FormatApercu; onChange: (f: FormatApercu) => void }> = ({ format, onChange }) => (
  <div role="radiogroup" aria-label="Format de l’aperçu" className="inline-flex p-1 rounded-xl" style={{ backgroundColor: p.surfaceAlt }}>
    {(
      [
        ['mobile', 'Mobile', Smartphone],
        ['desktop', 'Ordinateur', Monitor],
      ] as const
    ).map(([id, label, Icon]) => (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={format === id}
        onClick={() => onChange(id)}
        className="relative inline-flex items-center gap-1.5 px-3 text-sm font-semibold rounded-lg min-h-[36px]"
        style={{ color: format === id ? p.primary : p.muted }}
      >
        {format === id && (
          <motion.span layoutId={`bascule-format`} className="absolute inset-0 rounded-lg bg-white shadow-sm" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
        )}
        <Icon className="relative w-4 h-4" aria-hidden="true" />
        <span className="relative">{label}</span>
      </button>
    ))}
  </div>
);

/** Cadre d'aperçu dont la largeur s'anime entre mobile (390 px) et ordinateur. */
export const CadreApercu: React.FC<{ format: FormatApercu; children: React.ReactNode }> = ({ format, children }) => (
  <motion.div
    layout
    transition={{ duration: 0.45, ease: motionTokens.ease }}
    className="mx-auto rounded-[1.75rem] border-[6px] overflow-hidden bg-white shadow-[0_24px_50px_-24px_rgba(37,35,43,0.45)]"
    style={{ borderColor: p.ink, width: format === 'mobile' ? 'min(390px, 100%)' : '100%' }}
  >
    <div className="max-h-[70vh] overflow-y-auto">{children}</div>
  </motion.div>
);

/** Fenêtre de prévisualisation plein écran (ouverture et fermeture animées, Échap pour fermer). */
export const ApercuModal: React.FC<{ ouvert: boolean; onFermer: () => void; note?: string; children: (f: FormatApercu) => React.ReactNode }> = ({ ouvert, onFermer, note, children }) => {
  const [format, setFormat] = useState<FormatApercu>('mobile');
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [ouvert, onFermer]);

  return (
    <AnimatePresence>
      {ouvert && (
        <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#25232B]/60" onClick={onFermer} aria-hidden="true" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Prévisualisation de la page publique"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.35, ease: motionTokens.ease }}
            className="relative w-full max-w-5xl max-h-[95vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-4 sm:p-6"
            style={{ backgroundColor: p.bg }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display font-extrabold text-xl">Aperçu de la page publique</h2>
                <p className="text-sm" style={{ color: p.muted }}>Telle qu’elle apparaîtra dans l’application Care4All après validation.</p>
                {note && (
                  <p className={`${theme.styles.badge} mt-2`} style={{ backgroundColor: p.tintOrange, color: p.ink, borderColor: p.orange }}>
                    {note}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <BasculeFormat format={format} onChange={setFormat} />
                <button type="button" onClick={onFermer} aria-label="Fermer l’aperçu" className="inline-flex items-center justify-center rounded-xl bg-white border" style={{ borderColor: p.border }}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <CadreApercu format={format}>{children(format)}</CadreApercu>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
