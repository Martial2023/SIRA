import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ArrowRight, Menu, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Care4AllBrand } from '../brand/Care4AllBrand';
import { studioPath } from '../../routing';
import { motionTokens, theme } from '../../theme/theme';

const p = theme.palette;
const { ease, base } = motionTokens;

/** Pastille « Studio » de la marque (maquette : fond violet, « o » orange). */
export const StudioPill: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center font-display font-extrabold leading-none tracking-[-0.02em] rounded-xl px-2.5 py-1.5 text-white ${className}`}
    style={{ backgroundColor: p.primary }}
  >
    Studi<span style={{ color: p.orange }}>o</span>
  </span>
);

/** Logo Care4All Studio : symbole + nom + pastille. */
export const StudioBrand: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <span className="inline-flex items-center gap-2">
    <Care4AllBrand size={size} />
    <StudioPill className={size === 'md' ? 'text-base sm:text-lg' : 'text-sm'} />
  </span>
);

const SECTIONS = [
  { id: 'profils', label: 'Profils' },
  { id: 'fonctionnement', label: 'Fonctionnement' },
  { id: 'avantages', label: 'Avantages' },
  { id: 'faq', label: 'FAQ' },
];

/** En-tête des pages publiques Studio (présentation, candidature, connexion). */
export const StudioHeader: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const surLanding = pathname === '/studio';
  const [ouvert, setOuvert] = useState(false);
  const [defile, setDefile] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (y) => setDefile(y > 8));

  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ouvert]);

  // Sur la présentation, les liens défilent vers la section ; ailleurs, ils y ramènent.
  const lienSection = (id: string) => (surLanding ? `#${id}` : `/studio#${id}`);
  const Lien: React.FC<{ id: string; className?: string; onClick?: () => void; children: React.ReactNode }> = ({ id, className, onClick, children }) =>
    surLanding ? (
      <a href={lienSection(id)} className={className} onClick={onClick}>{children}</a>
    ) : (
      <Link to={lienSection(id)} className={className} onClick={onClick}>{children}</Link>
    );

  return (
    <header
      className="sticky top-0 z-40 border-b transition-[box-shadow,background-color] duration-300"
      style={{
        backgroundColor: defile ? 'rgba(255,255,255,0.94)' : '#FFFFFF',
        borderColor: defile ? 'transparent' : p.border,
        boxShadow: defile ? '0 6px 24px -12px rgba(37,35,43,0.25)' : 'none',
        backdropFilter: defile ? 'blur(10px)' : undefined,
      }}
    >
      <div className={`max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 transition-[height] duration-300 ${defile ? 'h-14' : 'h-16'}`}>
        <Link to="/studio" className="inline-flex items-center rounded-lg" aria-label="Care4All Studio — présentation">
          <StudioBrand />
        </Link>

        <nav aria-label="Navigation Studio" className="hidden lg:flex items-center gap-1 text-[0.9375rem] font-semibold">
          <Link to="/" className="inline-flex items-center px-3.5 rounded-xl transition-colors hover:text-[#673AB7]">
            Accueil
          </Link>
          <Link
            to="/studio"
            aria-current={surLanding ? 'page' : undefined}
            className="inline-flex items-center px-4 rounded-xl"
            style={{ backgroundColor: p.tintViolet, color: p.primary }}
          >
            Studio
          </Link>
          {SECTIONS.map((s) => (
            <Lien key={s.id} id={s.id} className="inline-flex items-center px-3.5 rounded-xl transition-colors hover:bg-[#F2ECFA] hover:text-[#673AB7]">
              {s.label}
            </Lien>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            onClick={() => navigate(studioPath('connexion'))}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            className="hidden sm:inline-flex items-center gap-2 px-4 text-sm font-semibold rounded-xl border-[1.5px] bg-white"
            style={{ borderColor: p.primary, color: p.primary }}
          >
            <UserRound className="w-4 h-4" aria-hidden="true" />
            Se connecter
          </motion.button>
          <motion.button
            type="button"
            onClick={() => navigate(studioPath('inscription'))}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            className={`hidden md:inline-flex items-center px-5 text-sm ${theme.styles.buttonPrimary}`}
          >
            Rejoindre Studio
          </motion.button>
          <button
            type="button"
            onClick={() => setOuvert((o) => !o)}
            className="lg:hidden inline-flex items-center justify-center rounded-xl transition-colors"
            style={{ backgroundColor: ouvert ? p.primary : p.tintViolet, color: ouvert ? '#FFFFFF' : p.primary }}
            aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={ouvert}
            aria-controls="menu-studio"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={ouvert ? 'x' : 'menu'}
                initial={{ opacity: 0, rotate: -45 }}
                animate={{ opacity: 1, rotate: 0 }}
                exit={{ opacity: 0, rotate: 45 }}
                transition={{ duration: 0.15 }}
                className="inline-flex"
              >
                {ouvert ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {ouvert && (
          <motion.div
            id="menu-studio"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: base, ease }}
            className="lg:hidden absolute inset-x-0 top-full border-b bg-white max-h-[calc(100dvh-4rem)] overflow-y-auto"
            style={{ borderColor: p.border, boxShadow: '0 16px 32px -16px rgba(37,35,43,0.3)' }}
          >
            <motion.nav
              aria-label="Menu Studio"
              className="px-4 py-3"
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
            >
              {[{ id: '__accueil', label: 'Accueil Care4All' }, ...SECTIONS].map((s) => (
                <motion.div key={s.id} variants={{ hidden: { opacity: 0, x: -8 }, visible: { opacity: 1, x: 0 } }}>
                  {s.id === '__accueil' ? (
                    <Link to="/" onClick={() => setOuvert(false)} className="flex items-center justify-between py-2 text-base font-semibold border-b" style={{ borderColor: p.border }}>
                      {s.label} <ArrowRight className="w-4 h-4" style={{ color: p.muted }} />
                    </Link>
                  ) : (
                    <Lien id={s.id} onClick={() => setOuvert(false)} className="flex items-center justify-between py-2 text-base font-semibold border-b">
                      {s.label} <ArrowRight className="w-4 h-4" style={{ color: p.muted }} />
                    </Lien>
                  )}
                </motion.div>
              ))}
              <div className="pt-4 pb-1 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setOuvert(false);
                    navigate(studioPath('inscription'));
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm ${theme.styles.buttonPrimary}`}
                >
                  Rejoindre Studio <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOuvert(false);
                    navigate(studioPath('connexion'));
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold rounded-xl border-[1.5px] bg-white"
                  style={{ borderColor: p.primary, color: p.primary }}
                >
                  <UserRound className="w-4 h-4" /> Se connecter
                </button>
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
