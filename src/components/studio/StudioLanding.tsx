import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  HelpCircle,
  Laptop,
  Megaphone,
  Search,
  ShieldCheck,
  Stethoscope,
  Target,
  UserPlus,
  UserRound,
  Users,
  Zap,
  BadgeCheck,
  Building2,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { StudioHeader } from './StudioHeader';
import { Reveal, Stagger, StaggerItem, iconHover, liftable, pressable } from '../motion/primitives';
import { studioPath } from '../../routing';
import { StudioRoleId } from '../../types/care4all';
import { motionTokens, theme } from '../../theme/theme';

const p = theme.palette;
const { ease } = motionTokens;

/** Fond du Hero : violet très clair, identique au fond de la photographie (raccord sans bordure). */
const FOND_HERO = '#F8F5FD';

/** Visuels provisoires extraits de la maquette (voir public/assets/studio/LISEZMOI.md). */
const VISUELS = {
  equipe: '/assets/studio/hero-equipe.webp',
  ong: '/assets/studio/profil-ong.webp',
  expert: '/assets/studio/profil-expert.webp',
  structure: '/assets/studio/profil-structure.webp',
};

/**
 * Étiquettes posées sur la photo du Hero. Positions (centre) et tailles en % de l'image,
 * relevées sur la maquette : elles recouvrent exactement les étiquettes dessinées dans le visuel provisoire.
 */
const ETIQUETTES = [
  { label: ['ONG /', 'Association'], icon: Users, x: 13.7, y: 75.1, delay: 0.9 },
  { label: ['Expert', 'de santé'], icon: Stethoscope, x: 49.0, y: 83.2, delay: 1.0 },
  { label: ['Structure', 'sanitaire'], icon: Building2, x: 84.4, y: 74.3, delay: 1.1 },
];

const CONFIANCE = [
  { icon: ShieldCheck, texte: 'Vérification humaine et sécurisée', couleur: p.secondary },
  { icon: Zap, texte: 'Un espace dédié et personnalisable', couleur: p.orange },
  { icon: Users, texte: 'Une visibilité dans l’écosystème Care4All', couleur: p.secondary },
];

const ATOUTS = [
  { icon: BarChart3, texte: 'Mobilisez vos communautés et amplifiez votre impact', fond: p.tintViolet, couleur: p.primary },
  { icon: Megaphone, texte: 'Publiez vos campagnes, initiatives et contenus', fond: p.tintTurquoise, couleur: p.secondary },
  { icon: Users, texte: 'Partagez vos expertises et collaborez', fond: p.tintOrange, couleur: p.orange },
  { icon: Target, texte: 'Touchez plus de personnes via la plateforme Care4All', fond: p.tintRose, couleur: p.rose },
];

const POURQUOI = [
  { icon: Laptop, titre: 'Un espace dédié', texte: 'Gérez votre profil, vos contenus, vos campagnes et vos activités.', fond: p.tintViolet, pastille: '#E4D8F6', couleur: p.primary },
  { icon: Eye, titre: 'Une plus grande visibilité', texte: 'Soyez référencé dans l’Annuaire Santé de Care4All.', fond: p.tintTurquoise, pastille: '#C2ECE7', couleur: p.ink },
  { icon: Users, titre: 'Des communautés engagées', texte: 'Échangez, collaborez et mobilisez autour de la santé.', fond: p.tintOrange, pastille: '#FDDDB0', couleur: p.ink },
  { icon: ShieldCheck, titre: 'Un cadre fiable et sécurisé', texte: 'Une vérification humaine pour garantir la qualité et la confiance.', fond: p.tintRose, pastille: '#F8CCDF', couleur: p.rose },
];

const PROFILS: { role: StudioRoleId; titre: [string, string]; texte: string; image: string; ratio: string; fond: string; fleche: string; titreCouleur: string; large?: boolean }[] = [
  { role: 'inscription-ong', titre: ['ONG /', 'Association'], texte: 'Menez des campagnes, mobilisez des ressources et touchez plus de communautés.', image: VISUELS.ong, ratio: '140 / 139', fond: p.tintViolet, fleche: p.primary, titreCouleur: p.primary },
  { role: 'inscription-expert', titre: ['Expert', 'de santé'], texte: 'Partagez votre expertise, proposez des contenus fiables et accompagnez les populations.', image: VISUELS.expert, ratio: '142 / 139', fond: p.tintTurquoise, fleche: p.ink, titreCouleur: p.ink },
  { role: 'inscription-structure', titre: ['Structure', 'sanitaire'], texte: 'Présentez vos services, vos initiatives de soins et vos campagnes de santé.', image: VISUELS.structure, ratio: '192 / 103', fond: p.tintOrange, fleche: p.orange, titreCouleur: p.ink, large: true },
];

