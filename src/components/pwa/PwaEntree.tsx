import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, BookOpen, Calendar, HeartHandshake, LifeBuoy, Lightbulb, MapPin, Megaphone, Sprout, Stethoscope, Users, Clock, MailCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { EntreeId } from '../../types/care4all';
import { Care4AllBrand } from '../brand/Care4AllBrand';
import { CompositionPictos, Illustration } from '../ui/Illustration';
import { Field, FieldError, ServiceNotice, SubmitButton } from '../forms/Field';
import { marquerOnboardingVu, suiteSure } from '../../lib/auth';
import { authApi, messageErreurAuth } from '../../api/auth';
import { ApiError } from '../../api/http';
import { CONFIRMATION_TEST_DISPONIBLE, ConfirmationCompteTest } from '../forms/ConfirmationCompteTest';
import { EtatVide } from '../ui/Etats';
import { Modale } from '../ui/Superpositions';
import { entreePath } from '../../routing';
import { motionTokens, theme } from '../../theme/theme';

const p = theme.palette;
const { ease } = motionTokens;

/**
 * Les 4 écrans d'onboarding (facultatifs : « Passer » à tout moment).
 * Couleur du panneau = famille sémantique (theme/rubriques.ts) : violet Care4All, jaune Comprendre,
 * turquoise Agir/se soigner, lavande pour Sira (illustration officielle uniquement).
 */
const SLIDES: {
  titre: string;
  texte: string;
  panneau: string;
  encre: 'clair' | 'sombre';
  visuel: React.ReactNode;
  alt: string;
}[] = [
  {
    titre: 'Bienvenue sur Care4All',
    texte: 'Votre santé, notre engagement commun.',
    panneau: '#673AB7',
    encre: 'clair',
    alt: 'Une maison de santé aux couleurs de Care4All',
    visuel: (
      <Illustration
        cle="onboarding-bienvenue"
        alt="Une maison de santé à l’emblème de Care4All, un cœur formé par deux mains qui se serrent"
        remplacement={<CompositionPictos principale={HeartHandshake} satellites={[Users, MapPin]} accent="#673AB7" pastilles={['#F5C84B', '#FCE5EF']} />}
      />
    ),
  },
  {
    titre: 'Comprendre sa santé, sans tabou',
    texte: 'Des conseils simples pour mieux connaître son corps et prévenir les risques.',
    panneau: '#F5C84B',
    encre: 'sombre',
    alt: 'Découvrir des contenus éducatifs',
    visuel: (
      <Illustration
        cle="onboarding-apprendre"
        alt="Une jeune femme souriante découvre des conseils santé sur son téléphone"
        remplacement={<CompositionPictos principale={BookOpen} satellites={[Sprout, Lightbulb]} accent="#673AB7" pastilles={['#DDF5F2', '#FCE5EF']} />}
      />
    ),
  },
  {
    titre: 'Des initiatives près de vous',
    texte: 'Découvrez des campagnes, des professionnels et des actions de santé solidaires.',
    panneau: '#16B5B5',
    encre: 'sombre',
    alt: 'Des professionnels de santé près de vous',
    visuel: (
      <Illustration
        cle="onboarding-agir"
        alt="Une experte de santé et une infirmière devant un centre de santé"
        remplacement={<CompositionPictos principale={Megaphone} satellites={[Calendar, Stethoscope]} accent="#673AB7" pastilles={['#F5C84B', '#FFF0DA']} />}
      />
    ),
  },
  {
    titre: 'Découvrez Sira',
    texte: 'Votre alliée pour vous informer, vous orienter et trouver les bonnes ressources.',
    panneau: '#F2ECFA',
    encre: 'sombre',
    alt: 'Sira, l’agent IA de Care4All',
    visuel: (
      <img
        src="/assets/sira-full-turquoise-600.webp"
        alt="Illustration officielle de Sira, l’agent IA de Care4All"
        width={600}
        height={800}
        decoding="async"
        className="mx-auto h-full max-h-[19rem] lg:max-h-[30rem] w-auto object-contain mix-blend-multiply"
      />
    ),
  },
];

const CLE_ETAPE = 'c4a.onboarding.etape';
const lireEtape = () => {
  try {
    const n = Number(sessionStorage.getItem(CLE_ETAPE));
    return Number.isInteger(n) && n >= 0 && n < SLIDES.length ? n : 0;
  } catch {
    return 0;
  }
};

