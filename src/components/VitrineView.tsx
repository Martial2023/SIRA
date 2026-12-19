import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useMotionValueEvent, useReducedMotion, useScroll, type Variants } from 'motion/react';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  Compass,
  Download,
  Droplets,
  HandHeart,
  HeartHandshake,
  HeartPulse,
  Microscope,
  Megaphone,
  Sparkles,
  Sprout,
  Lightbulb,
  Menu,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  X,
} from 'lucide-react';
import { SpaceId, PwaTabId, StudioRoleId } from '../types/care4all';
import { campagnesApi } from '../api/campagnes';
import { CampagneResume } from '../api/studio/contrats';
import { VITRINE_FAQ } from '../data/mockData';
import { SiraPortrait } from './SiraPortrait';
import { EditorialIllustration } from './EditorialIllustrations';
import { HeroVisuel } from './vitrine/HeroVisuel';
import { HeroCartes } from './vitrine/HeroCartes';
import { AideInstallation, estInstallee } from './vitrine/AideInstallation';
import { Care4AllBrand } from './brand/Care4AllBrand';
import { Reveal, Stagger, StaggerItem, iconHover, liftable, pressable } from './motion/primitives';
import { motionTokens, theme } from '../theme/theme';

interface VitrineViewProps {
  siraPortraitUrl: string | null;
  onNavigateSpace: (space: SpaceId, options?: { pwaTab?: PwaTabId; studioRole?: StudioRoleId }) => void;
  canInstallPwa: boolean;
  onTriggerInstallPwa: () => void;
}

const NAV_ITEMS = [
  { href: '#mission', label: 'Mission' },
  { href: '#sira', label: 'Sira' },
  { href: '#apprendre', label: 'Apprendre' },
  { href: '#campagnes', label: 'Campagnes' },
  { href: '#studio', label: 'Studio' },
  { href: '#faq', label: 'FAQ' },
];

/** Les trois grandes fonctions de Sira (présentées sans prétendre que l'agent est déjà connecté). */
const SIRA_FUNCTIONS = [
  {
    icon: Lightbulb,
    title: 'Comprendre',
    text: 'Répondre à vos questions et expliquer des informations de santé en langage simple, à partir de sources éducatives vérifiées.',
    tint: theme.palette.tintYellow,
    iconColor: theme.palette.ink,
  },
  {
    icon: Compass,
    title: 'Orienter',
    text: 'Vous diriger vers les ressources, les campagnes et les acteurs de santé pertinents près de chez vous.',
    tint: theme.palette.tintTurquoise,
    iconColor: theme.palette.ink,
  },
  {
    icon: HandHeart,
    title: 'Accompagner',
    text: 'Préparer certaines démarches autorisées, comme une pré-inscription, uniquement après votre confirmation explicite.',
    tint: theme.palette.tintViolet,
    iconColor: theme.palette.primary,
  },
];

/** 03 — Thèmes de santé (présentation des contenus prévus, sans capsule présentée comme publiée). */
const THEMES_SANTE = [
  { icon: Sprout, titre: 'Puberté & croissance', texte: 'Comprendre les changements du corps, sans gêne ni culpabilité.', fond: theme.palette.tintYellow, couleur: theme.palette.ink },
  { icon: HeartPulse, titre: 'Santé sexuelle & reproductive', texte: 'Des informations claires sur la contraception, le consentement et les choix éclairés.', fond: theme.palette.tintTurquoise, couleur: theme.palette.ink },
  { icon: Microscope, titre: 'IST & dépistage VIH', texte: 'Connaître les risques, se protéger et savoir où se faire dépister.', fond: theme.palette.tintViolet, couleur: theme.palette.primary },
  { icon: Sparkles, titre: 'Autres contenus prévus', texte: 'De nouveaux thèmes viendront enrichir les conseils de santé.', fond: theme.palette.tintRose, couleur: theme.palette.ink, prevus: ['Santé mentale', 'Don de sang', 'Prévention des VBG'] },
];

/** 04 — Catégories d'initiatives (présentation des fonctionnalités tant qu'aucune campagne n'est publiée). */
const CATEGORIES_CAMPAGNES = [
  { icon: Microscope, titre: 'Dépistage', texte: 'Repérer les dépistages proposés près de chez soi, avec leurs dates et conditions d’accès.', fond: theme.palette.tintTurquoise, couleur: theme.palette.ink },
  { icon: Megaphone, titre: 'Sensibilisation', texte: 'Participer à des séances d’information et des Lives éducatifs animés par des acteurs vérifiés.', fond: theme.palette.tintYellow, couleur: theme.palette.ink },
  { icon: Droplets, titre: 'Don de sang', texte: 'Trouver une collecte, vérifier les critères pour donner et réserver un créneau.', fond: theme.palette.tintRose, couleur: theme.palette.rose },
  { icon: Stethoscope, titre: 'Consultations gratuites ou à tarif réduit', texte: 'Identifier les consultations solidaires organisées par des structures sanitaires.', fond: theme.palette.tintViolet, couleur: theme.palette.primary },
];