const ETAPES = [
  { icon: UserPlus, titre: '1. Choix du profil', texte: 'ONG, Expert ou Structure' },
  { icon: FileText, titre: '2. Création de compte', texte: 'Vos informations de base' },
  { icon: ClipboardList, titre: '3. Dossier professionnel', texte: 'Informations et justificatifs' },
  { icon: Search, titre: '4. Vérification', texte: 'Analyse par notre équipe' },
  { icon: BadgeCheck, titre: '5. Approbation', texte: 'Accès à votre espace Studio' },
];

const FAQ = [
  {
    q: 'Qui peut rejoindre Care4All Studio ?',
    a: 'Les ONG et associations, les professionnels de santé qualifiés et les structures sanitaires. Chaque profil dispose de son propre parcours d’inscription.',
  },
  {
    q: 'Comment se déroule la vérification ?',
    a: 'Une personne de l’équipe Care4All examine votre dossier et vos justificatifs. Aucun compte n’est validé automatiquement ; un complément peut vous être demandé.',
  },
  {
    q: 'Quels justificatifs faut-il fournir ?',
    a: 'Selon votre profil : récépissé ou statuts de l’ONG, diplôme et numéro d’ordre pour un expert, autorisation d’exercer pour une structure. Formats PDF, JPG ou PNG.',
  },
  {
    q: 'Mes documents sont-ils rendus publics ?',
    a: 'Non. Les justificatifs servent uniquement à la vérification. Votre page publique n’affiche que les informations que vous choisissez de publier, après validation.',
  },
  {
    q: 'Combien coûte Care4All Studio ?',
    a: 'Les conditions d’accès seront précisées à l’ouverture du service. Aucune information de paiement n’est demandée dans le parcours actuel.',
  },
];

const heroParent: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } } };
const heroItem: Variants = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease } } };

