import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useMotionValueEvent, useScroll, type Variants } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  ChevronDown,
  Compass,
  Download,
  Droplets,
  HandHeart,
  HeartHandshake,
  Lightbulb,
  Menu,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { SpaceId, PwaTabId, StudioRoleId } from '../types/care4all';
import { LEARN_CATEGORIES, SIMULATED_ACTIVITIES, VITRINE_FAQ } from '../data/mockData';
import { SiraPortrait } from './SiraPortrait';
import { EditorialIllustration } from './EditorialIllustrations';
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

const { ease, base } = motionTokens;

const heroContainer: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.14, delayChildren: 0.05 } } };
const heroItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease } },
};
const heroTitle: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.055 } } };
const heroWord: Variants = {
  hidden: { opacity: 0, y: '0.45em' },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease } },
};

/** Mots du titre révélés un à un (le texte reste un seul titre pour les lecteurs d'écran). */
const HeroWords: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(' ').map((word, i) => (
      <motion.span key={`${word}-${i}`} variants={heroWord} className="inline-block mr-[0.25em]">
        {word}
      </motion.span>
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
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
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 transition-[height] duration-300 ${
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
            <Care4AllBrand size="md" />
          </a>

          <nav aria-label="Sections de la page" className="hidden lg:flex items-center gap-1 text-sm font-semibold" style={{ color: p.muted }}>
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex items-center px-3 rounded-lg transition-colors hover:bg-[#F2ECFA] hover:text-[#673AB7]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
              className={`hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm ${theme.styles.buttonSecondary}`}
              {...pressable}
            >
              Rejoindre Studio
            </motion.button>
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
              className={`hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm ${theme.styles.buttonPrimary}`}
              {...pressable}
            >
              Ouvrir Care4All
              <ArrowRight className="w-4 h-4" />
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
                    className="flex items-center justify-between py-2 text-base font-semibold border-b last:border-b-0"
                    style={{ color: p.ink, borderColor: p.border }}
                  >
                    {item.label}
                    <ArrowRight className="w-4 h-4" style={{ color: p.muted }} />
                  </motion.a>
                ))}
                <div className="pt-4 pb-1 grid gap-2 sm:grid-cols-2">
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
                      onNavigateSpace('studio', { studioRole: 'presentation' });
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

      {/* HERO */}
      <section id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-10 sm:pb-14 lg:pt-14 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/*
            Textes du Hero : apparition orchestrée au chargement (badge → titre mot par mot → sous-titre → boutons).
            Les états de départ sont courts (< 1 s au total) et désactivés par prefers-reduced-motion.
          */}
          <motion.div
            initial="hidden"
            animate="visible"
            variants={heroContainer}
            className="lg:col-span-7 space-y-5 sm:space-y-6"
          >
            <motion.div variants={heroItem}>
              <span
                className={theme.styles.badge}
                style={{ backgroundColor: p.tintYellow, color: p.ink, borderColor: p.border }}
              >
                <motion.span
                  className="inline-flex"
                  initial={{ scale: 0, rotate: -30 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.35 }}
                >
                  <HeartHandshake className="w-4 h-4" style={{ color: p.primary }} aria-hidden="true" />
                </motion.span>
                Santé communautaire pour tous
              </span>
            </motion.div>

            <motion.h1 variants={heroTitle} className={`text-h1-fluid ${theme.styles.heroTitle}`}>
              <HeroWords text="Comprendre sa santé," />
              <motion.span
                variants={heroWord}
                className="inline-block px-2 py-0.5 mr-[0.25em] rounded-lg"
                style={{ backgroundColor: p.tintViolet, color: p.primary }}
              >
                agir à temps
              </motion.span>
              <HeroWords text="et trouver de l’aide sans barrière." />
            </motion.h1>

            <motion.p variants={heroItem} className="text-body-fluid max-w-2xl leading-relaxed" style={{ color: p.muted }}>
              Care4All rassemble au Bénin des ressources éducatives vérifiées, les campagnes de dépistage et de don de
              sang près de chez vous, et <strong style={{ color: p.ink }}>Sira</strong>, l’agent IA de Care4All, pensée
              pour vous aider à comprendre et à vous orienter.
            </motion.p>

            <motion.div
              variants={heroItem}
              className="flex flex-col sm:flex-wrap sm:flex-row items-stretch sm:items-center gap-3 pt-1"
            >
              <motion.button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
                className={`group inline-flex items-center justify-center gap-2 px-5 py-3 text-sm sm:text-base ${theme.styles.buttonPrimary}`}
                {...pressable}
              >
                Ouvrir Care4All
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
              <motion.a
                href="#sira"
                className={`inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm sm:text-base ${theme.styles.buttonAccent}`}
                {...pressable}
              >
                <SiraPortrait customUrl={siraPortraitUrl} size="xs" />
                Découvrir Sira
              </motion.a>
              {canInstallPwa && (
                <motion.button
                  type="button"
                  onClick={onTriggerInstallPwa}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold border bg-white rounded-xl"
                  style={{ borderColor: p.border }}
                  {...pressable}
                >
                  <Download className="w-4 h-4" />
                  Installer l’application
                </motion.button>
              )}
              <motion.button
                type="button"
                onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold underline underline-offset-4"
                style={{ color: p.primary }}
                {...pressable}
              >
                Découvrir Care4All Studio
              </motion.button>
            </motion.div>
          </motion.div>

          {/* Composition éditoriale : illustration + présentation de Sira */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 32, rotate: -1.5 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.8, ease, delay: 0.1 }}
            className="lg:col-span-5 order-first lg:order-last"
          >
            <div className={`${theme.styles.card} p-4 sm:p-5`} style={{ backgroundColor: p.surface }}>
              <EditorialIllustration variant="hero" animated />
              <a
                href="#sira"
                className="group mt-4 flex items-center gap-3 sm:gap-4 p-3 sm:p-3.5 rounded-xl border transition-colors hover:border-[#673AB7]"
                style={{ backgroundColor: p.tintViolet, borderColor: 'transparent' }}
              >
                <SiraPortrait customUrl={siraPortraitUrl} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold uppercase tracking-wider" style={{ color: p.primary }}>
                    Agent IA • En cours d’intégration
                  </span>
                  <span className="block mt-0.5 font-display font-bold text-sm sm:text-base leading-snug" style={{ color: p.ink }}>
                    Rencontrez Sira, l’agent IA de Care4All
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold" style={{ color: p.primary }}>
                    En savoir plus
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </span>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* MISSION • PROBLÈME • SOLUTION */}
      <section id="mission" className={`py-14 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl mb-10">
            <span className={theme.styles.badge} style={{ backgroundColor: p.tintOrange, color: p.ink, borderColor: p.border }}>
              01 • Mission, Problème & Solution
            </span>
            <h2 className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
              Combler le fossé entre l’information fiable et le terrain
            </h2>
          </Reveal>

          <Stagger className="grid md:grid-cols-3 gap-6">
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
                Une application web légère, ouverte sans compte pour les ressources libres, Sira pour comprendre et
                s’orienter, et Care4All Studio pour outiller les acteurs de terrain vérifiés.
              </p>
            </StaggerItem>
          </Stagger>
        </div>
      </section>

      {/* SIRA — L'AGENT IA DE CARE4ALL */}
      <section id="sira" aria-labelledby="sira-titre" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Illustration officielle */}
          <Reveal className="lg:col-span-5" y={24}>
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
              <span className={theme.styles.badge} style={{ backgroundColor: p.tintViolet, color: p.primary, borderColor: p.border }}>
                02 • Sira, l’agent IA de Care4All
              </span>
              <h2 id="sira-titre" className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
                Une alliée claire, bienveillante et encadrée
              </h2>
              <p className="mt-4 text-base leading-relaxed max-w-2xl" style={{ color: p.muted }}>
                Sira est l’agent d’intelligence artificielle de Care4All. Elle est conçue pour parler simplement, citer
                ses sources éducatives et vous laisser toujours le dernier mot. Sira ne pose jamais de diagnostic et ne
                prescrit aucun traitement.
              </p>
            </Reveal>

            <Stagger className="grid sm:grid-cols-3 gap-4">
              {SIRA_FUNCTIONS.map((fn, i) => (
                <StaggerItem key={fn.title}>
                  <motion.div
                    {...liftable}
                    className={`${theme.styles.card} h-full p-5 flex flex-col gap-3`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl" style={{ backgroundColor: fn.tint }}>
                        <fn.icon className="w-5 h-5" style={{ color: fn.iconColor }} aria-hidden="true" />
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
                    attendant, les ressources, les campagnes et l’aide sont accessibles dans l’application.
                  </p>
                </div>
                <motion.button
                  type="button"
                  onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
                  className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
                  {...pressable}
                >
                  Ouvrir Care4All
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Application & WhatsApp */}
        <Stagger className="mt-12 grid md:grid-cols-2 gap-6">
          <StaggerItem className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.surface }}>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl" style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                <Smartphone className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-xl">Une application pour tous les écrans</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: p.muted }}>
              Accessible immédiatement sur mobile, tablette et ordinateur, sans inscription pour les ressources libres
              et sans stocker automatiquement vos données sensibles hors ligne.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'accueil' })}
                className={`px-4 py-2 text-sm ${theme.styles.buttonSecondary}`}
              >
                Ouvrir l’application
              </button>
              {canInstallPwa && (
                <button
                  type="button"
                  onClick={onTriggerInstallPwa}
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

      {/* APPRENDRE */}
      <section id="apprendre" className={`py-14 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className={theme.styles.badge} style={{ backgroundColor: p.tintYellow, color: p.ink, borderColor: p.border }}>
                03 • Apprendre sans tabou
              </span>
              <h2 className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
                Capsules visuelles courtes, sourcées & audio-prêtes
              </h2>
            </div>
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('pwa', { pwaTab: 'apprendre' })}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm ${theme.styles.buttonPrimary}`}
              {...pressable}
            >
              <BookOpen className="w-4 h-4" />
              Explorer Apprendre
            </motion.button>
          </Reveal>

          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {LEARN_CATEGORIES.map((cat) => {
              const tintMap = {
                violet: p.tintViolet,
                turquoise: p.tintTurquoise,
                rose: p.tintRose,
                orange: p.tintOrange,
                yellow: p.tintYellow,
              };
              return (
                <StaggerItem key={cat.id}>
                  <motion.button
                    type="button"
                    onClick={() => onNavigateSpace('pwa', { pwaTab: 'apprendre' })}
                    className={`${theme.styles.cardInteractive} w-full h-full p-5 text-left`}
                    style={{ backgroundColor: tintMap[cat.accent] }}
                    {...liftable}
                  >
                    <span className="flex items-center justify-between text-xs font-bold" style={{ color: p.muted }}>
                      <span>{cat.duration}</span>
                      <span>Diapositives →</span>
                    </span>
                    <span className="block mt-2 font-display font-bold text-xl">{cat.title}</span>
                    <span className="block mt-1.5 text-sm" style={{ color: p.ink }}>
                      {cat.subtitle}
                    </span>
                  </motion.button>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* CAMPAGNES • DONS DE SANG • PRÉVENTION VBG */}
      <section id="campagnes" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div>
          <Reveal className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink, borderColor: p.border }}>
                04 • Campagnes & Activités (aperçu simulé)
              </span>
              <h2 className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
                Dépistages, sensibilisations & Lives près de chez vous
              </h2>
            </div>
            <motion.button
              type="button"
              onClick={() => onNavigateSpace('pwa', { pwaTab: 'activites' })}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm ${theme.styles.buttonSecondary}`}
              {...pressable}
            >
              <Calendar className="w-4 h-4" />
              Voir le calendrier
            </motion.button>
          </Reveal>

          <Stagger className="grid md:grid-cols-3 gap-5">
            {SIMULATED_ACTIVITIES.slice(0, 3).map((act) => (
              <StaggerItem key={act.id} className={`${theme.styles.card} p-5 flex flex-col justify-between`}>
                <div>
                  <span className={theme.styles.badge} style={{ backgroundColor: p.surfaceAlt, borderColor: p.border }}>
                    {act.typeLabel} • Démo
                  </span>
                  <h3 className="mt-3 font-display font-bold text-lg">{act.title}</h3>
                  <p className="mt-1 text-xs font-semibold" style={{ color: p.muted }}>
                    {act.dateLabel} • {act.city}
                  </p>
                  <p className="mt-2 text-sm" style={{ color: p.muted }}>
                    {act.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSpace('pwa', { pwaTab: 'activites' })}
                  className="group mt-4 text-sm font-bold inline-flex items-center gap-1 self-start"
                  style={{ color: p.primary }}
                >
                  Ouvrir la fiche activité <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </StaggerItem>
            ))}
          </Stagger>
        </div>

        {/* Dons de sang + Prévention VBG */}
        <Stagger className="grid lg:grid-cols-2 gap-6">
          <StaggerItem className={`${theme.styles.card} p-6 grid sm:grid-cols-5 gap-5 items-center`} style={{ backgroundColor: p.tintRose }}>
            <div className="sm:col-span-2">
              <EditorialIllustration variant="blood" />
            </div>
            <div className="sm:col-span-3 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                <Droplets className="w-4 h-4" style={{ color: p.rose }} /> Dons de sang
              </div>
              <h3 className="font-display font-bold text-2xl">Mobiliser des donneurs volontaires</h3>
              <p className="text-sm leading-relaxed">
                Repérez les collectes officielles, vérifiez les critères d’aptitude et réservez un créneau de passage
                en toute simplicité.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'activites' })}
                className={`px-4 py-2 text-sm ${theme.styles.buttonAccent}`}
              >
                Trouver une collecte (démo)
              </button>
            </div>
          </StaggerItem>

          <StaggerItem className={`${theme.styles.card} p-6 grid sm:grid-cols-5 gap-5 items-center`} style={{ backgroundColor: p.tintViolet }}>
            <div className="sm:col-span-2">
              <EditorialIllustration variant="protection" />
            </div>
            <div className="sm:col-span-3 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider" style={{ color: p.primary }}>
                <ShieldAlert className="w-4 h-4" /> Prévention VBG & Sextorsion
              </div>
              <h3 className="font-display font-bold text-2xl">Écoute discrète & sortie rapide</h3>
              <p className="text-sm leading-relaxed">
                Fiches d’aide face au harcèlement et au chantage intime, contacts officiels vérifiés et bouton Sortie
                rapide immédiat. Aucun signalement automatique.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSpace('pwa', { pwaTab: 'protection' })}
                className={`px-4 py-2 text-sm ${theme.styles.buttonPrimary}`}
              >
                Accéder à Aide & Protection
              </button>
            </div>
          </StaggerItem>
        </Stagger>
      </section>

      {/* PARTENAIRES & CARE4ALL STUDIO */}
      <section id="studio" className={`py-14 ${theme.styles.editorialDivider}`} style={{ backgroundColor: p.surface }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Partenaires (données simulées) */}
          <Reveal className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.bg }}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="font-display font-bold text-lg">Partenaires & écosystème santé</h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border" style={{ borderColor: p.border }}>
                Exemples simulés — aucune affiliation réelle revendiquée
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                'ONG Santé Jeunes [Démo]',
                'Réseau Transfusion [Démo]',
                'Cliniques Partenaires [Démo]',
                'Collectif Écoute VBG [Démo]',
              ].map((partner) => (
                <div key={partner} className="bg-white border p-3.5 text-center text-xs font-bold rounded-xl" style={{ borderColor: p.border }}>
                  {partner}
                </div>
              ))}
            </div>
          </Reveal>

          {/* Care4All Studio */}
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <Reveal className="lg:col-span-6 space-y-4">
              <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink, borderColor: p.border }}>
                05 • Care4All Studio
              </span>
              <h2 className={`text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
                L’espace dédié aux ONG, Experts et Structures sanitaires
              </h2>
              <p className="text-sm sm:text-base leading-relaxed" style={{ color: p.muted }}>
                Publiez vos campagnes, co-produisez des capsules Apprendre, animez des Lives éducatifs et répondez aux
                appels à projets transparents. Chaque compte professionnel passe par une vérification humaine des
                justificatifs.
              </p>

              <div className="grid sm:grid-cols-3 gap-3 pt-2">
                {[
                  // Aucun accès direct à un espace professionnel : on oriente vers la présentation
                  // Studio (ONG, Structure) ou vers la candidature (Expert, seul parcours existant).
                  { icon: HeartHandshake, label: 'ONG & Associations', role: 'presentation' as StudioRoleId },
                  { icon: Stethoscope, label: 'Experts santé', role: 'inscription-expert' as StudioRoleId },
                  { icon: Building2, label: 'Structures sanitaires', role: 'presentation' as StudioRoleId },
                ].map((item) => (
                  <motion.button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigateSpace('studio', { studioRole: item.role })}
                    className={`${theme.styles.cardInteractive} p-4 text-left`}
                    {...liftable}
                  >
                    <item.icon className="w-5 h-5" style={{ color: p.primary }} />
                    <span className="block mt-2 font-display font-bold text-sm">{item.label}</span>
                    <span className="block mt-0.5 text-xs" style={{ color: p.muted }}>
                      Découvrir →
                    </span>
                  </motion.button>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <motion.button
                  type="button"
                  onClick={() => onNavigateSpace('studio', { studioRole: 'presentation' })}
                  className={`inline-flex items-center gap-2 px-5 py-3 text-sm ${theme.styles.buttonPrimary}`}
                  {...pressable}
                >
                  Découvrir Care4All Studio
                </motion.button>
                <motion.button
                  type="button"
                  onClick={() => onNavigateSpace('studio', { studioRole: 'inscription-expert' })}
                  className={`inline-flex items-center gap-2 px-5 py-3 text-sm ${theme.styles.buttonSecondary}`}
                  {...pressable}
                >
                  <Users className="w-4 h-4" />
                  Candidature Expert
                </motion.button>
              </div>
            </Reveal>

            <Reveal className="lg:col-span-6" delay={0.1}>
              <div className={`${theme.styles.card} p-6`} style={{ backgroundColor: p.tintYellow }}>
                <EditorialIllustration variant="studio" />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-10">
          <span className={theme.styles.badge} style={{ backgroundColor: p.tintViolet, color: p.primary, borderColor: p.border }}>
            06 • Questions fréquentes
          </span>
          <h2 className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>
            Transparence, sécurité & fonctionnement
          </h2>
        </Reveal>

        <div className="space-y-3">
          {VITRINE_FAQ.map((item, idx) => {
            const isOpen = openFaq === idx;
            const panelId = `faq-reponse-${idx}`;
            return (
              <div key={item.q} className={`${theme.styles.card} overflow-hidden`}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold text-base"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    style={{ color: p.primary }}
                  />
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
                      <div className="px-5 pb-4 text-sm leading-relaxed" style={{ color: p.muted }}>
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* PIED DE PAGE (aucun lien vers l'administration) */}
      <footer className="py-12" style={{ backgroundColor: p.ink, color: '#FFFFFF' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid sm:grid-cols-2 md:grid-cols-4 gap-8">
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
