import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, EyeOff, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PwaTabId } from '../../types/care4all';
import { FAMILLES, NAV_BUREAU, NAV_MOBILE, RUBRIQUES } from '../../theme/rubriques';
import { SiraPortrait } from '../SiraPortrait';
import { Care4AllBrand } from '../brand/Care4AllBrand';
import { quickExit } from '../../lib/quickExit';

const ressort = { type: 'spring' as const, stiffness: 480, damping: 36 };

/* ------------------------------------------------------------------ */
/* Barre de navigation mobile : 5 entrées, Sira au centre              */
/* ------------------------------------------------------------------ */

export const BarreNavigationMobile: React.FC<{ actif: PwaTabId; onChange: (t: PwaTabId) => void; siraUrl: string | null }> = ({ actif, onChange, siraUrl }) => (
  <nav
    aria-label="Navigation mobile Care4All"
    className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none"
  >
    <div className="pointer-events-auto mx-auto max-w-md flex items-end justify-between rounded-[1.75rem] bg-white border border-[#E6DFD3] px-1.5 pt-1.5 pb-1.5 shadow-[0_16px_40px_-18px_rgba(37,35,43,0.45)]">
      {NAV_MOBILE.map((id) => {
        const r = RUBRIQUES[id];
        const est = actif === id;
        if (id === 'sira') {
          return (
            <motion.button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              whileTap={{ scale: 0.92 }}
              aria-current={est ? 'page' : undefined}
              aria-label="Sira"
              className="relative flex-1 flex flex-col items-center -mt-7 min-w-0"
            >
              <span
                className="inline-flex p-1 rounded-full border-[3px] bg-white transition-colors duration-200"
                style={{ borderColor: est ? '#673AB7' : '#F2ECFA', boxShadow: '0 10px 24px -12px rgba(103,58,183,0.6)' }}
              >
                <SiraPortrait customUrl={siraUrl} size="md" />
              </span>
              <span className={`mt-0.5 text-xs font-extrabold ${est ? 'text-[#673AB7]' : 'text-[#25232B]'}`}>Sira</span>
            </motion.button>
          );
        }
        const Icone = r.icone!;
        return (
          <motion.button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            whileTap={{ scale: 0.92 }}
            aria-current={est ? 'page' : undefined}
            className="relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 rounded-[1.25rem] py-2"
          >
            {est && <motion.span layoutId="nav-mobile-actif" className="absolute inset-0 rounded-[1.25rem] bg-[#F2ECFA]" transition={ressort} />}
            <motion.span animate={{ y: est ? -1 : 0 }} className="relative inline-flex">
              <Icone className="w-[22px] h-[22px]" strokeWidth={est ? 2.4 : 1.9} style={{ color: est ? '#673AB7' : '#625C6B' }} />
            </motion.span>
            <span className={`relative text-[11px] leading-tight font-bold truncate max-w-full px-0.5 ${est ? 'text-[#673AB7]' : 'text-[#625C6B]'}`}>{r.court}</span>
          </motion.button>
        );
      })}
    </div>
  </nav>
);

/* ------------------------------------------------------------------ */
/* Barre latérale (tablette paysage et bureau)                         */
/* ------------------------------------------------------------------ */