/** Rayons jaunes décoratifs (maquette). */
const Rayons: React.FC<{ className?: string; rotate?: number }> = ({ className = '', rotate = 0 }) => (
  <svg viewBox="0 0 60 60" className={className} aria-hidden="true" style={{ transform: `rotate(${rotate}deg)` }}>
    {[
      [30, 6, 30, 20],
      [12, 14, 20, 24],
      [6, 32, 18, 34],
    ].map(([x1, y1, x2, y2]) => (
      <line key={`${x1}${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={p.yellow} strokeWidth="5" strokeLinecap="round" />
    ))}
  </svg>
);

/** Ordinateur stylisé du bandeau final (tableau de bord schématique, aplats). */
const IllustrationOrdinateur: React.FC = () => (
  <svg viewBox="0 0 240 150" className="w-full h-auto" aria-hidden="true">
    <rect x="30" y="10" width="180" height="112" rx="10" fill="#FFFFFF" stroke={p.ink} strokeWidth="3" />
    <rect x="38" y="18" width="164" height="96" rx="4" fill={p.tintViolet} />
    <rect x="38" y="18" width="34" height="96" fill="#FFFFFF" />
    <rect x="44" y="26" width="22" height="5" rx="2.5" fill={p.primary} />
    {[38, 48, 58, 68].map((y) => <rect key={y} x="44" y={y} width="20" height="4" rx="2" fill={p.border} />)}
    <rect x="80" y="26" width="56" height="7" rx="3.5" fill={p.ink} opacity="0.75" />
    {[[80, 40], [122, 40], [164, 40], [80, 78], [122, 78], [164, 78]].map(([x, y], i) => (
      <g key={i}>
        <rect x={x} y={y} width="34" height="30" rx="5" fill="#FFFFFF" />
        <circle cx={x + 17} cy={y + 12} r="6" fill={[p.secondary, p.primary, p.orange, p.rose, p.yellow, p.secondary][i]} />
        <rect x={x + 7} y={y + 22} width="20" height="3" rx="1.5" fill={p.border} />
      </g>
    ))}
    <path d="M14 126h212l-10 14H24z" fill="#FFFFFF" stroke={p.ink} strokeWidth="3" strokeLinejoin="round" />
  </svg>
);

export const StudioLanding: React.FC = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const reduce = useReducedMotion();
  const [faqOuverte, setFaqOuverte] = useState<number | null>(0);

  // Arrivée depuis une autre page Studio avec une ancre (/studio#faq) : défilement vers la section.
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }));
  }, [hash, reduce]);

  const rejoindre = () => navigate(studioPath('inscription'));
  const connexion = () => navigate(studioPath('connexion'));

  return (
    <div className="min-h-screen bg-white" style={{ color: p.ink }}>
      <StudioHeader />

      {/* ============================== HERO ============================== */}
      <section id="haut" className="relative overflow-hidden lg:min-h-[30rem]" style={{ backgroundColor: FOND_HERO }}>
        {/* Formes décoratives en aplats (maquette) */}
        <div aria-hidden="true" className="absolute -left-24 top-40 w-48 h-64 rounded-full hidden lg:block" style={{ backgroundColor: p.tintTurquoise }} />
        <motion.div
          aria-hidden="true"
          initial={reduce ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.7, ease, delay: 0.5 }}
          className="hidden lg:block absolute -right-10 top-2 w-36 h-36 rounded-full z-10"
          style={{ backgroundColor: p.orange }}
        />

        <div className="relative lg:static max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 pt-7 lg:pt-9 grid lg:grid-cols-12 gap-5 lg:gap-0 items-start">
          <motion.div
            initial={reduce ? 'visible' : 'hidden'}
            animate="visible"
            variants={heroParent}
            className="lg:col-span-12 relative z-20 space-y-4 lg:pb-14 lg:max-w-[26rem] xl:max-w-[33rem]"
          >
            <motion.div variants={heroItem}>
              <span className="inline-flex items-center rounded-full px-3.5 py-1.5 font-display font-extrabold text-sm" style={{ backgroundColor: '#E9DFF8' }}>
                <span style={{ color: p.primary }}>Care</span>
                <span style={{ color: p.orange }}>4</span>
                <span style={{ color: p.primary }}>All</span>
                <span className="ml-1" style={{ color: p.primary }}>Studio</span>
              </span>
            </motion.div>
            <motion.h1 variants={heroItem} className="font-display font-extrabold tracking-[-0.03em] leading-[1.06] text-[2rem] sm:text-[2.4rem] lg:text-[2.2rem] xl:text-[2.45rem]">
              {/* Coupures de la maquette à partir de 1024 px ; retour à la ligne naturel en dessous */}
              Rejoignez le réseau <br className="hidden lg:block" />
              des acteurs de santé <br className="hidden lg:block" />
              qui font la différence
            </motion.h1>
            <motion.p variants={heroItem} className="text-base sm:text-[1.0625rem] leading-relaxed max-w-lg" style={{ color: p.ink }}>
              L’espace professionnel de Care4All pour les ONG, les experts de santé et les structures sanitaires.
            </motion.p>
            <motion.div variants={heroItem} className="flex flex-col sm:flex-row gap-3">
              <motion.button
                type="button"
                onClick={rejoindre}
                className={`group inline-flex items-center justify-center gap-2.5 px-7 py-3 text-base ${theme.styles.buttonPrimary}`}
                {...pressable}
              >
                Rejoindre Studio
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </motion.button>
              <motion.button
                type="button"
                onClick={connexion}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 text-base font-semibold rounded-xl border-[1.5px] bg-white"
                style={{ borderColor: p.primary, color: p.primary }}
                {...pressable}
              >
                <UserRound className="w-5 h-5" aria-hidden="true" />
                Se connecter
              </motion.button>
            </motion.div>
            <motion.ul variants={heroItem} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {CONFIANCE.map((c) => (
                <li key={c.texte} className="flex items-center gap-2 text-[0.8125rem] leading-snug">
                  <c.icon className="w-7 h-7 shrink-0" strokeWidth={1.75} style={{ color: c.couleur }} aria-hidden="true" />
                  <span>{c.texte}</span>
                </li>
              ))}
            </motion.ul>
          </motion.div>

          {/* Photographie des trois profils + étiquettes */}
          <div className="relative -mx-4 sm:mx-0 lg:absolute lg:right-0 lg:bottom-0 lg:w-[50vw] xl:w-[min(56vw,61rem)]">
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.9, ease, delay: 0.15 }}
              className="relative w-full overflow-hidden aspect-[845/250] sm:aspect-[845/370] [container-type:inline-size]"
            >
              <img
                src={VISUELS.equipe}
                alt="Un membre d’ONG, une médecin et une infirmière devant un centre de santé"
                width={1690}
                height={740}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover object-top"
              />
              {ETIQUETTES.map((e) => (
                <motion.div
                  key={e.label[0]}
                  data-etiquette={e.label.join(' ')}
                  initial={reduce ? false : { opacity: 0, y: 16, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20, delay: e.delay }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 hidden sm:flex items-center gap-[0.5em] bg-white rounded-[0.8em] shadow-[0_8px_24px_-10px_rgba(37,35,43,0.35)] px-[0.7em] font-display font-bold leading-[1.15] whitespace-nowrap overflow-hidden"
                  style={{
                    left: `${e.x}%`,
                    top: `${e.y}%`,
                    width: '22.5%',
                    height: '17%',
                    fontSize: 'clamp(9px, 1.95cqw, 17px)',
                    color: p.ink,
                  }}
                >
                  <e.icon className="w-[1.6em] h-[1.6em] shrink-0" strokeWidth={1.75} style={{ color: p.primary }} aria-hidden="true" />
                  <span>
                    {e.label[0]}
                    <br />
                    {e.label[1]}
                  </span>
                </motion.div>
              ))}
            </motion.div>
            {/* Mobile : la photo est cadrée sur sa partie haute et les étiquettes, lisibles (13 px), se posent dessous */}
            <motion.ul
              aria-label="Profils concernés"
              initial={reduce ? 'visible' : 'hidden'}
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1, delayChildren: 0.7 } } }}
              className="sm:hidden relative z-10 -mt-7 px-3 grid grid-cols-3 gap-2"
            >
              {ETIQUETTES.map((e) => (
                <motion.li
                  key={e.label[0]}
                  data-etiquette-mobile={e.label.join(' ')}
                  variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease } } }}
                  className="flex items-center gap-1.5 bg-white rounded-xl px-2 py-2 shadow-[0_8px_20px_-10px_rgba(37,35,43,0.4)] font-display font-bold text-[0.8125rem] leading-tight"
                >
                  <e.icon className="w-5 h-5 shrink-0" strokeWidth={1.75} style={{ color: p.primary }} aria-hidden="true" />
                  <span>{e.label[0]} {e.label[1]}</span>
                </motion.li>
              ))}
            </motion.ul>
            <motion.div
              aria-hidden="true"
              initial={reduce ? false : { opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease, delay: 0.7 }}
              className="absolute right-0 bottom-12 w-10 h-24 rounded-l-full hidden lg:block"
              style={{ backgroundColor: p.secondary }}
            />
          </div>
        </div>
      </section>

      {/* ============================== ATOUTS ============================== */}
      <section id="avantages" className="relative z-10 max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 mt-4 sm:-mt-4 lg:-mt-7">
        <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 bg-white rounded-3xl border px-5 py-4 sm:px-6 shadow-[0_18px_40px_-24px_rgba(103,58,183,0.35)]" style={{ borderColor: '#EFE9F7' }}>
          {ATOUTS.map((a) => (
            <StaggerItem key={a.texte} className="flex items-center gap-3.5">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-full shrink-0" style={{ backgroundColor: a.fond }}>
                <a.icon className="w-6 h-6" style={{ color: a.couleur }} aria-hidden="true" />
              </span>
              <span className="font-semibold text-sm leading-snug">{a.texte}</span>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ============================== POURQUOI ============================== */}
      <section className="max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-12 grid lg:grid-cols-12 gap-5 lg:gap-6 items-center">
        <Reveal className="lg:col-span-12 xl:col-span-3">
          <h2 className="font-display font-extrabold text-[1.75rem] xl:text-[1.625rem] tracking-[-0.025em] leading-[1.12]">Pourquoi devenir partenaire ?</h2>
          <span aria-hidden="true" className="block mt-3 w-12 h-1.5 rounded-full" style={{ backgroundColor: p.orange }} />
          <p className="mt-3 text-[0.9375rem] leading-relaxed">
            Care4All Studio vous donne les outils pour informer, mobiliser, éduquer et agir, au plus près des communautés.
          </p>
        </Reveal>
        <Stagger className="lg:col-span-12 xl:col-span-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {POURQUOI.map((c) => (
            <StaggerItem key={c.titre}>
              <motion.div {...liftable} className="h-full rounded-2xl px-5 py-4 border" style={{ backgroundColor: c.fond, borderColor: 'transparent' }}>
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ backgroundColor: c.pastille }}>
                  <motion.span variants={iconHover} className="inline-flex">
                    <c.icon className="w-6 h-6" style={{ color: c.couleur }} aria-hidden="true" />
                  </motion.span>
                </span>
                <h3 className="mt-3 font-display font-extrabold text-[1.0625rem] leading-tight">{c.titre}</h3>
                <p className="mt-1.5 text-sm leading-relaxed">{c.texte}</p>
              </motion.div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ============================== PROFILS ============================== */}
      <section id="profils" className="max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-12 grid lg:grid-cols-12 gap-5 lg:gap-6 items-center">
        <Reveal className="lg:col-span-12 xl:col-span-2">
          <h2 className="font-display font-extrabold text-[1.75rem] xl:text-[1.625rem] tracking-[-0.025em] leading-[1.12]">Quel est votre profil ?</h2>
          <span aria-hidden="true" className="block mt-3 w-12 h-1.5 rounded-full" style={{ backgroundColor: p.orange }} />
        </Reveal>
        <Stagger className="lg:col-span-12 xl:col-span-10 grid md:grid-cols-3 gap-4 pt-8">
          {PROFILS.map((pr) => (
            <StaggerItem key={pr.role}>
              <motion.button
                type="button"
                onClick={() => navigate(studioPath(pr.role))}
                {...liftable}
                className="group relative w-full h-full min-h-[8.5rem] text-left rounded-2xl flex items-stretch gap-3 pr-3"
                style={{ backgroundColor: pr.fond }}
                aria-label={`${pr.titre.join(' ')} — commencer ma candidature`}
              >
                {/* Emplacement à rapport fixe : un original HD de même proportion s'y place sans retouche du CSS. */}
                <span
                  className={`relative shrink-0 self-end overflow-hidden rounded-bl-2xl ${pr.large ? 'w-[44%] rounded-tl-2xl' : 'w-[38%] -mt-8'}`}
                  style={{ aspectRatio: pr.ratio }}
                >
                  <img src={pr.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover object-bottom" />
                </span>
                <span className="flex-1 min-w-0 py-4 flex flex-col justify-center">
                  <span className="font-display font-extrabold text-lg leading-tight" style={{ color: pr.titreCouleur }}>
                    {pr.titre[0]}
                    <br />
                    {pr.titre[1]}
                  </span>
                  <span className="mt-1.5 text-[0.8125rem] leading-snug">{pr.texte}</span>
                </span>
                <span className="self-center shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full bg-white shadow-sm transition-transform duration-200 group-hover:translate-x-1">
                  <ArrowRight className="w-5 h-5" style={{ color: pr.fleche }} aria-hidden="true" />
                </span>
              </motion.button>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ============================== FONCTIONNEMENT ============================== */}
      <section id="fonctionnement" className="max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-12 grid lg:grid-cols-12 gap-5 lg:gap-6 items-center">
        <Reveal className="lg:col-span-12 xl:col-span-2">
          <h2 className="font-display font-extrabold text-[1.75rem] xl:text-[1.625rem] tracking-[-0.025em] leading-[1.12]" style={{ color: p.primary }}>
            Comment ça fonctionne ?
          </h2>
        </Reveal>
        <Stagger className="lg:col-span-12 xl:col-span-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-5 gap-x-2">
          {ETAPES.map((e, i) => (
            <StaggerItem key={e.titre} className="relative flex flex-col items-center text-center px-1">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ backgroundColor: p.tintViolet }}>
                <e.icon className="w-6 h-6" style={{ color: i === ETAPES.length - 1 ? p.secondary : p.primary }} aria-hidden="true" />
              </span>
              <span className="mt-2.5 font-display font-bold text-[0.9375rem]">{e.titre}</span>
              <span className="mt-0.5 text-sm" style={{ color: p.muted }}>{e.texte}</span>
              {i < ETAPES.length - 1 && (
                <ArrowRight aria-hidden="true" className="hidden lg:block absolute top-3.5 -right-3 w-5 h-5" style={{ color: p.primary }} />
              )}
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ============================== FAQ ============================== */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
        <Reveal className="text-center mb-8">
          <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink, borderColor: p.border }}>
            Questions fréquentes
          </span>
          <h2 className="mt-3 font-display font-extrabold text-3xl tracking-[-0.025em]">Tout savoir sur Care4All Studio</h2>
        </Reveal>
        <Stagger className="space-y-3">
          {FAQ.map((f, i) => {
            const ouverte = faqOuverte === i;
            return (
              <StaggerItem key={f.q} className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: p.border }}>
                <button
                  type="button"
                  onClick={() => setFaqOuverte(ouverte ? null : i)}
                  aria-expanded={ouverte}
                  aria-controls={`faq-studio-${i}`}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-bold"
                >
                  {f.q}
                  <motion.span animate={{ rotate: ouverte ? 180 : 0 }} transition={{ duration: 0.25, ease }} className="inline-flex shrink-0">
                    <ChevronDown className="w-5 h-5" style={{ color: p.primary }} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {ouverte && (
                    <motion.div
                      id={`faq-studio-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-[0.95rem] leading-relaxed" style={{ color: p.muted }}>{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ============================== APPEL FINAL ============================== */}
      <section className="max-w-[86rem] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 grid lg:grid-cols-12 gap-5">
        <Reveal className="lg:col-span-9 relative overflow-hidden rounded-3xl px-6 py-6 sm:px-8 sm:py-5 flex flex-col md:flex-row items-center gap-5 lg:gap-6" style={{ backgroundColor: p.primary }}>
          <div className="relative w-44 lg:w-40 xl:w-44 shrink-0">
            <Rayons className="absolute -left-6 top-2 w-10 h-10" rotate={-20} />
            <Rayons className="absolute -right-4 -top-3 w-10 h-10" rotate={70} />
            <IllustrationOrdinateur />
          </div>
          <div className="flex-1 text-white text-center md:text-left">
            <h2 className="font-display font-extrabold text-2xl tracking-[-0.02em]">Prêt à devenir partenaire ?</h2>
            <p className="mt-1.5 text-[0.9375rem] text-white/90 leading-relaxed">
              Rejoignez Care4All Studio et contribuez à une santé plus accessible, plus proche et plus solidaire.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col xl:flex-row gap-3 shrink-0">
            <motion.button type="button" onClick={rejoindre} {...pressable} className="group inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white font-semibold" style={{ color: p.primary }}>
              Rejoindre Studio <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </motion.button>
            <motion.button type="button" onClick={connexion} {...pressable} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border-[1.5px] border-white text-white font-semibold">
              <UserRound className="w-4 h-4" /> Se connecter
            </motion.button>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-3 rounded-3xl p-6 flex gap-3 items-start" style={{ backgroundColor: p.tintTurquoise }}>
          <HelpCircle className="w-9 h-9 shrink-0" style={{ color: p.ink }} aria-hidden="true" />
          <div>
            <h2 className="font-display font-bold text-lg">Une question ?</h2>
            <p className="mt-1 text-sm leading-relaxed">
              Consultez notre FAQ pour tout savoir sur l’inscription, la vérification et l’utilisation de Care4All Studio.
            </p>
            <a href="#faq" className="mt-2 inline-flex items-center gap-1 font-bold text-sm underline underline-offset-4" style={{ color: p.ink }}>
              Voir la FAQ <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </Reveal>
      </section>

      <footer className="border-t py-6 text-center text-sm" style={{ borderColor: p.border, color: p.muted }}>
        Care4All Studio — un service de{' '}
        <Link to="/" className="font-semibold underline underline-offset-4" style={{ color: p.ink }}>
          Care4All
        </Link>
      </footer>
    </div>
  );
};