/** Catégories d'acteurs de l'écosystème (aucune organisation citée tant qu'aucun partenariat n'est conclu). */
const ACTEURS = [
  { icon: HeartHandshake, titre: 'ONG & Associations', texte: 'Campagnes et mobilisation', fond: theme.palette.tintViolet },
  { icon: Stethoscope, titre: 'Experts de santé', texte: 'Expertise et contenus fiables', fond: theme.palette.tintTurquoise },
  { icon: Building2, titre: 'Structures sanitaires', texte: 'Services et soins de proximité', fond: theme.palette.tintOrange },
];

/**
 * 05 — Visuel du cadre Care4All Studio : acteurs africains de santé (ONG, expert, structure sanitaire).
 * PROVISOIRE : photographie extraite de la maquette Studio, en attendant le visuel définitif.
 * Pour le remplacer, déposer le fichier puis ajuster ici le chemin, les dimensions et le cadrage (aucun autre changement).
 */
const VISUEL_STUDIO = {
  src: '/assets/studio/hero-equipe.webp',
  alt: 'Un représentant d’ONG, une médecin et une soignante de structure sanitaire, côte à côte devant un centre de santé.',
  largeur: 1690,
  hauteur: 740,
  /** Proportions du cadre : celles de l'image, pour n'écarter aucun personnage. */
  ratio: '1690 / 740',
  ajustement: 'cover' as const,
  cadrage: '50% 100%',
  /** Fond du cadre, raccord avec le fond de la photographie */
  fond: '#F8F5FD',
};

/** Badge éditorial numéroté (01, 02…) : petit, lisible, jamais un titre. */
const SectionBadge: React.FC<{ numero: string; fond: string; couleur?: string; children: React.ReactNode }> = ({ numero, fond, couleur = theme.palette.ink, children }) => (
  <span className={theme.styles.badgeSection} style={{ backgroundColor: fond, color: couleur }}>
    <span className="font-extrabold tabular-nums">{numero}</span>
    <span aria-hidden="true" className="opacity-60">•</span>
    <span>{children}</span>
  </span>
);

const { ease, base } = motionTokens;

const heroContainer: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.14, delayChildren: 0.05 } } };
const heroItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};
const heroActions: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.09 } } };
/** Couleurs relevées sur la maquette du Hero : fond crème rosé et encre du titre. */
const HERO_FOND = '#FEF5F1';
const HERO_ENCRE = '#1F1B33';
const heroTitle: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.055 } } };
const heroWord: Variants = {
  hidden: { opacity: 0, y: '0.45em' },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
};

/** Mots du titre révélés un à un (le texte reste un seul titre pour les lecteurs d'écran). */
const HeroWords: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(' ').map((word, i) => (
      // Espace réelle entre les mots : le titre se lit correctement (lecteurs d'écran, copier-coller)
      <React.Fragment key={`${word}-${i}`}>
        <motion.span variants={heroWord} className="inline-block">
          {word}
        </motion.span>{' '}
      </React.Fragment>
    ))}
  </>
);