export const BarreLaterale: React.FC<{ actif: PwaTabId; onChange: (t: PwaTabId) => void; siraUrl: string | null }> = ({ actif, onChange, siraUrl }) => (
  <aside className="hidden lg:flex lg:flex-col w-72 shrink-0 h-screen sticky top-0 border-r border-[#E6DFD3] bg-white px-4 py-6">
    <Link to="/app" className="inline-flex items-center rounded-xl px-2" aria-label="Care4All — accueil de l’application">
      <Care4AllBrand size="md" />
    </Link>
    <p className="px-2 mt-1.5 text-sm text-[#625C6B]">La santé plus proche de chacun</p>

    <nav aria-label="Navigation principale" className="mt-7 flex-1 overflow-y-auto no-scrollbar space-y-6">
      {NAV_BUREAU.map((groupe) => (
        <div key={groupe.titre}>
          <p className="px-3 mb-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[#625C6B]">{groupe.titre}</p>
          <ul className="space-y-0.5">
            {groupe.rubriques.map((id) => {
              const r = RUBRIQUES[id];
              const f = FAMILLES[r.famille];
              const est = actif === id;
              const Icone = r.icone;
              return (
                <li key={id}>
                  <motion.button
                    type="button"
                    onClick={() => onChange(id)}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.98 }}
                    aria-current={est ? 'page' : undefined}
                    className="relative w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-left text-[0.9375rem] font-semibold"
                  >
                    {est && <motion.span layoutId="barre-laterale-actif" className="absolute inset-0 rounded-2xl" style={{ backgroundColor: f.fond }} transition={ressort} />}
                    <span className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl shrink-0" style={{ backgroundColor: est ? '#FFFFFF' : f.fond }}>
                      {Icone ? <Icone className="w-[18px] h-[18px]" style={{ color: f.icone }} aria-hidden="true" /> : <SiraPortrait customUrl={siraUrl} size="xs" />}
                    </span>
                    <span className={`relative ${est ? 'text-[#25232B] font-bold' : 'text-[#25232B]'}`}>{r.label}</span>
                    {est && <span className="relative ml-auto w-1.5 h-1.5 rounded-full" style={{ backgroundColor: f.plein }} aria-hidden="true" />}
                  </motion.button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>

    {/* Aide & Protection : toujours visible, avec la sortie rapide */}
    <div className="mt-4 rounded-3xl p-3 space-y-2" style={{ backgroundColor: FAMILLES.proteger.fond }}>
      <button
        type="button"
        onClick={() => onChange('protection')}
        aria-current={actif === 'protection' ? 'page' : undefined}
        className="w-full flex items-center gap-3 px-2 rounded-2xl text-left text-[0.9375rem] font-bold"
      >
        <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white">
          <ShieldAlert className="w-[18px] h-[18px] text-[#E94E91]" aria-hidden="true" />
        </span>
        Aide &amp; Protection
      </button>
      <button
        type="button"
        onClick={quickExit}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#E94E91] bg-white text-sm font-extrabold"
      >
        <EyeOff className="w-4 h-4" aria-hidden="true" /> Sortie rapide
      </button>
    </div>
  </aside>
);

/* ------------------------------------------------------------------ */
/* En-tête mobile : marque ou retour, accès à l'aide et sortie rapide   */
/* ------------------------------------------------------------------ */

export const EnteteMobile: React.FC<{ titre?: string; onRetour?: () => void; onAide: () => void }> = ({ titre, onRetour, onAide }) => (
  <header className="lg:hidden sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur border-b border-[#E6DFD3]/70">
    <div className="flex items-center justify-between gap-2 px-4 h-16">
      {onRetour ? (
        <button type="button" onClick={onRetour} className="inline-flex items-center gap-2 pr-3 rounded-xl font-display font-bold min-w-0">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white border border-[#E6DFD3] shrink-0">
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="truncate">{titre ?? 'Retour'}</span>
          <span className="sr-only">— Retour</span>
        </button>
      ) : (
        <Link to="/app" className="inline-flex items-center rounded-xl" aria-label="Care4All — accueil de l’application">
          <Care4AllBrand size="sm" />
        </Link>
      )}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onAide}
          aria-label="Aide & Protection"
          className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#FCE5EF]"
        >
          <ShieldAlert className="w-5 h-5 text-[#E94E91]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={quickExit}
          className="inline-flex items-center gap-1.5 px-3 rounded-2xl border-2 border-[#E94E91] bg-white text-sm font-extrabold"
        >
          <EyeOff className="w-4 h-4" aria-hidden="true" /> Sortie
        </button>
      </div>
    </div>
  </header>
);