/** Enveloppe commune des écrans d'entrée. */
const EntreeLayout: React.FC<{ children: React.ReactNode; fond?: string }> = ({ children, fond = p.bg }) => (
  <div className="min-h-screen flex flex-col transition-colors duration-500" style={{ backgroundColor: fond }}>
    <header className="max-w-lg w-full mx-auto px-4 pt-5 flex items-center justify-between">
      <Link to="/" aria-label="Care4All — retour au site" className="inline-flex items-center rounded-lg">
        <Care4AllBrand size="sm" />
      </Link>
      <Link to="/app/aide" className="inline-flex items-center gap-1.5 px-3 text-sm font-semibold rounded-xl" style={{ color: p.ink }}>
        <LifeBuoy className="w-4 h-4" style={{ color: p.rose }} aria-hidden="true" />
        Aide urgente
      </Link>
    </header>
    <main className="flex-1 max-w-lg w-full mx-auto px-4 py-6 flex flex-col">{children}</main>
  </div>
);

export const PwaEntree: React.FC<{ ecran: EntreeId }> = ({ ecran }) => {
  const [params] = useSearchParams();
  const suite = suiteSure(params.get('suite'), '/app', '/app');
  if (ecran === 'onboarding') return <Onboarding suite={suite} />;
  if (ecran === 'oubli') return <MotDePasseOublie />;
  if (ecran === 'verification') return <VerificationEmail />;
  return <AuthForm key={ecran} mode={ecran} suite={suite} />;
};

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

