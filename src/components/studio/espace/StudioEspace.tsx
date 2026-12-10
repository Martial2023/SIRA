import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  ChevronDown,
  Eye,
  FileText,
  Home,
  ImageIcon,
  Images,
  LogOut,
  Megaphone,
  Menu,
  Radio,
  Settings,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EspaceModuleId } from '../../../types/care4all';
import { espacePath } from '../../../routing';
import { studioApi } from '../../../api/studio/client';
import { MODE_APERCU } from '../../../lib/auth';
import { useActionsSession, useSession } from '../../../lib/session';
import { sessionStudioApercu } from '../../../apercu/profils';
import { contenuVide, SessionStudio, StatutVerification } from '../../../api/studio/contrats';
import { ServiceNonConnecteError } from '../../../lib/auth';
import { StudioBrand } from '../StudioHeader';
import { OrganisationPublicPage } from '../OrganisationPublicPage';
import { EditeurPage } from './EditeurPage';
import { ApercuModal } from './ApercuModal';
import { Stagger, StaggerItem, iconHover, liftable, pressable } from '../../motion/primitives';
import { motionTokens, theme } from '../../../theme/theme';

const p = theme.palette;
const { ease } = motionTokens;

type EtatSession = { etat: 'chargement' } | { etat: 'ok'; session: SessionStudio } | { etat: 'indisponible' };

export const MODULES: { id: EspaceModuleId; label: string; icon: typeof Home; description: string }[] = [
  { id: 'accueil', label: 'Accueil', icon: Home, description: '' },
  { id: 'page', label: 'Ma page publique', icon: ImageIcon, description: 'Logo, couverture, présentation et contacts.' },
  { id: 'campagnes', label: 'Mes campagnes', icon: Megaphone, description: 'Créez et suivez vos campagnes de santé.' },
  { id: 'publications', label: 'Mes publications', icon: FileText, description: 'Articles, actualités et ressources.' },
  { id: 'lives', label: 'Lives & vidéos', icon: Radio, description: 'Diffusions en direct et vidéos éducatives.' },
  { id: 'equipe', label: 'Mon équipe', icon: Users, description: 'Membres, rôles et invitations.' },
  { id: 'inscriptions', label: 'Inscriptions', icon: CalendarCheck, description: 'Participants inscrits à vos activités.' },
  { id: 'galerie', label: 'Galerie', icon: Images, description: 'Photos et vidéos de vos actions.' },
  { id: 'notifications', label: 'Notifications', icon: Bell, description: 'Décisions de modération et messages.' },
  { id: 'parametres', label: 'Paramètres', icon: Settings, description: 'Organisation, sécurité et préférences.' },
];

const LIBELLES_STATUT: Record<StatutVerification, string> = {
  brouillon: 'Dossier en brouillon',
  soumis: 'Dossier soumis',
  en_verification: 'Vérification en cours',
  complement_demande: 'Complément demandé',
  approuve: 'Organisation vérifiée',
  refuse: 'Dossier refusé',
  suspendu: 'Compte suspendu',
};

