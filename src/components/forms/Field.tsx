import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { motionTokens, theme } from '../../theme/theme';

const p = theme.palette;

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** Message d'erreur affiché sous le champ (animé) ; absent = champ valide. */
  error?: string | null;
  hint?: string;
  /** Affiche une coche discrète lorsque le champ est rempli et valide. */
  valid?: boolean;
  /** Identifiant explicite (sinon généré). */
  fieldId?: string;
  /** Champ mot de passe : bouton pour afficher ou masquer la saisie. */
  basculeMotDePasse?: boolean;
}

/** Champ de formulaire accessible : label associé, aide, erreur annoncée et animée. */
export const Field: React.FC<FieldProps> = ({ label, error, hint, valid, fieldId, basculeMotDePasse, className = '', ...input }) => {
  const autoId = useId();
  const [visible, setVisible] = useState(false);
  const typeChamp = basculeMotDePasse ? (visible ? 'text' : 'password') : input.type;
  const id = fieldId ?? autoId;
  const describedBy = [hint && !error ? `${id}-aide` : null, error ? `${id}-erreur` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5" style={{ color: p.ink }}>
        {label}
      </label>
      <motion.div
        className="relative"
        animate={error ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
      >
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border bg-white outline-none transition-[border-color,box-shadow] duration-200 focus:border-[#673AB7] focus:shadow-[0_0_0_3px_rgba(103,58,183,0.18)]"
          style={{ borderColor: error ? p.rose : p.border, paddingRight: basculeMotDePasse ? (valid ? '5rem' : '3rem') : valid ? '2.5rem' : undefined }}
          {...input}
          type={typeChamp}
        />
        {basculeMotDePasse && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={visible}
            aria-controls={id}
            className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-xl text-[#625C6B] hover:text-[#25232B]"
          >
            {visible ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
          </button>
        )}
        <AnimatePresence>
          {valid && !error && (
            <motion.span
              key="ok"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.4 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className={`absolute top-1/2 -translate-y-1/2 inline-flex pointer-events-none ${basculeMotDePasse ? 'right-12' : 'right-3'}`}
            >
              <CheckCircle2 className="w-5 h-5" style={{ color: p.secondary }} aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
      {hint && !error && (
        <p id={`${id}-aide`} className="mt-1 text-xs" style={{ color: p.muted }}>
          {hint}
        </p>
      )}
      <FieldError id={`${id}-erreur`} message={error} />
    </div>
  );
};

/** Message d'erreur animé (apparition en hauteur + fondu), annoncé aux lecteurs d'écran. */
export const FieldError: React.FC<{ id?: string; message?: string | null }> = ({ id, message }) => (
  <AnimatePresence initial={false}>
    {message && (
      <motion.p
        key={message}
        id={id}
        role="alert"
        initial={{ opacity: 0, height: 0, y: -4 }}
        animate={{ opacity: 1, height: 'auto', y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: motionTokens.base, ease: motionTokens.ease }}
        className="overflow-hidden"
      >
        <span className="flex items-start gap-1.5 pt-1.5 text-sm font-semibold" style={{ color: p.ink }}>
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: p.rose }} aria-hidden="true" />
          {message}
        </span>
      </motion.p>
    )}
  </AnimatePresence>
);

interface SubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading: boolean;
  loadingLabel?: string;
}

/** Bouton d'envoi avec état de chargement réel (pendant l'appel au service). */
export const SubmitButton: React.FC<SubmitButtonProps> = ({ loading, loadingLabel = 'Envoi en cours…', children, className = '', ...rest }) => (
  <motion.button
    type="submit"
    disabled={loading || rest.disabled}
    aria-busy={loading}
    whileHover={loading ? undefined : { y: -2, scale: 1.01 }}
    whileTap={loading ? undefined : { scale: 0.97 }}
    transition={{ duration: motionTokens.fast }}
    className={`inline-flex items-center justify-center gap-2 px-5 py-3 text-base sm:text-sm disabled:opacity-70 disabled:cursor-wait ${theme.styles.buttonPrimary} ${className}`}
    {...(rest as React.ComponentProps<typeof motion.button>)}
  >
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.span key="chargement" className="inline-flex items-center gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          {loadingLabel}
        </motion.span>
      ) : (
        <motion.span key="repos" className="inline-flex items-center gap-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  </motion.button>
);

/** Bandeau d'information honnête : le service n'est pas connecté, rien n'a été transmis. */
export const ServiceNotice: React.FC<{ visible: boolean; children: React.ReactNode }> = ({ visible, children }) => (
  <AnimatePresence>
    {visible && (
      <motion.div
        role="status"
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: motionTokens.base, ease: motionTokens.ease }}
        className="flex items-start gap-3 p-4 rounded-2xl border text-sm leading-relaxed"
        style={{ backgroundColor: p.tintOrange, borderColor: p.orange, color: p.ink }}
      >
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: p.ink }} aria-hidden="true" />
        <div>{children}</div>
      </motion.div>
    )}
  </AnimatePresence>
);