export const VitrineView: React.FC<VitrineViewProps> = ({
  siraPortraitUrl,
  onNavigateSpace,
  canInstallPwa,
  onTriggerInstallPwa,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  // Bouton d'installation toujours proposé (sauf dans l'application déjà installée) : installation directe quand le
  // navigateur la permet (Chrome, Edge), sinon étapes à suivre (iPhone, Firefox, invitation pas encore disponible).
  const [dejaInstallee] = useState(estInstallee);
  const [aideInstallation, setAideInstallation] = useState(false);
  const installer = () => (canInstallPwa ? onTriggerInstallPwa() : setAideInstallation(true));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  /** Section visible au centre de l'écran : état actif de la navigation */
  const [sectionActive, setSectionActive] = useState<string | null>(null);
  useEffect(() => {
    const cibles = NAV_ITEMS.map((n) => document.querySelector(n.href)).filter((x): x is Element => !!x);
    const obs = new IntersectionObserver(
      (entrees) => {
        const visible = entrees.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setSectionActive(`#${visible.target.id}`);
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    cibles.forEach((c) => obs.observe(c));
    // En haut de page, aucune section n'est active
    const auSommet = () => window.scrollY < 120 && setSectionActive(null);
    window.addEventListener('scroll', auSommet, { passive: true });
    return () => {
      obs.disconnect();
      window.removeEventListener('scroll', auSommet);
    };
  }, []);
  const reduceMotion = useReducedMotion();
  /** Campagnes publiées (API NestJS). `null` : aucune disponible ou service non connecté. */
  const [campagnes, setCampagnes] = useState<CampagneResume[] | null>(null);
  useEffect(() => {
    let actif = true;
    campagnesApi
      .publiees(3)
      .then((liste) => actif && setCampagnes(liste.filter((c) => c.statut === 'publie')))
      .catch(() => actif && setCampagnes(null));
    return () => {
      actif = false;
    };
  }, []);
  const p = theme.palette;

  // En-tête : ombre et fond légèrement translucide dès que la page défile
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 8));

  // Échap ferme le menu mobile
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  return (
    <div style={{ backgroundColor: p.bg, color: p.ink }}>
      <AideInstallation ouverte={aideInstallation} onFermer={() => setAideInstallation(false)} />
      {/* En-tête de la vitrine (aucun lien vers l'administration ni vers les espaces privés) */}
      <header
        className="sticky top-0 z-30 border-b transition-[background-color,box-shadow,border-color] duration-300"
        style={{
          backgroundColor: scrolled ? 'rgba(255,255,255,0.92)' : p.surface,
          borderColor: scrolled ? 'transparent' : p.border,
          boxShadow: scrolled ? '0 6px 24px -12px rgba(37,35,43,0.25)' : 'none',
          backdropFilter: scrolled ? 'saturate(1.4) blur(10px)' : undefined,
          WebkitBackdropFilter: scrolled ? 'saturate(1.4) blur(10px)' : undefined,
        }}
      >
        <div
          className={`max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 transition-[height] duration-300 ${
            scrolled ? 'h-14 sm:h-16' : 'h-16 sm:h-[4.5rem]'
          }`}
        >
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center rounded-lg"
            aria-label="Care4All — retour en haut de la page"
          >
            <motion.span
              className="inline-flex origin-left"
              animate={{ scale: scrolled ? 0.92 : 1 }}
              transition={{ duration: base, ease }}
            >
              <Care4AllBrand size="md" />
            </motion.span>
          </a>

          <nav aria-label="Sections de la page" className="hidden lg:flex items-center gap-0.5 xl:gap-1 text-sm xl:text-[0.9375rem] font-semibold">
            {NAV_ITEMS.map((item) => {
              const actif = sectionActive === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={actif ? 'true' : undefined}
                  className={`relative inline-flex items-center px-3 xl:px-3.5 rounded-lg transition-colors duration-200 hover:text-[#673AB7] ${actif ? 'text-[#673AB7]' : 'text-[#25232B]'}`}
                >
                  {actif && (
                    <motion.span
                      layoutId="nav-vitrine-actif"
                      className="absolute inset-x-2 bottom-1 h-[3px] rounded-full bg-[#673AB7]"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      aria-hidden="true"
                    />
                  )}
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('studio', { studioRole: 'inscription' })}
              className={`hidden md:inline-flex items-center gap-1.5 px-3.5 xl:px-5 py-2 xl:py-2.5 text-sm xl:text-[0.9375rem] font-bold ${theme.styles.buttonSecondary}`}
              {...pressable}
            >
              Rejoindre Studio
            </motion.button>
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
              className={`group hidden sm:inline-flex items-center gap-1.5 xl:gap-2 px-4 xl:px-5 py-2 xl:py-2.5 text-sm xl:text-[0.9375rem] font-bold ${theme.styles.buttonPrimary}`}
              {...pressable}
            >
              Ouvrir Care4All
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </motion.button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden inline-flex items-center justify-center rounded-xl transition-colors"
              style={{ backgroundColor: mobileMenuOpen ? p.primary : p.tintViolet, color: mobileMenuOpen ? '#FFFFFF' : p.primary }}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="menu-mobile-vitrine"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={mobileMenuOpen ? 'close' : 'open'}
                  initial={{ opacity: 0, rotate: -45 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={{ opacity: 0, rotate: 45 }}
                  transition={{ duration: 0.15 }}
                  className="inline-flex"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        {/* Menu mobile */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="menu-mobile-vitrine"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: base, ease }}
              className="lg:hidden absolute inset-x-0 top-full border-b max-h-[calc(100dvh-4rem)] overflow-y-auto"
              style={{ backgroundColor: p.surface, borderColor: p.border, boxShadow: '0 16px 32px -16px rgba(37,35,43,0.3)' }}
            >
              <motion.nav
                aria-label="Menu principal"
                className="px-4 py-3"
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
              >
                {NAV_ITEMS.map((item) => (
                  <motion.a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    variants={{ hidden: { opacity: 0, x: -8 }, visible: { opacity: 1, x: 0 } }}
                    aria-current={sectionActive === item.href ? 'true' : undefined}
                    className="flex items-center justify-between py-2 text-base font-semibold border-b last:border-b-0"
                    style={{ color: sectionActive === item.href ? p.primary : p.ink, borderColor: p.border }}
                  >
                    {item.label}
                    <ArrowRight className="w-4 h-4" style={{ color: p.muted }} />
                  </motion.a>
                ))}
                <div className="pt-4 pb-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateSpace('pwa', { pwaTab: 'accueil' });
                    }}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm ${theme.styles.buttonPrimary}`}
                  >
                    Ouvrir Care4All
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateSpace('studio', { studioRole: 'inscription' });
                    }}
                    className={`w-full inline-flex items-center justify-center px-4 py-3 text-sm ${theme.styles.buttonSecondary}`}
                  >
                    Rejoindre Studio
                  </button>
                </div>
              </motion.nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* HERO — reproduction de la maquette validée */}
      <section className="overflow-x-clip" style={{ backgroundColor: HERO_FOND }}>
        <div id="top" className="max-w-[84rem] mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10 sm:pt-10 sm:pb-12 lg:pt-4 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,627fr)_minmax(0,653fr)] gap-6 sm:gap-8 lg:gap-0 items-center">
            {/*
              Textes du Hero : apparition orchestrée au chargement (badge → titre mot par mot → paragraphe → actions).
              Durées courtes, désactivées par prefers-reduced-motion.
            */}
            <motion.div
              initial={reduceMotion ? 'visible' : 'hidden'}
              animate="visible"
              variants={heroContainer}
              className="min-w-0 space-y-5 sm:space-y-6"
            >
              <motion.div variants={heroItem}>
                <span
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm sm:text-[0.9375rem] font-bold leading-tight"
                  style={{ backgroundColor: '#EFE5FA', color: p.ink }}
                >
                  <motion.span
                    className="inline-flex"
                    initial={reduceMotion ? false : { scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.3 }}
                  >
                    <HeartHandshake className="w-[1.125rem] h-[1.125rem]" style={{ color: p.primary }} aria-hidden="true" />
                  </motion.span>
                  Santé communautaire pour tous
                </span>
              </motion.div>

              <motion.h1
                variants={heroTitle}
                className="font-display font-extrabold tracking-[-0.035em] leading-[1.08] text-[clamp(1.75rem,1.05rem+3.6vw,3rem)] [text-wrap:balance]"
                style={{ color: HERO_ENCRE }}
              >
                <HeroWords text="Comprendre sa santé," />
                <motion.span
                  variants={heroWord}
                  className="inline-block -ml-[0.12em] px-[0.12em] rounded-[0.22em]"
                  style={{ backgroundColor: '#EFE5FA', color: p.primary }}
                >
                  agir à temps
                </motion.span>{' '}
                <HeroWords text="et trouver de l’aide sans barrière." />
              </motion.h1>

              <motion.p
                variants={heroItem}
                className="text-base sm:text-[1.0625rem] leading-relaxed lg:leading-[1.5] max-w-[35rem]"
                style={{ color: 'rgba(37,35,43,0.86)' }}
              >
                Care4All rassemble au Bénin des conseils fiables, des campagnes de dépistage et de don de sang près de chez
                vous, et <strong className="font-bold" style={{ color: HERO_ENCRE }}>Sira</strong>, votre alliée pour vous
                informer et vous orienter.
              </motion.p>

              <motion.div
                variants={heroActions}
                className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1"
              >
                <motion.button
                  variants={heroItem}
                  type="button"
                  onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
                  className={`group inline-flex items-center justify-center gap-2.5 min-h-[3.25rem] px-5 text-base sm:text-[1.0625rem] font-bold ${theme.styles.buttonPrimary} shadow-[0_3px_0_#3F2373]`}
                  {...pressable}
                >
                  Ouvrir Care4All
                  <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                </motion.button>
                <motion.a
                  variants={heroItem}
                  href="#sira"
                  className={`inline-flex items-center justify-center gap-3 min-h-[3.25rem] pl-2.5 pr-5 text-base sm:text-[1.0625rem] ${theme.styles.buttonAccent} shadow-[0_3px_0_#D9A520]`}
                  {...pressable}
                >
                  <SiraPortrait customUrl={siraPortraitUrl} size="xs" />
                  Découvrir Sira
                </motion.a>
                <motion.button
                  variants={heroItem}
                  type="button"
                  onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
                  className="group inline-flex items-center justify-center gap-1.5 min-h-[3rem] px-3 lg:px-2 text-base sm:text-[0.9375rem] font-bold text-[#673AB7] underline decoration-2 underline-offset-[6px] rounded-xl transition-[background-color,color] duration-200 hover:bg-[#F2ECFA] hover:text-[#56309A] hover:decoration-[3px] active:bg-[#E6DAF6]"
                >
                  Découvrir Care4All Studio
                  <ArrowRight className="lg:hidden w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </motion.button>
              </motion.div>
              {!dejaInstallee && (
                <motion.button
                  variants={heroItem}
                  type="button"
                  onClick={installer}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-[2.75rem] px-4 rounded-xl border border-[#D9CFE8] bg-white text-[0.9375rem] font-bold text-[#25232B] shadow-[0_2px_0_#E6DFD3] transition-[border-color,color,background-color] duration-200 hover:border-[#673AB7] hover:text-[#673AB7] active:bg-[#F2ECFA]"
                  {...pressable}
                >
                  <Download className="w-[1.125rem] h-[1.125rem]" aria-hidden="true" />
                  Installer l’application
                </motion.button>
              )}
            </motion.div>

            {/* Visuel : photographie et bulles santé en calques (entrée progressive, légère profondeur) */}
            <div className="min-w-0 max-w-none -mx-2 sm:mx-auto sm:w-[88%] lg:w-auto lg:mx-0 lg:-ml-5 lg:-mr-6 xl:-mr-9">
              <HeroVisuel />
            </div>
          </div>

          <div className="mt-6 sm:mt-8 lg:mt-3 max-w-none xl:-mx-9">
            <HeroCartes />
          </div>
        </div>
      </section>

      {/* MISSION • PROBLÈME • SOLUTION */}
      <section id="mission" className={`py-14 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-10">
            <SectionBadge numero="01" fond={p.tintOrange}>Mission, problème &amp; solution</SectionBadge>
            <h2 className="mt-3 titre-section">
              Combler le fossé entre l’information fiable et le terrain
            </h2>
          </Reveal>

          <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.tintRose }}>
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                Le Problème
              </div>
              <h3 className="mt-2 font-display font-bold text-xl">Rumeurs, tabous & dispersion</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: p.ink }}>
                Les jeunes et les familles peinent à distinguer l’information médicale fiable des rumeurs, à repérer les
                dépistages gratuits proches ou à demander de l’aide discrètement en cas de violence ou de sextorsion.
              </p>
            </StaggerItem>

            <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.tintViolet }}>
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.primary }}>
                Notre Mission
              </div>
              <h3 className="mt-2 font-display font-bold text-xl">Santé communautaire accessible</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: p.ink }}>
                D’abord au Bénin puis à travers l’Afrique : offrir une porte d’entrée gratuite, multilingue et
                respectueuse de la vie privée reliant communautés, ONG, experts et centres sanitaires vérifiés.
              </p>
            </StaggerItem>

            <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.tintTurquoise }}>
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                La Solution Care4All
              </div>
              <h3 className="mt-2 font-display font-bold text-xl">Application + Sira + Studio</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: p.ink }}>
                Une application web légère et gratuite, Sira pour comprendre et s’orienter, et Care4All Studio pour
                outiller les acteurs de terrain vérifiés.
              </p>
            </StaggerItem>
          </Stagger>
        </div>
      </section>

      {/* SIRA — L'AGENT IA DE CARE4ALL */}
      <section id="sira" aria-labelledby="sira-titre" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Illustration officielle */}
          <Reveal className="lg:col-span-5" y={48}>
            <div className="relative mx-auto max-w-[15rem] sm:max-w-[20rem] lg:max-w-none">
              <div
                aria-hidden="true"
                className="absolute inset-x-6 top-10 bottom-0 rounded-[2rem]"
                style={{ backgroundColor: p.tintViolet }}
              />
              <div aria-hidden="true" className="absolute right-4 top-4 w-16 h-16 rounded-full" style={{ backgroundColor: p.yellow }} />
              <div aria-hidden="true" className="absolute left-2 bottom-16 w-10 h-10 rounded-full" style={{ backgroundColor: p.secondary }} />
              <img
                src="/assets/sira-full-turquoise-600.webp"
                alt="Illustration officielle de Sira, l’agent IA de Care4All"
                width={600}
                height={800}
                loading="lazy"
                decoding="async"
                className="relative w-full max-h-[20rem] sm:max-h-[26rem] lg:max-h-[30rem] object-contain mix-blend-multiply"
              />
            </div>
          </Reveal>

          {/* Présentation éditoriale */}
          <div className="lg:col-span-7 space-y-6">
            <Reveal>
              <SectionBadge numero="02" fond={p.tintViolet} couleur={p.primary}>Sira, l’agent IA de Care4All</SectionBadge>
              <h2 id="sira-titre" className="mt-3 titre-section">
                Une alliée claire, bienveillante et encadrée
              </h2>
              <p className="mt-4 text-base leading-relaxed max-w-2xl" style={{ color: p.muted }}>
                Sira est l’agent d’intelligence artificielle de Care4All. Elle est conçue pour parler simplement, citer
                ses sources éducatives et vous laisser toujours le dernier mot. Sira ne pose jamais de diagnostic et ne
                prescrit aucun traitement.
              </p>
            </Reveal>

            <Stagger className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {SIRA_FUNCTIONS.map((fn, i) => (
                <StaggerItem key={fn.title}>
                  <motion.div
                    {...liftable}
                    className={`${theme.styles.card} h-full p-5 flex flex-col gap-3 transition-shadow duration-200 hover:shadow-[0_14px_30px_-14px_rgba(103,58,183,0.35)]`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl" style={{ backgroundColor: fn.tint }}>
                        <motion.span variants={iconHover} className="inline-flex">
                          <fn.icon className="w-5 h-5" style={{ color: fn.iconColor }} aria-hidden="true" />
                        </motion.span>
                      </span>
                      <span className="font-display font-extrabold text-2xl" style={{ color: p.border }} aria-hidden="true">
                        0{i + 1}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-lg">{fn.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: p.muted }}>
                      {fn.text}
                    </p>
                  </motion.div>
                </StaggerItem>
              ))}
            </Stagger>

            <Reveal delay={0.1}>
              <div
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5 rounded-2xl border"
                style={{ backgroundColor: p.surface, borderColor: p.border }}
              >
                <div className="flex items-start gap-3 flex-1">
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: p.primary }} aria-hidden="true" />
                  <p className="text-sm leading-relaxed" style={{ color: p.ink }}>
                    <strong>Sira est en cours d’intégration.</strong> La conversation n’est pas encore ouverte : en
                    attendant, son espace est accessible dans l’application, avec un compte Care4All.
                  </p>
                </div>
                <motion.button
                  type="button"
                  onClick={() => onNavigateSpace('pwa', { pwaTab: 'sira' })}
                  className={`group shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
                  {...pressable}
                >
                  Accéder à Sira
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </motion.button>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Application & WhatsApp */}
        <Stagger className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.surface }}>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl" style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-xl">Une application pour tous les écrans</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: p.muted }}>
              Accessible sur mobile, tablette et ordinateur avec un compte gratuit, sans stocker automatiquement vos
              données sensibles hors ligne. L’espace Aide & Protection reste ouvert sans compte.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
                className={`px-4 py-2 text-sm ${theme.styles.buttonSecondary}`}
              >
                Ouvrir l’application
              </button>
              {!dejaInstallee && (
                <button
                  type="button"
                  onClick={installer}
                  className="px-4 py-2 text-sm font-bold border rounded-xl bg-white"
                  style={{ borderColor: p.border }}
                >
                  Installer sur cet appareil
                </button>
              )}
            </div>
          </StaggerItem>

          <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.tintTurquoise }}>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-white" style={{ color: p.ink }}>
                <MessageCircle className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-xl">Sira sur WhatsApp</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: p.ink }}>
              Sira est prévue sur WhatsApp pour toucher les zones à faible bande passante, sans jamais associer
              automatiquement le numéro WhatsApp à un compte Care4All.
            </p>
            <span className="mt-3 inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-white" style={{ color: p.ink }}>
              En préparation
            </span>
          </StaggerItem>
        </Stagger>
      </section>

      {/* 03 — SANTÉ & APPRENTISSAGE */}
      <section id="apprendre" className={`py-14 sm:py-16 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end mb-8 sm:mb-10">
            <div className="min-w-0 lg:col-span-8">
              <SectionBadge numero="03" fond={p.tintYellow}>Santé &amp; apprentissage</SectionBadge>
              <h2 className="mt-3 titre-section">Apprendre et comprendre sa santé, sans tabou.</h2>
              <p className="mt-3 text-base sm:text-lg leading-relaxed max-w-2xl" style={{ color: p.muted }}>
                Des contenus accessibles pour mieux connaître son corps, prévenir les risques et faire des choix éclairés.
              </p>
            </div>
          </Reveal>

          <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {THEMES_SANTE.map((t) => (
              <StaggerItem key={t.titre} className="min-w-0">
                <motion.article
                  {...liftable}
                  className="h-full rounded-2xl border p-5 flex flex-col gap-3"
                  style={{ backgroundColor: t.fond, borderColor: 'transparent' }}
                >
                  <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-white">
                    <motion.span variants={iconHover} className="inline-flex">
                      <t.icon className="w-6 h-6" style={{ color: t.couleur }} aria-hidden="true" />
                    </motion.span>
                  </span>
                  <h3 className="font-display font-bold text-xl leading-tight">{t.titre}</h3>
                  <p className="text-[0.9375rem] leading-relaxed">{t.texte}</p>
                  {t.prevus && (
                    <ul className="mt-auto flex flex-wrap gap-1.5" aria-label="Thèmes prévus">
                      {t.prevus.map((x) => (
                        <li key={x} className="text-sm font-semibold px-2.5 py-1 rounded-full bg-white">{x}</li>
                      ))}
                    </ul>
                  )}
                </motion.article>
              </StaggerItem>
            ))}
          </Stagger>
          <p className="mt-5 text-sm" style={{ color: p.muted }}>
            Les fiches sont en cours de préparation et seront relues par des professionnels de santé avant publication.
          </p>
        </div>
      </section>

      {/* 04 — CAMPAGNES & ACTIVITÉS */}
      <section id="campagnes" className="py-14 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div>
          <Reveal className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end mb-8 sm:mb-10">
            <div className="min-w-0 lg:col-span-8">
              <SectionBadge numero="04" fond={p.tintTurquoise}>Campagnes &amp; activités</SectionBadge>
              <h2 className="mt-3 titre-section">Des initiatives de santé plus proches de vous.</h2>
              <p className="mt-3 text-base sm:text-lg leading-relaxed max-w-2xl" style={{ color: p.muted }}>
                Retrouvez les actions de santé organisées par des acteurs vérifiés, près de chez vous, et inscrivez-vous en
                quelques étapes.
              </p>
            </div>
          </Reveal>

          {campagnes && campagnes.length > 0 ? (
            // Campagnes réellement publiées (API NestJS) — affichées seulement si le serveur en renvoie
            <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {campagnes.map((c) => (
                <StaggerItem key={c.id} className={`${theme.styles.card} min-w-0 p-5`}>
                  <h3 className="font-display font-bold text-lg">{c.titre}</h3>
                  <p className="mt-1 text-sm font-semibold" style={{ color: p.muted }}>
                    {new Date(c.debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} • {c.ville}
                  </p>
                </StaggerItem>
              ))}
            </Stagger>
          ) : (
            // Aucune campagne publiée disponible : présentation des fonctionnalités, sans événement inventé
            <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {CATEGORIES_CAMPAGNES.map((c) => (
                <StaggerItem key={c.titre} className="min-w-0">
                  <motion.article {...liftable} className={`${theme.styles.card} h-full p-5 flex flex-col gap-3`}>
                    <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl" style={{ backgroundColor: c.fond }}>
                      <motion.span variants={iconHover} className="inline-flex">
                        <c.icon className="w-6 h-6" style={{ color: c.couleur }} aria-hidden="true" />
                      </motion.span>
                    </span>
                    <h3 className="font-display font-bold text-xl leading-tight">{c.titre}</h3>
                    <p className="text-[0.9375rem] leading-relaxed" style={{ color: p.muted }}>{c.texte}</p>
                  </motion.article>
                </StaggerItem>
              ))}
            </Stagger>
          )}
          <p className="mt-5 text-sm" style={{ color: p.muted }}>
            Les campagnes publiées par les acteurs de Care4All Studio apparaîtront ici après validation par notre équipe.
          </p>
        </div>

        {/* Don de sang + Prévention VBG */}
        <Stagger className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <StaggerItem className={`${theme.styles.card} min-w-0 p-6 grid grid-cols-1 sm:grid-cols-5 gap-5 items-center`} style={{ backgroundColor: p.tintRose }}>
            <div className="sm:col-span-2 max-w-[16rem] sm:max-w-none">
              <EditorialIllustration variant="blood" />
            </div>
            <div className="min-w-0 sm:col-span-3 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                <Droplets className="w-4 h-4" style={{ color: p.rose }} aria-hidden="true" /> Don de sang
              </div>
              <h3 className="font-display font-bold text-2xl leading-tight">Mobiliser des donneurs volontaires</h3>
              <p className="text-[0.9375rem] leading-relaxed">
                Care4All référencera les collectes organisées par des structures vérifiées, les critères pour donner et
                la possibilité de s’inscrire à un créneau.
              </p>
            </div>
          </StaggerItem>

          <StaggerItem className={`${theme.styles.card} min-w-0 p-6 grid grid-cols-1 sm:grid-cols-5 gap-5 items-center`} style={{ backgroundColor: p.tintViolet }}>
            <div className="sm:col-span-2 max-w-[16rem] sm:max-w-none">
              <EditorialIllustration variant="protection" />
            </div>
            <div className="min-w-0 sm:col-span-3 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider" style={{ color: p.primary }}>
                <ShieldAlert className="w-4 h-4" aria-hidden="true" /> Prévention VBG &amp; sextorsion
              </div>
              <h3 className="font-display font-bold text-2xl leading-tight">Écoute discrète &amp; sortie rapide</h3>
              <p className="text-[0.9375rem] leading-relaxed">
                Fiches d’aide face au harcèlement et au chantage intime, et bouton de sortie rapide immédiat. Aucun
                signalement automatique.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'protection' })}
                className={`px-4 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
              >
                Accéder à Aide &amp; Protection
              </button>
            </div>
          </StaggerItem>
        </Stagger>
      </section>

      {/* PARTENAIRES & ÉCOSYSTÈME + 05 — CARE4ALL STUDIO */}
      <section id="studio" className={`py-14 sm:py-16 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14">
          {/* Partenaires : catégories d'acteurs, sans organisation ni partenariat inventés */}
          <Reveal className={`${theme.styles.card} p-5 sm:p-7`} style={{ backgroundColor: p.bg }}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
              <div className="min-w-0 lg:col-span-5">
                <h3 className="font-display font-extrabold text-2xl leading-tight">Partenaires &amp; écosystème santé</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed" style={{ color: p.muted }}>
                  Care4All s’ouvre aux acteurs de santé qui souhaitent rejoindre l’écosystème. Les premiers partenaires
                  seront présentés ici après vérification.
                </p>
              </div>
              <ul className="min-w-0 lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ACTEURS.map((a) => (
                  <li key={a.titre} className="flex items-center gap-3 bg-white border rounded-xl px-4 py-3" style={{ borderColor: p.border }}>
                    <a.icon className="w-5 h-5 shrink-0" style={{ color: p.primary }} aria-hidden="true" />
                    <span className="font-display font-bold text-[0.9375rem] leading-tight">{a.titre}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          {/* 05 — Care4All Studio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <Reveal className="min-w-0 lg:col-span-6 space-y-5">
              <SectionBadge numero="05" fond={p.tintTurquoise}>Care4All Studio</SectionBadge>
              <h2 className="titre-section">Un espace pour les acteurs qui font avancer la santé.</h2>
              <p className="text-base sm:text-lg leading-relaxed" style={{ color: p.muted }}>
                ONG, professionnels de santé et structures sanitaires : présentez vos initiatives, partagez vos expertises
                et participez à l’écosystème Care4All.
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ACTEURS.map((a) => (
                  <li key={a.titre} className="min-w-0">
                    <motion.button
                      type="button"
                      onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
                      className={`${theme.styles.cardInteractive} w-full h-full p-4 text-left flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2`}
                      {...liftable}
                    >
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl shrink-0" style={{ backgroundColor: a.fond }}>
                        <motion.span variants={iconHover} className="inline-flex">
                          <a.icon className="w-5 h-5" style={{ color: p.primary }} aria-hidden="true" />
                        </motion.span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display font-bold text-[0.9375rem] leading-tight">{a.titre}</span>
                        <span className="block mt-0.5 text-sm" style={{ color: p.muted }}>{a.texte}</span>
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0 sm:hidden" style={{ color: p.primary }} aria-hidden="true" />
                    </motion.button>
                  </li>
                ))}
              </ul>

              <motion.button
                type="button"
                onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
                className={`group inline-flex items-center justify-center gap-2 px-5 py-3 text-sm sm:text-base w-full sm:w-auto ${theme.styles.buttonPrimary}`}
                {...pressable}
              >
                Découvrir Care4All Studio
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </motion.button>
            </Reveal>

            <Reveal className="min-w-0 lg:col-span-6" delay={0.1}>
              <figure
                className="relative overflow-hidden rounded-[2rem] border"
                style={{ backgroundColor: VISUEL_STUDIO.fond, borderColor: p.border, aspectRatio: VISUEL_STUDIO.ratio }}
              >
                <img
                  src={VISUEL_STUDIO.src}
                  alt={VISUEL_STUDIO.alt}
                  width={VISUEL_STUDIO.largeur}
                  height={VISUEL_STUDIO.hauteur}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full"
                  style={{ objectFit: VISUEL_STUDIO.ajustement, objectPosition: VISUEL_STUDIO.cadrage }}
                />
              </figure>
            </Reveal>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-10">
          <SectionBadge numero="06" fond={p.tintViolet} couleur={p.primary}>Questions fréquentes</SectionBadge>
          <h2 className="mt-3 titre-section">
            Transparence, sécurité & fonctionnement
          </h2>
        </Reveal>

        <Stagger className="space-y-3">
          {VITRINE_FAQ.map((item, idx) => {
            const isOpen = openFaq === idx;
            const panelId = `faq-reponse-${idx}`;
            return (
              <StaggerItem key={item.q} className={`${theme.styles.card} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold text-base"
                >
                  <span>{item.q}</span>
                  <motion.span
                    className="inline-flex shrink-0 items-center justify-center w-8 h-8 rounded-full"
                    animate={{ rotate: isOpen ? 180 : 0, backgroundColor: isOpen ? p.tintViolet : 'rgba(242,236,250,0)' }}
                    transition={{ duration: base, ease }}
                  >
                    <ChevronDown className="w-5 h-5" style={{ color: p.primary }} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: base, ease }}
                      className="overflow-hidden"
                    >
                      <motion.div
                        initial={{ y: -8 }}
                        animate={{ y: 0 }}
                        transition={{ duration: base, ease }}
                        className="px-5 pb-4 text-sm leading-relaxed"
                        style={{ color: p.muted }}
                      >
                        {item.a}
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* PIED DE PAGE (aucun lien vers l'administration) */}
      <footer className="py-12" style={{ backgroundColor: p.ink, color: '#FFFFFF' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
          <div className="sm:col-span-2 space-y-4">
            <Care4AllBrand size="lg" tone="dark" />
            <p className="text-sm text-white/75 max-w-md leading-relaxed">
              La santé accessible, là où vous êtes. Plateforme de santé communautaire destinée d’abord au Bénin, puis à
              l’Afrique.
            </p>
          </div>
          <nav aria-label="Accès publics" className="space-y-1 text-sm">
            <div className="font-display font-bold mb-2">Accès publics</div>
            <button type="button" onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })} className="block text-left text-white/75 hover:text-white">
              Ouvrir Care4All
            </button>
            <a href="#sira" className="flex items-center text-white/75 hover:text-white">
              Découvrir Sira
            </a>
            <button type="button" onClick={() => onNavigateSpace('pwa', { pwaTab: 'protection' })} className="block text-left text-white/75 hover:text-white">
              Aide & protection VBG
            </button>
          </nav>
          <nav aria-label="Acteurs de santé" className="space-y-1 text-sm">
            <div className="font-display font-bold mb-2">Acteurs de santé</div>
            <button type="button" onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })} className="block text-left text-white/75 hover:text-white">
              Care4All Studio
            </button>
            <button type="button" onClick={() => onNavigateSpace('studio', { studioRole: 'inscription-expert' })} className="block text-left text-white/75 hover:text-white">
              Candidature Expert
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
};