/** Espace professionnel (protégé). Les données viennent exclusivement de l'API NestJS. */
export const StudioEspace: React.FC<{ module: EspaceModuleId }> = ({ module }) => {
  const [session, setSession] = useState<EtatSession>({ etat: 'chargement' });
  const [tiroir, setTiroir] = useState(false);
  const reduce = useReducedMotion();
  const sessionApp = useSession();

  useEffect(() => {
    let actif = true;
    studioApi
      .session()
      .then((s) => actif && setSession({ etat: 'ok', session: s }))
      .catch((e) => {
        if (!actif) return;
        // Mode aperçu : organisation fictive du profil choisi (jamais en version publiée)
        const fictive =
          e instanceof ServiceNonConnecteError && MODE_APERCU && sessionApp.statut === 'apercu' ? sessionStudioApercu(sessionApp.profil) : null;
        // Toute autre erreur (réseau, 403, 5xx) : état « indisponible » explicite, jamais de chargement infini
        setSession(fictive ? { etat: 'ok', session: fictive } : { etat: 'indisponible' });
      });
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => setTiroir(false), [module]);

  const nomOrganisation = session.etat === 'ok' ? session.session.organisation.nom : null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: p.bg, color: p.ink }}>
      <EnteteEspace session={session} onMenu={() => setTiroir(true)} />

      <div className="max-w-[90rem] mx-auto flex">
        {/* Barre latérale (ordinateur) */}
        <aside className="hidden lg:block w-64 shrink-0 border-r bg-white min-h-[calc(100vh-4.5rem)]" style={{ borderColor: p.border }}>
          <div className="sticky top-[4.5rem] p-4">
            <NavigationEspace module={module} />
          </div>
        </aside>

        {/* Tiroir (mobile / tablette) */}
        <AnimatePresence>
          {tiroir && (
            <motion.div className="lg:hidden fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="absolute inset-0 bg-[#25232B]/50" onClick={() => setTiroir(false)} aria-hidden="true" />
              <motion.aside
                role="dialog"
                aria-modal="true"
                aria-label="Menu de l’espace Studio"
                initial={reduce ? false : { x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                className="absolute inset-y-0 left-0 w-[82%] max-w-xs bg-white p-4 overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-4">
                  <StudioBrand size="sm" />
                  <button type="button" onClick={() => setTiroir(false)} aria-label="Fermer le menu" className="inline-flex items-center justify-center rounded-xl" style={{ backgroundColor: p.tintViolet }}>
                    <X className="w-5 h-5" style={{ color: p.primary }} />
                  </button>
                </div>
                <NavigationEspace module={module} />
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={module}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease }}
            >
              {module === 'accueil' && <AccueilEspace session={session} nomOrganisation={nomOrganisation} />}
              {module === 'page' && <EditeurPage organisationId={session.etat === 'ok' ? session.session.organisation.id : null} />}
              {module !== 'accueil' && module !== 'page' && <ModuleEnPreparation module={module} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */

const EnteteEspace: React.FC<{ session: EtatSession; onMenu: () => void }> = ({ session, onMenu }) => {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const fermer = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('mousedown', fermer);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('mousedown', fermer);
      document.removeEventListener('keydown', echap);
    };
  }, [menu]);

  const nonLues = session.etat === 'ok' ? session.session.notificationsNonLues : 0;
  const membre = session.etat === 'ok' ? session.session.membre.nom : null;
  const organisation = session.etat === 'ok' ? session.session.organisation.nom : null;

  return (
    <header className="sticky top-0 z-40 h-[4.5rem] bg-white border-b" style={{ borderColor: p.border }}>
      <div className="max-w-[90rem] mx-auto h-full px-3 sm:px-6 flex items-center gap-2 sm:gap-4">
        <button type="button" onClick={onMenu} className="lg:hidden inline-flex items-center justify-center rounded-xl" aria-label="Ouvrir le menu">
          <Menu className="w-6 h-6" />
        </button>
        <Link to={espacePath()} className="inline-flex items-center rounded-lg min-w-0" aria-label="Accueil de l’espace Studio">
          <StudioBrand size="sm" />
        </Link>
        <div className="hidden md:flex items-center gap-2 ml-2 pl-4 border-l min-w-0" style={{ borderColor: p.border }}>
          {session.etat === 'chargement' ? (
            <span className="h-4 w-40 rounded-full animate-pulse" style={{ backgroundColor: p.surfaceAlt }} aria-label="Chargement de l’organisation" />
          ) : (
            <span className="font-display font-bold truncate">{organisation ?? 'Organisation non chargée'}</span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link to={espacePath('notifications')} className="relative inline-flex items-center justify-center rounded-xl" aria-label={nonLues ? `Notifications (${nonLues} non lues)` : 'Notifications'}>
            <Bell className="w-6 h-6" />
            {nonLues > 0 && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ backgroundColor: p.secondary }} />}
          </Link>
          <div className="relative" ref={ref}>
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-haspopup="menu"
              aria-label="Menu du membre"
              className="inline-flex items-center gap-1.5 rounded-full pl-1 pr-1 sm:pr-2"
            >
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full" style={{ backgroundColor: p.primary }}>
                <UserRound className="w-5 h-5 text-white" aria-hidden="true" />
              </span>
              <ChevronDown className={`hidden sm:block w-4 h-4 transition-transform ${menu ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.18, ease }}
                  className="absolute right-0 mt-2 w-64 rounded-2xl border bg-white p-2 shadow-[0_18px_40px_-16px_rgba(37,35,43,0.35)] origin-top-right"
                  style={{ borderColor: p.border }}
                >
                  <div className="px-3 py-2 text-sm">
                    <div className="font-semibold">{membre ?? 'Membre non connecté'}</div>
                    <div style={{ color: p.muted }}>{organisation ?? 'Session indisponible'}</div>
                  </div>
                  <Link role="menuitem" to={espacePath('parametres')} onClick={() => setMenu(false)} className="flex items-center gap-2 px-3 rounded-xl text-sm hover:bg-[#F2ECFA]">
                    <Settings className="w-4 h-4" /> Paramètres
                  </Link>
                  <BoutonDeconnexion />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};

/* ------------------------------------------------------------------ */

const NavigationEspace: React.FC<{ module: EspaceModuleId }> = ({ module }) => {
  const navigate = useNavigate();
  return (
    <motion.nav
      aria-label="Espace Studio"
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.03 } } }}
      className="space-y-1"
    >
      {MODULES.map((m) => {
        const actif = m.id === module;
        return (
          <motion.button
            key={m.id}
            type="button"
            onClick={() => navigate(espacePath(m.id))}
            variants={{ hidden: { opacity: 0, x: -12 }, visible: { opacity: 1, x: 0 } }}
            whileHover={{ x: 3 }}
            aria-current={actif ? 'page' : undefined}
            className="relative w-full flex items-center gap-3 px-3 text-[0.95rem] font-semibold text-left rounded-xl"
            style={{ color: actif ? p.primary : p.ink }}
          >
            {actif && (
              <motion.span
                layoutId="espace-nav-actif"
                className="absolute inset-0 rounded-xl"
                style={{ backgroundColor: p.tintViolet }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <m.icon className="relative w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="relative">{m.label}</span>
          </motion.button>
        );
      })}
    </motion.nav>
  );
};

/* ------------------------------------------------------------------ */

const AccueilEspace: React.FC<{ session: EtatSession; nomOrganisation: string | null }> = ({ session, nomOrganisation }) => {
  const navigate = useNavigate();
  const [apercu, setApercu] = useState(false);
  const statut = session.etat === 'ok' ? session.session.organisation.statutVerification : null;
  const principaux = MODULES.filter((m) => ['campagnes', 'publications', 'lives', 'equipe'].includes(m.id));
  const secondaires = MODULES.filter((m) => ['inscriptions', 'galerie', 'notifications', 'parametres'].includes(m.id));

  return (
    <div className="space-y-6">
      {/* Bannière d'accueil */}
      <section className="relative overflow-hidden rounded-3xl px-5 sm:px-8 py-6 sm:py-8 min-h-[11rem] sm:min-h-[12rem]" style={{ backgroundColor: '#F5EFFE' }}>
        <div className="relative z-10 max-w-[60%] sm:max-w-[55%]">
          <p className="font-display font-bold text-sm sm:text-base" style={{ color: p.primary }}>
            Care4All Studio / Organisation
          </p>
          <h1 className="mt-2 font-display font-extrabold tracking-[-0.03em] leading-[1.05] text-[1.75rem] sm:text-4xl lg:text-[2.6rem]">
            Bienvenue dans votre espace
          </h1>
        </div>
        <motion.img
          src="/assets/studio/espace-batiment.webp"
          alt=""
          aria-hidden="true"
          initial={{ opacity: 0, x: 30, scale: 0.94 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={{ duration: 0.7, ease, delay: 0.1 }}
          className="absolute right-0 bottom-0 w-[46%] sm:w-[40%] max-w-[22rem] aspect-[564/480] object-contain object-bottom"
        />
      </section>

      {/* Organisation et statut de vérification (données serveur uniquement) */}
          <div className="flex flex-wrap items-center gap-2 -mt-2">
        {session.etat === 'chargement' && <span className="h-7 w-44 rounded-full animate-pulse bg-white" aria-label="Chargement du statut" />}
        {session.etat === 'ok' && (
          <>
            <span className="font-semibold">{nomOrganisation}</span>
            {statut && <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>{LIBELLES_STATUT[statut]}</span>}
          </>
        )}
        {session.etat === 'indisponible' && (
          <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>
            Statut de vérification indisponible : service non connecté
          </span>
        )}
      </div>

      {/* Ma page publique */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease, delay: 0.1 }}
        className="rounded-3xl p-5 sm:p-7 flex flex-col sm:flex-row gap-5 sm:items-center"
        style={{ backgroundColor: '#F5EEFD' }}
      >
        <div className="relative shrink-0 self-start">
          <span className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-3xl" style={{ backgroundColor: '#E7DBF8' }}>
            <ImageIcon className="w-10 h-10 sm:w-12 sm:h-12" style={{ color: p.primary }} aria-hidden="true" />
          </span>
          <svg viewBox="0 0 40 40" className="absolute -top-4 -right-4 w-9 h-9" aria-hidden="true">
            {[[20, 4, 20, 13], [30, 9, 25, 16], [35, 22, 27, 23]].map(([a, b, c, d]) => (
              <line key={a + b} x1={a} y1={b} x2={c} y2={d} stroke={p.yellow} strokeWidth="4" strokeLinecap="round" />
            ))}
          </svg>
        </div>
        <div className="flex-1">
          <h2 className="font-display font-extrabold text-2xl sm:text-[1.75rem] tracking-[-0.02em]" style={{ color: p.primary }}>
            Votre page publique
          </h2>
          <p className="mt-1.5 text-base leading-relaxed" style={{ color: p.ink }}>
            Ajoutez votre logo, une couverture, une description et vos coordonnées pour présenter votre organisation
            aux communautés.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row gap-3">
            <motion.button type="button" onClick={() => navigate(espacePath('page'))} {...pressable} className={`group inline-flex items-center justify-center gap-2 px-6 py-3 text-base ${theme.styles.buttonPrimary}`}>
              Modifier ma page <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </motion.button>
            <motion.button
              type="button"
              onClick={() => setApercu(true)}
              {...pressable}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-base font-semibold rounded-xl border-[1.5px] bg-white"
              style={{ borderColor: p.secondary, color: p.ink }}
            >
              <Eye className="w-5 h-5" style={{ color: p.secondary }} aria-hidden="true" /> Prévisualiser
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* Modules principaux */}
      <Stagger className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {principaux.map((m) => (
          <StaggerItem key={m.id}>
            <motion.button
              type="button"
              onClick={() => navigate(espacePath(m.id))}
              {...liftable}
              className="group w-full h-full text-left bg-white rounded-3xl border p-4 sm:p-5 flex flex-col gap-3 shadow-[0_2px_0_#E6DFD3] hover:shadow-[0_16px_30px_-16px_rgba(103,58,183,0.35)] transition-shadow"
              style={{ borderColor: p.border }}
            >
              <span className="flex items-start justify-between">
                <span className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl" style={{ backgroundColor: '#F2ECFA' }}>
                  <motion.span variants={iconHover} className="inline-flex">
                    <m.icon className="w-7 h-7 sm:w-8 sm:h-8" style={{ color: p.primary }} aria-hidden="true" />
                  </motion.span>
                </span>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full transition-transform group-hover:translate-x-1" style={{ backgroundColor: p.tintTurquoise }}>
                  <ArrowRight className="w-5 h-5" style={{ color: p.ink }} aria-hidden="true" />
                </span>
              </span>
              <span className="font-display font-extrabold text-lg sm:text-xl tracking-[-0.01em] leading-tight">{m.label}</span>
              <span className="text-sm leading-snug" style={{ color: p.muted }}>{m.description}</span>
            </motion.button>
          </StaggerItem>
        ))}
      </Stagger>

      {/* Navigation secondaire */}
      <nav aria-label="Autres rubriques" className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {secondaires.map((m) => (
          <motion.button
            key={m.id}
            type="button"
            onClick={() => navigate(espacePath(m.id))}
            {...pressable}
            className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white border text-sm font-semibold text-left"
            style={{ borderColor: p.border }}
          >
            <m.icon className="w-5 h-5 shrink-0" style={{ color: p.primary }} aria-hidden="true" />
            {m.label}
          </motion.button>
        ))}
      </nav>

      <ApercuModal ouvert={apercu} onFermer={() => setApercu(false)} note="Aucune page enregistrée : l’aperçu affiche une page vide.">
        {(format) => (
          <OrganisationPublicPage
            format={format}
            apercu
            organisation={{ id: '', slug: '', type: 'ong', contenu: contenuVide(), verifiee: false, campagnes: [], publications: [], lives: [] }}
          />
        )}
      </ApercuModal>
    </div>
  );
};

/** Déconnexion réelle (révocation côté serveur). Un échec est annoncé tel quel : rien n'est simulé. */
const BoutonDeconnexion: React.FC = () => {
  const { deconnecter } = useActionsSession();
  const sessionApp = useSession();
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'echec'>('repos');
  const actif = sessionApp.statut === 'connecte';
  return (
    <>
      <button
        role="menuitem"
        type="button"
        disabled={!actif || etat === 'envoi'}
        onClick={async () => {
          setEtat('envoi');
          if (!(await deconnecter('/studio/connexion'))) setEtat('echec');
        }}
        className="w-full flex items-center gap-2 px-3 rounded-xl text-sm hover:bg-[#F2ECFA] disabled:opacity-60"
        title={actif ? undefined : 'Disponible avec une session réelle'}
      >
        <LogOut className="w-4 h-4" /> {etat === 'envoi' ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
      {etat === 'echec' && (
        <p role="alert" className="px-3 py-2 text-xs font-semibold text-[#25232B]">
          La déconnexion n’a pas été confirmée par le serveur. Vous êtes toujours connecté : réessayez.
        </p>
      )}
    </>
  );
};

/* ------------------------------------------------------------------ */

const DETAILS_MODULES: Partial<Record<EspaceModuleId, string>> = {
  campagnes:
    'Créez une campagne en brouillon, soumettez-la, puis un administrateur habilité la vérifie. Une fois approuvée, elle apparaît automatiquement dans Campagnes & Soins, sur votre page publique et dans la recherche Care4All, où le public peut s’inscrire.',
  publications: 'Rédigez des articles et ressources ; chaque publication est relue avant d’être visible dans l’application.',
  lives: 'Planifiez des diffusions en direct et publiez des vidéos éducatives, après validation.',
  equipe: 'Invitez des membres et attribuez-leur un rôle : propriétaire, éditeur ou contributeur.',
  inscriptions: 'Consultez les participants inscrits à vos activités, dans le respect de leur consentement.',
  galerie: 'Rassemblez les photos et vidéos de vos actions ; seules les images autorisées sont publiées.',
  notifications: 'Retrouvez les décisions de modération et les messages de l’équipe Care4All.',
  parametres: 'Gérez les informations de votre organisation, la sécurité du compte et vos préférences.',
};

const ModuleEnPreparation: React.FC<{ module: EspaceModuleId }> = ({ module }) => {
  const m = MODULES.find((x) => x.id === module)!;
  return (
    <section className="space-y-5">
      <div className="flex items-center gap-4">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ backgroundColor: p.tintViolet }}>
          <m.icon className="w-7 h-7" style={{ color: p.primary }} aria-hidden="true" />
        </span>
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em]">{m.label}</h1>
      </div>
      <div className="rounded-3xl bg-white border p-6 space-y-3 max-w-3xl" style={{ borderColor: p.border }}>
        <span className={theme.styles.badge} style={{ backgroundColor: p.tintOrange, color: p.ink, borderColor: p.border }}>
          Module en préparation
        </span>
        <p className="text-base leading-relaxed">{DETAILS_MODULES[module]}</p>
        <p className="text-sm" style={{ color: p.muted }}>
          Ce module sera branché sur l’API NestJS lors d’un prochain lot. Aucune donnée n’est affichée tant qu’elle ne
          provient pas du serveur.
        </p>
      </div>
    </section>
  );
};