const Onboarding: React.FC<{ suite: string }> = ({ suite }) => {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [[index, direction], setState] = useState<[number, number]>(() => [lireEtape(), 0]);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;
  const clair = slide.encre === 'clair';

  const go = (next: number) => {
    if (next < 0 || next >= SLIDES.length) return;
    setState([next, next > index ? 1 : -1]);
    try {
      sessionStorage.setItem(CLE_ETAPE, String(next)); // reprise à la même étape pendant la session
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  };
  const terminer = () => {
    marquerOnboardingVu();
    try {
      sessionStorage.removeItem(CLE_ETAPE);
    } catch {
      /* sans conséquence */
    }
    navigate(entreePath('connexion', suite));
  };

  // Flèches du clavier : écran précédent / suivant
  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  });

  const glisser = {
    drag: 'x' as const,
    dragConstraints: { left: 0, right: 0 },
    dragElastic: 0.2,
    onDragEnd: (_: unknown, info: { offset: { x: number } }) => {
      if (info.offset.x < -60) go(index + 1);
      if (info.offset.x > 60) go(index - 1);
    },
  };
  const variantes = {
    enter: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d >= 0 ? 70 : -70 }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d >= 0 ? -70 : 70 }),
  };

  return (
    <div className="min-h-[100svh] flex flex-col lg:flex-row bg-[#FAF6EE]">
      {/* Panneau illustré (haut sur mobile, gauche sur ordinateur) */}
      <motion.section
        aria-label="Illustration"
        animate={{ backgroundColor: slide.panneau }}
        transition={{ duration: 0.5, ease }}
        className="relative flex flex-col lg:w-1/2 lg:min-h-[100svh] pt-[max(1rem,env(safe-area-inset-top))] pb-12 lg:pb-10 px-4 sm:px-8 lg:[border-top-right-radius:5rem_50%] lg:[border-bottom-right-radius:5rem_50%]"
      >
        <div className="flex items-center justify-between gap-3">
          {/* Marque sur pastille blanche : couleurs du logo lisibles sur tous les panneaux (le « 4 » turquoise disparaissait sur fond turquoise) */}
          <Link to="/" aria-label="Care4All — retour au site" className="inline-flex items-center rounded-2xl bg-white px-2.5 py-1.5">
            <Care4AllBrand size="sm" />
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/app/aide" className={`inline-flex items-center gap-1.5 px-3 rounded-2xl text-sm font-bold ${clair ? 'text-white' : 'text-[#25232B]'}`}>
              <LifeBuoy className="w-4 h-4" aria-hidden="true" /> Aide
            </Link>
            <button type="button" onClick={terminer} className="px-4 rounded-2xl bg-white text-[#25232B] text-sm font-bold">
              Passer
            </button>
          </div>
        </div>

        <div className="relative flex-1 flex items-center justify-center mt-4 lg:mt-0 min-h-[15rem] sm:min-h-[19rem]">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={index}
              custom={direction}
              variants={variantes}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.4, ease }}
              {...glisser}
              className="w-full max-w-[17rem] sm:max-w-[20rem] lg:max-w-[26rem] touch-pan-y"
              aria-label={slide.alt}
            >
              {slide.visuel}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.section>

      {/* Panneau de texte : bord supérieur courbe sur mobile */}
      <section
        aria-roledescription="diapositive"
        aria-label={`Écran ${index + 1} sur ${SLIDES.length}`}
        className="relative -mt-10 lg:mt-0 flex-1 flex flex-col bg-[#FAF6EE] px-6 sm:px-10 pt-10 pb-[max(1.5rem,env(safe-area-inset-bottom))] [border-top-left-radius:50%_2.5rem] [border-top-right-radius:50%_2.5rem] lg:rounded-none lg:justify-center"
      >
        <div className="w-full max-w-md mx-auto flex-1 lg:flex-none flex flex-col items-center text-center lg:items-start lg:text-left">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={index}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease }}
              className="flex flex-col items-center lg:items-start"
            >
              <span className="inline-flex items-center rounded-full bg-[#F2ECFA] text-[#673AB7] px-3.5 py-1.5 text-sm font-bold">
                Étape {String(index + 1).padStart(2, '0')}
              </span>
              <h1 className="mt-4 font-display font-extrabold tracking-[-0.03em] leading-[1.05] text-[2rem] sm:text-[2.4rem] lg:text-[3rem] [text-wrap:balance]">
                {slide.titre}
              </h1>
              <p className="mt-3 text-[1.0625rem] sm:text-lg leading-relaxed text-[#625C6B] max-w-sm">{slide.texte}</p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-auto lg:mt-10 pt-8 w-full flex flex-col items-center lg:items-start gap-6">
            {/* Progression */}
            <div role="progressbar" aria-label="Progression de la présentation" aria-valuemin={1} aria-valuemax={SLIDES.length} aria-valuenow={index + 1} className="flex items-center gap-2">
              {SLIDES.map((sl, i) => (
                <button
                  key={sl.titre}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Aller à l’écran ${i + 1}`}
                  aria-current={i === index ? 'step' : undefined}
                  className="relative inline-flex items-center justify-center min-w-[28px] min-h-[28px]"
                >
                  <motion.span
                    animate={{ width: i === index ? 28 : 8, backgroundColor: i <= index ? '#673AB7' : '#E6DFD3' }}
                    transition={{ duration: 0.35, ease }}
                    className="block h-2 rounded-full"
                  />
                </button>
              ))}
            </div>

            <div className="w-full flex items-center justify-center lg:justify-start gap-3">
              <AnimatePresence initial={false}>
                {index > 0 && (
                  <motion.button
                    key="precedent"
                    type="button"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => go(index - 1)}
                    aria-label="Écran précédent"
                    className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-[#E6DFD3] bg-white shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </motion.button>
                )}
              </AnimatePresence>
              <motion.button
                type="button"
                layout
                onClick={() => (last ? terminer() : go(index + 1))}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                aria-label={last ? 'Se connecter ou créer un compte' : 'Suivant'}
                className={`group inline-flex items-center justify-center gap-2 h-14 rounded-full bg-[#673AB7] text-white font-semibold shadow-[0_10px_24px_-12px_rgba(103,58,183,0.8)] ${last ? 'px-7 flex-1 sm:flex-none' : 'w-14'}`}
              >
                {last && <span>Se connecter ou créer un compte</span>}
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </motion.button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Connexion / inscription                                             */
/* ------------------------------------------------------------------ */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Robustesse minimale du mot de passe (vérifiée aussi côté serveur). */
const mdpRobuste = (m: string) => m.length >= 8 && /[A-Za-z]/.test(m) && /[0-9]/.test(m);

const CaseConsentement: React.FC<{ coche: boolean; onChange: (v: boolean) => void; onBlur: () => void; erreur: string | null; children: React.ReactNode }> = ({ coche, onChange, onBlur, erreur, children }) => (
  <div>
    <label className="flex items-start gap-3 text-[0.9375rem] leading-relaxed cursor-pointer">
      <input type="checkbox" className="mt-1 w-5 h-5 shrink-0 accent-[#673AB7]" checked={coche} onChange={(e) => onChange(e.target.checked)} onBlur={onBlur} aria-invalid={Boolean(erreur)} />
      <span>{children}</span>
    </label>
    <FieldError message={erreur} />
  </div>
);

const AuthForm: React.FC<{ mode: 'connexion' | 'inscription'; suite: string }> = ({ mode, suite }) => {
  const inscription = mode === 'inscription';
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sessionExpiree = !inscription && params.get('raison') === 'session-expiree';
  const [v, setV] = useState({ prenom: '', nom: '', email: '', motDePasse: '', confirmation: '', conditions: false, confidentialite: false });
  const [touche, setTouche] = useState<Record<string, boolean>>({});
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<{ titre: string; detail: string } | null>(null);
  const [nonConfirmee, setNonConfirmee] = useState(false);
  const [renvoi, setRenvoi] = useState<null | 'envoi' | string>(null);
  const [verificationEnvoyee, setVerificationEnvoyee] = useState<false | 'verification' | 'cree' | { test: number }>(false);
  const [docLegal, setDocLegal] = useState<null | 'conditions' | 'confidentialite'>(null);

  const erreurs = {
    prenom: inscription && v.prenom.trim().length < 2 ? 'Indiquez votre prénom.' : null,
    nom: inscription && v.nom.trim().length < 2 ? 'Indiquez votre nom.' : null,
    email: !EMAIL.test(v.email.trim()) ? 'Saisissez une adresse e-mail valide.' : null,
    motDePasse: inscription
      ? !mdpRobuste(v.motDePasse)
        ? 'Au moins 8 caractères, dont une lettre et un chiffre.'
        : null
      : !v.motDePasse
      ? 'Saisissez votre mot de passe.'
      : null,
    confirmation: inscription && (v.confirmation !== v.motDePasse || !v.confirmation) ? 'Les deux mots de passe ne correspondent pas.' : null,
    conditions: inscription && !v.conditions ? 'Vous devez accepter les conditions d’utilisation.' : null,
    confidentialite: inscription && !v.confidentialite ? 'Vous devez accepter la politique de confidentialité.' : null,
  };
  type Cle = keyof typeof erreurs;
  const voir = (k: Cle) => (touche[k] ? erreurs[k] : null);
  const ok = (k: Cle) => Boolean(touche[k] && !erreurs[k]);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const blur = (k: string) => () => setTouche((t) => ({ ...t, [k]: true }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouche(Object.fromEntries(Object.keys(erreurs).map((k) => [k, true])));
    setEchec(null);
    setNonConfirmee(false);
    setRenvoi(null);
    if (Object.values(erreurs).some(Boolean)) return;
    setEnvoi(true);
    try {
      if (inscription) {
        const resultat = await authApi.inscription({
          prenom: v.prenom.trim(),
          nom: v.nom.trim(),
          email: v.email.trim(),
          motDePasse: v.motDePasse,
          consentements: { conditions: v.conditions, confidentialite: v.confidentialite },
        });
        // Compte créé par le serveur. On affiche ce qu'il a réellement fait : e-mail de confirmation envoyé ou non.
        setVerificationEnvoyee(
          CONFIRMATION_TEST_DISPONIBLE && resultat.confirmationTest
            ? { test: resultat.confirmationTest.delaiSecondes }
            : resultat.emailVerificationEnvoye
            ? 'verification'
            : 'cree',
        );
      } else {
        await authApi.connexion(v.email.trim(), v.motDePasse);
        // Session ouverte par le serveur (cookie) : rechargement vers la page demandée, la session est relue au démarrage
        window.location.assign(suite);
      }
    } catch (err) {
      setEchec(messageErreurAuth(err, mode));
      setNonConfirmee(err instanceof ApiError && err.status === 403 && (err.details as { code?: string } | undefined)?.code === 'EMAIL_NON_VERIFIE');
    } finally {
      setEnvoi(false);
    }
  };

  const renvoyerLien = async () => {
    setRenvoi('envoi');
    try {
      const r = await authApi.renvoyerVerification(v.email.trim());
      setRenvoi(
        r?.emailEnvoye
          ? 'Un nouveau lien de confirmation vient d’être envoyé à cette adresse (pensez à vérifier les courriers indésirables).'
          : 'L’envoi d’e-mails n’est pas encore activé sur Care4All : aucun lien n’a pu être envoyé. Contactez l’équipe Care4All.',
      );
    } catch (err) {
      const m = messageErreurAuth(err, 'verification');
      setRenvoi(`${m.titre} ${m.detail}`);
    }
  };

  if (CONFIRMATION_TEST_DISPONIBLE && typeof verificationEnvoyee === 'object') {
    return (
      <EntreeLayout>
        <h1 className="sr-only">Compte créé</h1>
        <div className="mt-6 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-7">
          <ConfirmationCompteTest
            email={v.email}
            motDePasse={v.motDePasse}
            delaiSecondes={verificationEnvoyee.test}
            suite={
              <button type="button" onClick={() => navigate(entreePath('connexion', suite))} className={`inline-flex items-center gap-2 px-5 py-2.5 ${theme.styles.buttonPrimary}`}>
                Se connecter
              </button>
            }
          />
        </div>
      </EntreeLayout>
    );
  }

  if (verificationEnvoyee) {
    return (
      <EntreeLayout>
        <h1 className="sr-only">{verificationEnvoyee === 'verification' ? 'Vérifiez votre adresse e-mail' : 'Compte créé'}</h1>
        <EtatVide
          titre={verificationEnvoyee === 'verification' ? 'Vérifiez votre adresse e-mail' : 'Votre compte est créé'}
          message={
            verificationEnvoyee === 'verification'
              ? `Un lien de confirmation a été envoyé à ${v.email}. Ouvrez-le pour activer votre compte, puis connectez-vous.`
              : `Votre compte ${v.email.trim()} est enregistré. Vous pouvez maintenant vous connecter.`
          }
          icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
          action={{ libelle: verificationEnvoyee === 'verification' ? 'Aller à la connexion' : 'Se connecter', onClick: () => navigate(entreePath('connexion', suite)) }}
        />
      </EntreeLayout>
    );
  }

  const champ = (el: React.ReactElement) => (
    <motion.div key={el.key} variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease } } }}>
      {el}
    </motion.div>
  );

  return (
    <EntreeLayout>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
        <span className="inline-flex items-center rounded-full bg-[#F2ECFA] text-[#673AB7] px-3.5 py-1.5 text-sm font-bold">
          {inscription ? 'Créer un compte' : 'Connexion'}
        </span>
        <h1 className="mt-3 font-display font-extrabold text-[2rem] sm:text-[2.25rem] tracking-[-0.03em] leading-[1.08]">
          {inscription ? 'Rejoignez Care4All' : 'Heureux de vous revoir'}
        </h1>
        <p className="mt-2 text-base text-[#625C6B]">
          {suite === '/app/sira'
            ? 'Connectez-vous pour accéder à Sira, l’agent IA de Care4All.'
            : inscription
            ? 'Un compte gratuit, sans aucune donnée de santé demandée.'
            : 'Connectez-vous pour retrouver votre espace.'}
        </p>
      </motion.div>

      {sessionExpiree && (
        <div role="status" className="mt-5 flex items-start gap-3 p-4 rounded-2xl border border-[#F39924] bg-[#FFF0DA] text-[0.9375rem]">
          <Clock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span><strong>Votre session a expiré.</strong> Reconnectez-vous : vous retrouverez la page que vous consultiez.</span>
        </div>
      )}

      <motion.form
        noValidate
        onSubmit={onSubmit}
        initial="hidden"
        animate="visible"
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.05, delayChildren: 0.12 } } }}
        className="mt-6 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-7 space-y-4"
      >
        {inscription && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {champ(<Field key="prenom" label="Prénom" autoComplete="given-name" value={v.prenom} onChange={set('prenom')} onBlur={blur('prenom')} error={voir('prenom')} valid={ok('prenom')} />)}
            {champ(<Field key="nom" label="Nom" autoComplete="family-name" value={v.nom} onChange={set('nom')} onBlur={blur('nom')} error={voir('nom')} valid={ok('nom')} />)}
          </div>
        )}
        {champ(<Field key="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" value={v.email} onChange={set('email')} onBlur={blur('email')} error={voir('email')} valid={ok('email')} />)}
        {champ(
          <div key="mdp">
            <Field
              label="Mot de passe"
              basculeMotDePasse
              autoComplete={inscription ? 'new-password' : 'current-password'}
              hint={inscription ? 'Au moins 8 caractères, dont une lettre et un chiffre.' : undefined}
              value={v.motDePasse}
              onChange={set('motDePasse')}
              onBlur={blur('motDePasse')}
              error={voir('motDePasse')}
              valid={inscription && ok('motDePasse')}
            />
            {!inscription && (
              <Link to={entreePath('oubli')} className="mt-2 inline-flex items-center text-sm font-bold text-[#673AB7] underline underline-offset-4 rounded-lg">
                Mot de passe oublié ?
              </Link>
            )}
          </div>
        )}
        {inscription &&
          champ(<Field key="conf" label="Confirmer le mot de passe" basculeMotDePasse autoComplete="new-password" value={v.confirmation} onChange={set('confirmation')} onBlur={blur('confirmation')} error={voir('confirmation')} valid={ok('confirmation')} />)}
        {inscription &&
          champ(
            <div key="consentements" className="space-y-3 pt-1">
              <CaseConsentement coche={v.conditions} onChange={(c) => setV((x) => ({ ...x, conditions: c }))} onBlur={blur('conditions')} erreur={voir('conditions')}>
                J’accepte les{' '}
                <button type="button" onClick={() => setDocLegal('conditions')} className="inline font-bold text-[#673AB7] underline underline-offset-2 min-h-0 min-w-0">
                  conditions d’utilisation
                </button>{' '}
                de Care4All.
              </CaseConsentement>
              <CaseConsentement coche={v.confidentialite} onChange={(c) => setV((x) => ({ ...x, confidentialite: c }))} onBlur={blur('confidentialite')} erreur={voir('confidentialite')}>
                J’ai lu et j’accepte la{' '}
                <button type="button" onClick={() => setDocLegal('confidentialite')} className="inline font-bold text-[#673AB7] underline underline-offset-2 min-h-0 min-w-0">
                  politique de confidentialité
                </button>
                .
              </CaseConsentement>
            </div>
          )}

        <ServiceNotice visible={echec !== null}>
          <strong>{echec?.titre}</strong> {echec?.detail}
          {nonConfirmee && (
            <span className="block mt-2">
              {renvoi && renvoi !== 'envoi' ? (
                <span role="status">{renvoi}</span>
              ) : (
                <button type="button" onClick={renvoyerLien} disabled={renvoi === 'envoi'} className="font-bold underline underline-offset-4 text-[#673AB7] disabled:opacity-50">
                  {renvoi === 'envoi' ? 'Envoi…' : 'Renvoyer le lien de confirmation'}
                </button>
              )}
            </span>
          )}
        </ServiceNotice>

        <SubmitButton loading={envoi} loadingLabel={inscription ? 'Création du compte…' : 'Connexion…'} className="w-full">
          {inscription ? 'Créer mon compte' : 'Se connecter'}
        </SubmitButton>
      </motion.form>

      <Modale
        ouverte={docLegal !== null}
        onFermer={() => setDocLegal(null)}
        titre={docLegal === 'conditions' ? 'Conditions d’utilisation' : 'Politique de confidentialité'}
      >
        <p className="text-[0.9375rem] leading-relaxed">
          Ce document est en cours de rédaction et sera publié avant l’ouverture des comptes. Les principes déjà retenus :
          aucune donnée de santé demandée à l’inscription, données minimisées, aucun signalement automatique, suppression du
          compte sur demande.
        </p>
      </Modale>

      <div className="mt-6 text-center text-[0.9375rem] space-y-2">
        <p>
          {inscription ? 'Déjà un compte ?' : 'Pas encore de compte ?'}{' '}
          <Link to={entreePath(inscription ? 'connexion' : 'inscription', suite)} className="font-bold underline underline-offset-4 text-[#673AB7]">
            {inscription ? 'Se connecter' : 'Créer un compte'}
          </Link>
        </p>
        <p>
          <Link to={entreePath('onboarding', suite)} className="underline underline-offset-4 text-[#625C6B]">
            Revoir la présentation
          </Link>
        </p>
      </div>
    </EntreeLayout>
  );
};

