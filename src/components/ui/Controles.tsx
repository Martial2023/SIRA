import React, { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Search, X } from 'lucide-react';
import { motionTokens } from '../../theme/theme';

const { ease, base } = motionTokens;

/* ------------------------------------------------------------------ */
/* Barre de recherche                                                  */
/* ------------------------------------------------------------------ */

export const BarreRecherche: React.FC<{
  valeur: string;
  onChange: (v: string) => void;
  libelle?: string;
  placeholder?: string;
  onValider?: () => void;
  className?: string;
}> = ({ valeur, onChange, libelle = 'Rechercher', placeholder = 'Rechercher un sujet, une campagne, un acteur…', onValider, className = '' }) => {
  const id = useId();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onValider?.();
      }}
      className={`relative ${className}`}
    >
      <label htmlFor={id} className="sr-only">{libelle}</label>
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#625C6B] pointer-events-none" aria-hidden="true" />
      <input
        id={id}
        type="search"
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-h-[52px] pl-12 pr-12 rounded-2xl border border-[#E6DFD3] bg-white text-base outline-none transition-[border-color,box-shadow] focus:border-[#673AB7] focus:shadow-[0_0_0_3px_rgba(103,58,183,0.18)] [&::-webkit-search-cancel-button]:hidden"
      />
      <AnimatePresence>
        {valeur && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            onClick={() => onChange('')}
            aria-label="Effacer la recherche"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-xl"
          >
            <X className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Puces de filtre (choix unique ou multiple)                          */
/* ------------------------------------------------------------------ */

export function PucesFiltre<T extends string>({
  options,
  valeur,
  onChange,
  libelle,
  multiple = false,
}: {
  options: { id: T; label: string }[];
  valeur: T[];
  onChange: (v: T[]) => void;
  libelle: string;
  multiple?: boolean;
}) {
  const groupe = useId();
  return (
    <div role="group" aria-label={libelle} className="flex gap-2 overflow-x-auto no-scrollbar py-1 -mx-1 px-1">
      {options.map((o) => {
        const actif = valeur.includes(o.id);
        return (
          <motion.button
            key={o.id}
            type="button"
            aria-pressed={actif}
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(multiple ? (actif ? valeur.filter((v) => v !== o.id) : [...valeur, o.id]) : [o.id])}
            className={`relative shrink-0 min-h-[40px] px-4 rounded-full border text-sm font-semibold transition-colors duration-200 ${
              actif ? 'text-white border-[#25232B]' : 'bg-white text-[#25232B] border-[#E6DFD3] hover:border-[#673AB7]'
            }`}
          >
            {actif && (
              <motion.span
                layoutId={multiple ? undefined : `puce-active-${groupe}`}
                className="absolute inset-0 rounded-full bg-[#25232B]"
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Onglets (WAI-ARIA tabs, flèches clavier)                             */
/* ------------------------------------------------------------------ */

export function Onglets<T extends string>({
  onglets,
  actif,
  onChange,
  libelle,
}: {
  onglets: { id: T; label: string }[];
  actif: T;
  onChange: (id: T) => void;
  libelle: string;
}) {
  const groupe = useId();
  const deplacer = (sens: 1 | -1) => {
    const i = onglets.findIndex((o) => o.id === actif);
    const suivant = onglets[(i + sens + onglets.length) % onglets.length];
    onChange(suivant.id);
    requestAnimationFrame(() => document.getElementById(`${groupe}-${suivant.id}`)?.focus());
  };
  return (
    <div role="tablist" aria-label={libelle} className="inline-flex max-w-full overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[#F3EDE2]">
      {onglets.map((o) => {
        const est = o.id === actif;
        return (
          <button
            key={o.id}
            id={`${groupe}-${o.id}`}
            role="tab"
            type="button"
            aria-selected={est}
            tabIndex={est ? 0 : -1}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') deplacer(1);
              if (e.key === 'ArrowLeft') deplacer(-1);
            }}
            className={`relative shrink-0 min-h-[40px] px-4 rounded-xl text-sm font-semibold transition-colors ${est ? 'text-[#25232B]' : 'text-[#625C6B] hover:text-[#25232B]'}`}
          >
            {est && (
              <motion.span layoutId={`onglet-actif-${groupe}`} className="absolute inset-0 rounded-xl bg-white shadow-sm" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Accordéon                                                           */
/* ------------------------------------------------------------------ */

export const Accordeon: React.FC<{ elements: { titre: string; contenu: React.ReactNode }[]; ouvertParDefaut?: number | null }> = ({ elements, ouvertParDefaut = null }) => {
  const [ouvert, setOuvert] = useState<number | null>(ouvertParDefaut);
  const id = useId();
  return (
    <div className="space-y-2.5">
      {elements.map((el, i) => {
        const est = ouvert === i;
        return (
          <div key={el.titre} className="rounded-2xl border border-[#E6DFD3] bg-white overflow-hidden">
            <button
              type="button"
              aria-expanded={est}
              aria-controls={`${id}-${i}`}
              onClick={() => setOuvert(est ? null : i)}
              className="w-full min-h-[56px] px-5 py-3 flex items-center justify-between gap-4 text-left font-display font-bold"
            >
              {el.titre}
              <motion.span animate={{ rotate: est ? 180 : 0 }} transition={{ duration: base, ease }} className="inline-flex shrink-0">
                <ChevronDown className="w-5 h-5 text-[#673AB7]" />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {est && (
                <motion.div
                  id={`${id}-${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: base, ease }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-4 text-[0.9375rem] leading-relaxed text-[#625C6B]">{el.contenu}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};