/* ------------------------------------------------------------------ */
/* Mot de passe oublié                                                 */
/* ------------------------------------------------------------------ */

const MotDePasseOublie: React.FC = () => {
  const [params, setParams] = useSearchParams();
  // Lien reçu par e-mail (ou, en développement, écrit dans le journal du serveur) : /app/mot-de-passe-oublie?jeton=…
  // Le jeton est retiré de l'adresse dès la lecture (historique, en-tête Referer).
  const [jeton] = useState(() => params.get('jeton'));
  useEffect(() => {
    if (params.has('jeton')) {
      params.delete('jeton');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);
  return jeton ? <NouveauMotDePasse jeton={jeton} /> : <DemandeReinitialisation />;
};

const DemandeReinitialisation: React.FC = () => {
  const [email, setEmail] = useState('');
  const [tentative, setTentative] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<{ titre: string; detail: string } | null>(null);
  const [envoye, setEnvoye] = useState<null | { emailEnvoye: boolean }>(null);
  const erreur = !EMAIL.test(email.trim()) ? 'Saisissez une adresse e-mail valide.' : null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTentative(true);
    setEchec(null);
    if (erreur) return;
    setEnvoi(true);
    try {
      const r = await authApi.oubli(email.trim());
      setEnvoye({ emailEnvoye: r?.emailEnvoye === true }); // réponse du serveur reçue
    } catch (err) {
      setEchec(messageErreurAuth(err, 'oubli'));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <EntreeLayout>
      {envoye ? (
        envoye.emailEnvoye ? (
          <EtatVide
            titre="Consultez votre boîte e-mail"
            message="Si un compte existe avec cette adresse, un lien de réinitialisation vient d’y être envoyé."
            icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
          />
        ) : (
          <EtatVide
            titre="Demande enregistrée"
            message="L’envoi d’e-mails n’est pas encore activé sur Care4All : aucun e-mail ne vous a été envoyé pour le moment. Contactez l’équipe Care4All pour récupérer l’accès à votre compte."
            icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
          />
        )
      ) : (
        <>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <span className="inline-flex items-center rounded-full bg-[#F2ECFA] text-[#673AB7] px-3.5 py-1.5 text-sm font-bold">Mot de passe oublié</span>
            <h1 className="mt-3 font-display font-extrabold text-[2rem] sm:text-[2.25rem] tracking-[-0.03em] leading-[1.08]">Réinitialiser votre mot de passe</h1>
            <p className="mt-2 text-base text-[#625C6B]">Indiquez l’adresse e-mail de votre compte : nous vous enverrons un lien de réinitialisation.</p>
          </motion.div>
          <form noValidate onSubmit={onSubmit} className="mt-6 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-7 space-y-4">
            <Field label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={tentative ? erreur : null} />
            <ServiceNotice visible={echec !== null}>
              <strong>{echec?.titre}</strong> {echec?.detail}
            </ServiceNotice>
            <SubmitButton loading={envoi} loadingLabel="Envoi…" className="w-full">
              Envoyer le lien
            </SubmitButton>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-[0.9375rem]">
        <Link to={entreePath('connexion')} className="font-bold underline underline-offset-4 text-[#673AB7]">
          Retour à la connexion
        </Link>
      </p>
    </EntreeLayout>
  );
};

/** Confirmation d'adresse e-mail depuis le lien reçu (/app/verifier-email?jeton=…), sur action explicite. */
const VerificationEmail: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [jeton] = useState(() => params.get('jeton'));
  useEffect(() => {
    if (params.has('jeton')) {
      params.delete('jeton');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<{ titre: string; detail: string } | null>(null);
  const [fait, setFait] = useState(false);

  const confirmer = async () => {
    if (!jeton) return;
    setEnvoi(true);
    setEchec(null);
    try {
      await authApi.verifierEmail(jeton);
      setFait(true); // 204 : adresse confirmée par le serveur
    } catch (err) {
      setEchec(messageErreurAuth(err, 'verification'));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <EntreeLayout>
      {fait ? (
        <>
          <h1 className="sr-only">Adresse e-mail confirmée</h1>
          <EtatVide
            titre="Adresse e-mail confirmée"
            message="Votre compte est activé. Vous pouvez maintenant vous connecter."
            icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
            action={{ libelle: 'Se connecter', onClick: () => navigate(entreePath('connexion')) }}
          />
        </>
      ) : !jeton ? (
        <>
          <h1 className="sr-only">Lien de confirmation incomplet</h1>
          <EtatVide
            titre="Lien de confirmation incomplet"
            message="Ouvrez le lien complet reçu par e-mail. Vous pouvez aussi demander un nouveau lien depuis l’écran de connexion."
            icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
            action={{ libelle: 'Aller à la connexion', onClick: () => navigate(entreePath('connexion')) }}
          />
        </>
      ) : (
        <>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <span className="inline-flex items-center rounded-full bg-[#F2ECFA] text-[#673AB7] px-3.5 py-1.5 text-sm font-bold">Confirmation</span>
            <h1 className="mt-3 font-display font-extrabold text-[2rem] sm:text-[2.25rem] tracking-[-0.03em] leading-[1.08]">Confirmer votre adresse e-mail</h1>
            <p className="mt-2 text-base text-[#625C6B]">Un clic suffit pour activer votre compte Care4All.</p>
          </motion.div>
          <div className="mt-6 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-7 space-y-4">
            <ServiceNotice visible={echec !== null}>
              <strong>{echec?.titre}</strong> {echec?.detail}
            </ServiceNotice>
            <button
              type="button"
              onClick={confirmer}
              disabled={envoi}
              aria-busy={envoi}
              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 ${theme.styles.buttonPrimary} disabled:opacity-60`}
            >
              {envoi ? 'Confirmation…' : 'Confirmer mon adresse'}
            </button>
          </div>
        </>
      )}
      <p className="mt-6 text-center text-[0.9375rem]">
        <Link to={entreePath('connexion')} className="font-bold underline underline-offset-4 text-[#673AB7]">
          Retour à la connexion
        </Link>
      </p>
    </EntreeLayout>
  );
};

/** Choix du nouveau mot de passe depuis le lien de réinitialisation (jeton à usage unique, vérifié par le serveur). */
const NouveauMotDePasse: React.FC<{ jeton: string }> = ({ jeton }) => {
  const navigate = useNavigate();
  const [v, setV] = useState({ motDePasse: '', confirmation: '' });
  const [tentative, setTentative] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [echec, setEchec] = useState<{ titre: string; detail: string } | null>(null);
  const [fait, setFait] = useState(false);
  const erreurs = {
    motDePasse: !mdpRobuste(v.motDePasse) ? 'Au moins 8 caractères, dont une lettre et un chiffre.' : null,
    confirmation: !v.confirmation || v.confirmation !== v.motDePasse ? 'Les deux mots de passe ne correspondent pas.' : null,
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTentative(true);
    setEchec(null);
    if (erreurs.motDePasse || erreurs.confirmation) return;
    setEnvoi(true);
    try {
      await authApi.reinitialisation(jeton, v.motDePasse);
      setFait(true); // 204 : mot de passe changé, toutes les sessions fermées par le serveur
    } catch (err) {
      setEchec(messageErreurAuth(err, 'reinitialisation'));
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <EntreeLayout>
      {fait ? (
        <>
          <h1 className="sr-only">Mot de passe modifié</h1>
          <EtatVide
            titre="Mot de passe modifié"
            message="Votre nouveau mot de passe est enregistré. Par sécurité, toutes vos sessions ont été fermées : connectez-vous à nouveau."
            icone={<MailCheck className="w-9 h-9 text-[#673AB7]" aria-hidden="true" />}
            action={{ libelle: 'Se connecter', onClick: () => navigate(entreePath('connexion')) }}
          />
        </>
      ) : (
        <>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
            <span className="inline-flex items-center rounded-full bg-[#F2ECFA] text-[#673AB7] px-3.5 py-1.5 text-sm font-bold">Nouveau mot de passe</span>
            <h1 className="mt-3 font-display font-extrabold text-[2rem] sm:text-[2.25rem] tracking-[-0.03em] leading-[1.08]">Choisir un nouveau mot de passe</h1>
          </motion.div>
          <form noValidate onSubmit={onSubmit} className="mt-6 rounded-[2rem] bg-white border border-[#E6DFD3] p-5 sm:p-7 space-y-4">
            <Field
              label="Nouveau mot de passe"
              basculeMotDePasse
              autoComplete="new-password"
              hint="Au moins 8 caractères, dont une lettre et un chiffre."
              value={v.motDePasse}
              onChange={(e) => setV((x) => ({ ...x, motDePasse: e.target.value }))}
              error={tentative ? erreurs.motDePasse : null}
            />
            <Field
              label="Confirmer le mot de passe"
              basculeMotDePasse
              autoComplete="new-password"
              value={v.confirmation}
              onChange={(e) => setV((x) => ({ ...x, confirmation: e.target.value }))}
              error={tentative ? erreurs.confirmation : null}
            />
            <ServiceNotice visible={echec !== null}>
              <strong>{echec?.titre}</strong> {echec?.detail}
            </ServiceNotice>
            <SubmitButton loading={envoi} loadingLabel="Enregistrement…" className="w-full">
              Enregistrer le nouveau mot de passe
            </SubmitButton>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-[0.9375rem]">
        <Link to={entreePath('oubli')} className="font-bold underline underline-offset-4 text-[#673AB7]">
          Demander un nouveau lien
        </Link>
      </p>
    </EntreeLayout>
  );
};
