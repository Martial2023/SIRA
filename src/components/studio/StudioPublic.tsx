import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  HeartHandshake,
  LayoutDashboard,
  MailCheck,
  Lock,
  Send,
  Stethoscope,
  Trash2,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { StudioEntityType } from '../../types/care4all';
import { StudioHeader } from './StudioHeader';
import { Field, FieldError, ServiceNotice, SubmitButton } from '../forms/Field';
import { Stagger, StaggerItem, pressable } from '../motion/primitives';
import { MODE_APERCU, ServiceNonConnecteError, suiteSure } from '../../lib/auth';
import { CONFIRMATION_TEST_DISPONIBLE, ConfirmationCompteTest } from '../forms/ConfirmationCompteTest';
import { deposerCandidature, JUSTIFICATIFS, messageErreurCandidature, type ResultatCandidature } from '../../api/candidature';
import { authApi, messageErreurAuth } from '../../api/auth';
import { useActionsSession, useSession } from '../../lib/session';
import { etapesSuiviApercu } from '../../apercu/profils';
import type { StatutVerification } from '../../api/studio/contrats';
import { studioPath } from '../../routing';
import { motionTokens, theme } from '../../theme/theme';

const p = theme.palette;
const { ease } = motionTokens;

/** Parcours complet (cahier des charges §5) — les 3 dernières étapes dépendent du serveur. */
export const PARCOURS_STUDIO = [
  { titre: 'Profil', icon: UserRound },
  { titre: 'Compte', icon: UserPlus },
  { titre: 'Dossier', icon: FileText },
  { titre: 'Justificatifs', icon: FileUp },
  { titre: 'Soumission', icon: Send },
  { titre: 'Vérification humaine', icon: ClipboardCheck },
  { titre: 'Approbation', icon: BadgeCheck },
  { titre: 'Tableau de bord', icon: LayoutDashboard },
];

const PROFILS: { id: StudioEntityType; titre: string; desc: string; icon: typeof HeartHandshake; fond: string }[] = [
  { id: 'ong', titre: 'ONG & Associations', desc: 'Campagnes, publications, Lives, participants autorisés et opportunités.', icon: HeartHandshake, fond: p.tintViolet },
  { id: 'expert', titre: 'Experts de santé', desc: 'Profil vérifié, contributions éducatives, Lives et invitations.', icon: Stethoscope, fond: p.tintYellow },
  { id: 'structure', titre: 'Structures sanitaires', desc: 'Établissement, services, équipe, campagnes et collectes de sang.', icon: Building2, fond: p.tintOrange },
];

/* ------------------------------------------------------------------ */
/* Parcours d'inscription /studio/inscription                           */
/* ------------------------------------------------------------------ */

const FORMAT_FICHIERS: readonly string[] = JUSTIFICATIFS.types;
const TAILLE_MAX = JUSTIFICATIFS.tailleMax;
/** Même règle que l'API (au moins 8 caractères, dont une lettre et un chiffre). */
const mdpRobuste = (m: string) => m.length >= 8 && /[A-Za-zÀ-ÿ]/.test(m) && /\d/.test(m);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const StudioInscription: React.FC<{ profilInitial?: StudioEntityType }> = ({ profilInitial }) => {
  const [etape, setEtape] = useState(profilInitial ? 1 : 0);
  const [direction, setDirection] = useState(1);
  const [profil, setProfil] = useState<StudioEntityType | null>(profilInitial ?? null);
  const [compte, setCompte] = useState({ nom: '', email: '', motDePasse: '', confirmation: '' });
  const [dossier, setDossier] = useState({ organisation: '', fonction: '', ville: '', numero: '' });
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [erreurFichier, setErreurFichier] = useState<string | null>(null);
  const [consentements, setConsentements] = useState({ conditions: false, confidentialite: false, exactitude: false, examen: false });
  const [echec, setEchec] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatCandidature | null>(null);
  const [tentative, setTentative] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [indisponible, setIndisponible] = useState(false);

  const libelles = {
    organisation: profil === 'expert' ? 'Profession' : profil === 'structure' ? 'Nom de la structure' : 'Nom de l’organisation',
    fonction: profil === 'expert' ? 'Spécialité' : 'Votre fonction',
    numero: profil === 'expert' ? 'Numéro d’ordre professionnel (si applicable)' : profil === 'structure' ? 'Numéro d’autorisation' : 'Numéro de récépissé',
  };

  const erreursEtape: Record<number, Record<string, string | null>> = {
    0: { profil: !profil ? 'Choisissez un profil pour continuer.' : null },
    1: {
      nom: compte.nom.trim().length < 2 ? 'Indiquez votre nom complet.' : null,
      email: !EMAIL.test(compte.email.trim()) ? 'Saisissez une adresse e-mail professionnelle valide.' : null,
      motDePasse: !mdpRobuste(compte.motDePasse) ? 'Au moins 8 caractères, dont une lettre et un chiffre.' : null,
      confirmation: compte.confirmation !== compte.motDePasse || !compte.confirmation ? 'Les deux mots de passe ne correspondent pas.' : null,
    },
    2: {
      organisation: dossier.organisation.trim().length < 2 ? 'Ce champ est obligatoire.' : null,
      fonction: dossier.fonction.trim().length < 2 ? 'Ce champ est obligatoire.' : null,
      ville: dossier.ville.trim().length < 2 ? 'Indiquez votre ville.' : null,
    },
    3: { fichiers: fichiers.length === 0 ? 'Ajoutez au moins un justificatif.' : null },
    4: {
      comptes: !consentements.conditions || !consentements.confidentialite ? 'Acceptez les conditions d’utilisation et la politique de confidentialité.' : null,
      consentements: !consentements.exactitude || !consentements.examen ? 'Les deux engagements sont nécessaires pour soumettre.' : null,
    },
  };
  const erreurs = erreursEtape[etape] ?? {};
  const err = (k: string) => (tentative ? erreurs[k] ?? null : null);

  const aller = (n: number) => {
    setDirection(n > etape ? 1 : -1);
    setEtape(n);
    setTentative(false);
    setIndisponible(false);
    setEchec(null);
  };
  const suivant = () => {
    setTentative(true);
    if (Object.values(erreurs).some(Boolean)) return;
    aller(etape + 1);
  };

  const ajouterFichiers = (liste: FileList | null) => {
    if (!liste) return;
    const refuses: string[] = [];
    const ok = Array.from(liste).filter((f) => {
      const valide = FORMAT_FICHIERS.includes(f.type) && f.size <= TAILLE_MAX;
      if (!valide) refuses.push(f.name);
      return valide;
    });
    setFichiers((f) => {
      const tous = [...f, ...ok.filter((n) => !f.some((x) => x.name === n.name))];
      const messages = [
        refuses.length ? `Fichier refusé (PDF, JPG ou PNG de 10 Mo maximum) : ${refuses.join(', ')}` : null,
        tous.length > JUSTIFICATIFS.max ? `${JUSTIFICATIFS.max} justificatifs au maximum : les fichiers en trop n’ont pas été ajoutés.` : null,
      ].filter(Boolean);
      setErreurFichier(messages.length ? messages.join(' ') : null);
      return tous.slice(0, JUSTIFICATIFS.max);
    });
  };

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    setTentative(true);
    if (Object.values(erreurs).some(Boolean)) return;
    if (!profil) return;
    setEnvoi(true);
    setIndisponible(false);
    setEchec(null);
    try {
      const r = await deposerCandidature(
        { profil, nom: compte.nom, email: compte.email, motDePasse: compte.motDePasse, ...dossier, consentements },
        fichiers,
      );
      setResultat(r); // enregistrée par le serveur
    } catch (er) {
      if (er instanceof ServiceNonConnecteError) setIndisponible(true);
      else setEchec(messageErreurCandidature(er));
    } finally {
      setEnvoi(false);
    }
  };

  const progression = (etape + 1) / PARCOURS_STUDIO.length;

  if (resultat) {
    return (
      <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen">
        <StudioHeader />
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
          <div className={`${theme.styles.card} p-6 sm:p-8 space-y-4`} role="status">
            <MailCheck className="w-10 h-10" style={{ color: p.primary }} aria-hidden="true" />
            <h1 className={`text-3xl ${theme.styles.sectionTitle}`}>Candidature envoyée</h1>
            <p className="leading-relaxed">
              Votre dossier « {dossier.organisation.trim()} » et ses {fichiers.length} justificatif(s) ont été enregistrés par Care4All.
              {resultat.approbationTest
                ? <>Phase de test : votre organisation sera approuvée automatiquement environ {dureeLisible(resultat.approbationTest.delaiSecondes)} après l’envoi. Connectez-vous : votre tableau de bord s’ouvrira à la fin du décompte.</>
                : 'Une personne de l’équipe va les examiner ; l’accès au tableau de bord n’est ouvert qu’après approbation.'}
            </p>
            {CONFIRMATION_TEST_DISPONIBLE && resultat.confirmationTest ? (
              <ConfirmationCompteTest
                email={compte.email}
                motDePasse={compte.motDePasse}
                delaiSecondes={resultat.confirmationTest.delaiSecondes}
                suite={<p className="text-sm">L’organisation reste en attente de vérification par l’équipe Care4All : connectez-vous pour suivre votre candidature.</p>}
              />
            ) : (
            <p className="leading-relaxed">
              {resultat.emailVerificationEnvoye
                ? `Un lien de confirmation a été envoyé à ${compte.email.trim()} : ouvrez-le pour activer votre compte, puis connectez-vous à Studio pour suivre votre dossier.`
                : 'Connectez-vous à Studio avec votre adresse et votre mot de passe pour suivre la vérification de votre dossier.'}
            </p>
            )}
            <Link to={studioPath('connexion')} className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}>
              Se connecter à Studio <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen">
      <StudioHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink, borderColor: p.border }}>
          Candidature Care4All Studio
        </span>
        <h1 className={`mt-3 text-3xl sm:text-4xl ${theme.styles.sectionTitle}`}>Rejoindre Studio</h1>

        {/* Barre de progression animée + étapes */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>
              Étape {etape + 1} sur {PARCOURS_STUDIO.length} — {PARCOURS_STUDIO[etape].titre}
            </span>
            <span style={{ color: p.muted }}>{Math.round(progression * 100)} %</span>
          </div>
          <div
            className="mt-2 h-2.5 rounded-full overflow-hidden"
            style={{ backgroundColor: p.surfaceAlt }}
            role="progressbar"
            aria-label="Progression de la candidature"
            aria-valuemin={1}
            aria-valuemax={PARCOURS_STUDIO.length}
            aria-valuenow={etape + 1}
          >
            <motion.div
              className="h-full rounded-full origin-left"
              style={{ backgroundColor: p.primary }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: progression }}
              transition={{ duration: 0.6, ease }}
            />
          </div>
          <ol className="mt-4 grid grid-cols-4 sm:grid-cols-8 gap-2">
            {PARCOURS_STUDIO.map((s, i) => {
              const fait = i < etape;
              const actif = i === etape;
              const serveur = i >= 5;
              return (
                <li key={s.titre} className="flex flex-col items-center gap-1 text-center">
                  <motion.span
                    animate={{ scale: actif ? 1.12 : 1, backgroundColor: actif ? p.primary : fait ? p.secondary : serveur ? p.surfaceAlt : '#FFFFFF' }}
                    transition={{ duration: 0.3, ease }}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full border"
                    style={{ borderColor: actif ? p.primary : p.border }}
                  >
                    {fait ? (
                      <CheckCircle2 className="w-4 h-4" style={{ color: p.ink }} aria-hidden="true" />
                    ) : serveur ? (
                      <Lock className="w-3.5 h-3.5" style={{ color: p.muted }} aria-hidden="true" />
                    ) : (
                      <s.icon className="w-4 h-4" style={{ color: actif ? '#FFFFFF' : p.muted }} aria-hidden="true" />
                    )}
                  </motion.span>
                  <span className="text-xs leading-tight font-semibold" style={{ color: actif ? p.primary : p.muted }}>
                    {s.titre}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <form noValidate onSubmit={etape === 4 ? soumettre : (e) => (e.preventDefault(), suivant())} className={`mt-6 ${theme.styles.card} p-5 sm:p-7 overflow-hidden`}>
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={etape}
              custom={direction}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d > 0 ? 48 : -48 }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: d > 0 ? -48 : 48 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.35, ease }}
              className="space-y-4"
            >
              {etape === 0 && (
                <>
                  <h2 className="font-display font-bold text-xl">Quel est votre profil ?</h2>
                  <div className="grid sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Profil professionnel">
                    {PROFILS.map((pr) => {
                      const choisi = profil === pr.id;
                      return (
                        <motion.button
                          key={pr.id}
                          type="button"
                          role="radio"
                          aria-checked={choisi}
                          onClick={() => setProfil(pr.id)}
                          whileTap={{ scale: 0.97 }}
                          animate={{ y: choisi ? -3 : 0 }}
                          className="p-4 rounded-2xl border-2 text-left flex flex-col gap-2"
                          style={{ borderColor: choisi ? p.primary : p.border, backgroundColor: choisi ? p.tintViolet : '#FFFFFF' }}
                        >
                          <pr.icon className="w-6 h-6" style={{ color: p.primary }} aria-hidden="true" />
                          <span className="font-display font-bold">{pr.titre}</span>
                          <span className="text-sm" style={{ color: p.muted }}>{pr.desc}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                  <FieldError message={err('profil')} />
                </>
              )}

              {etape === 1 && (
                <>
                  <h2 className="font-display font-bold text-xl">Créer votre compte professionnel</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Nom complet" autoComplete="name" value={compte.nom} onChange={(e) => setCompte((c) => ({ ...c, nom: e.target.value }))} error={err('nom')} valid={!erreurs.nom && compte.nom.length > 0} className="sm:col-span-2" />
                    <Field label="E-mail professionnel" type="email" autoComplete="email" value={compte.email} onChange={(e) => setCompte((c) => ({ ...c, email: e.target.value }))} error={err('email')} valid={!erreurs.email} className="sm:col-span-2" />
                    <Field label="Mot de passe" type="password" autoComplete="new-password" hint="Au moins 8 caractères, dont une lettre et un chiffre." value={compte.motDePasse} onChange={(e) => setCompte((c) => ({ ...c, motDePasse: e.target.value }))} error={err('motDePasse')} valid={!erreurs.motDePasse} />
                    <Field label="Confirmer le mot de passe" type="password" autoComplete="new-password" value={compte.confirmation} onChange={(e) => setCompte((c) => ({ ...c, confirmation: e.target.value }))} error={err('confirmation')} valid={!erreurs.confirmation} />
                  </div>
                </>
              )}

              {etape === 2 && (
                <>
                  <h2 className="font-display font-bold text-xl">Votre dossier</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={libelles.organisation} value={dossier.organisation} onChange={(e) => setDossier((d) => ({ ...d, organisation: e.target.value }))} error={err('organisation')} valid={!erreurs.organisation} className="sm:col-span-2" />
                    <Field label={libelles.fonction} value={dossier.fonction} onChange={(e) => setDossier((d) => ({ ...d, fonction: e.target.value }))} error={err('fonction')} valid={!erreurs.fonction} />
                    <Field label="Ville" autoComplete="address-level2" value={dossier.ville} onChange={(e) => setDossier((d) => ({ ...d, ville: e.target.value }))} error={err('ville')} valid={!erreurs.ville} />
                    <Field label={libelles.numero} value={dossier.numero} onChange={(e) => setDossier((d) => ({ ...d, numero: e.target.value }))} className="sm:col-span-2" />
                  </div>
                </>
              )}

              {etape === 3 && (
                <>
                  <h2 className="font-display font-bold text-xl">Justificatifs</h2>
                  <p className="text-sm" style={{ color: p.muted }}>
                    PDF, JPG ou PNG, 10 Mo maximum par fichier, {JUSTIFICATIFS.max} fichiers au maximum. Les fichiers restent sur
                    votre appareil tant que la candidature n’est pas soumise ; ils ne seront visibles que par l’équipe de vérification.
                  </p>
                  <label
                    className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-colors hover:bg-[#F2ECFA]"
                    style={{ borderColor: p.primary }}
                  >
                    <FileUp className="w-7 h-7" style={{ color: p.primary }} aria-hidden="true" />
                    <span className="font-semibold">Ajouter des justificatifs</span>
                    <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => ajouterFichiers(e.target.files)} />
                  </label>
                  <FieldError message={erreurFichier} />
                  <ul className="space-y-2">
                    <AnimatePresence initial={false}>
                      {fichiers.map((f) => (
                        <motion.li
                          key={f.name}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border bg-white text-sm"
                          style={{ borderColor: p.border }}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 shrink-0" style={{ color: p.primary }} aria-hidden="true" />
                            <span className="truncate">{f.name}</span>
                          </span>
                          <button type="button" onClick={() => setFichiers((l) => l.filter((x) => x !== f))} aria-label={`Retirer ${f.name}`} className="inline-flex items-center justify-center rounded-lg">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                  <FieldError message={err('fichiers')} />
                </>
              )}

              {etape === 4 && (
                <>
                  <h2 className="font-display font-bold text-xl">Vérifier et soumettre</h2>
                  <dl className="p-4 rounded-2xl text-sm grid sm:grid-cols-2 gap-x-6 gap-y-2" style={{ backgroundColor: p.bg }}>
                    <div><dt className="font-semibold">Profil</dt><dd>{PROFILS.find((x) => x.id === profil)?.titre}</dd></div>
                    <div><dt className="font-semibold">Contact</dt><dd className="break-all">{compte.nom} — {compte.email}</dd></div>
                    <div><dt className="font-semibold">{libelles.organisation}</dt><dd>{dossier.organisation} • {dossier.ville}</dd></div>
                    <div><dt className="font-semibold">Justificatifs</dt><dd>{fichiers.length} fichier(s)</dd></div>
                  </dl>
                  {(['conditions', 'confidentialite'] as const).map((k) => (
                    <label key={k} className="flex items-start gap-2.5 text-sm leading-relaxed cursor-pointer">
                      <input type="checkbox" className="mt-1 w-4 h-4 min-h-0 accent-[#673AB7]" checked={consentements[k]} onChange={(e) => setConsentements((c) => ({ ...c, [k]: e.target.checked }))} />
                      <span>{k === 'conditions' ? 'J’accepte les conditions d’utilisation de Care4All.' : 'J’ai lu et j’accepte la politique de confidentialité.'}</span>
                    </label>
                  ))}
                  <FieldError message={err('comptes')} />
                  {(['exactitude', 'examen'] as const).map((k) => (
                    <label key={k} className="flex items-start gap-2.5 text-sm leading-relaxed cursor-pointer">
                      <input type="checkbox" className="mt-1 w-4 h-4 min-h-0 accent-[#673AB7]" checked={consentements[k]} onChange={(e) => setConsentements((c) => ({ ...c, [k]: e.target.checked }))} />
                      <span>
                        {k === 'exactitude'
                          ? 'Je certifie l’exactitude des informations et des justificatifs fournis.'
                          : 'Je comprends qu’aucun compte n’est vérifié automatiquement : mon dossier sera examiné par une personne avant toute approbation.'}
                      </span>
                    </label>
                  ))}
                  <FieldError message={err('consentements')} />
                  <ServiceNotice visible={echec !== null}>
                    <strong>La candidature n’a pas été enregistrée.</strong> {echec}
                  </ServiceNotice>
                  <ServiceNotice visible={indisponible}>
                    <strong>La soumission n’est pas encore disponible.</strong> Le service de candidature Care4All Studio
                    n’est pas encore connecté : rien n’a été envoyé, aucun fichier n’a quitté votre appareil.
                  </ServiceNotice>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="mt-7 flex items-center justify-between gap-3">
            <motion.button
              type="button"
              onClick={() => aller(etape - 1)}
              disabled={etape === 0}
              {...pressable}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border bg-white disabled:opacity-40"
              style={{ borderColor: p.border }}
            >
              <ArrowLeft className="w-4 h-4" /> Précédent
            </motion.button>
            {etape < 4 ? (
              <motion.button type="submit" {...pressable} className={`group inline-flex items-center gap-2 px-5 py-2.5 text-sm ${theme.styles.buttonPrimary}`}>
                Continuer <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </motion.button>
            ) : (
              <SubmitButton loading={envoi} loadingLabel="Envoi du dossier…">
                <Send className="w-4 h-4" /> Soumettre ma candidature
              </SubmitButton>
            )}
          </div>
        </form>

        <p className="mt-5 text-sm leading-relaxed" style={{ color: p.muted }}>
          Après la soumission : vérification humaine de votre dossier, puis approbation. L’accès au tableau de bord
          n’est ouvert qu’après approbation par l’équipe Care4All.
        </p>
      </main>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Connexion Studio                                                    */
/* ------------------------------------------------------------------ */

export const StudioConnexion: React.FC = () => {
  const [valeurs, setValeurs] = useState({ email: '', motDePasse: '' });
  const [tentative, setTentative] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [indisponible, setIndisponible] = useState(false);
  const [echec, setEchec] = useState<{ titre: string; detail: string } | null>(null);
  const [params] = useSearchParams();
  const erreurs = {
    email: !EMAIL.test(valeurs.email.trim()) ? 'Saisissez votre adresse e-mail professionnelle.' : null,
    motDePasse: !valeurs.motDePasse ? 'Saisissez votre mot de passe.' : null,
  };
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTentative(true);
    setIndisponible(false);
    setEchec(null);
    if (erreurs.email || erreurs.motDePasse) return;
    setEnvoi(true);
    try {
      // Identité commune PWA / Studio : même compte, même session. Les droits professionnels sont décidés par NestJS.
      await authApi.connexion(valeurs.email.trim(), valeurs.motDePasse);
      // Rechargement complet : la session et les droits sont relus sur le serveur, rien de l'ancien compte ne subsiste.
      window.location.assign(suiteSure(params.get('suite'), '/studio', '/studio/espace'));
      return;
    } catch (er) {
      if (er instanceof ServiceNonConnecteError) setIndisponible(true);
      else setEchec(messageErreurAuth(er, 'connexion'));
    }
    setEnvoi(false);
  };
  return (
    <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen">
      <StudioHeader />
      <main className="max-w-md mx-auto px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }}>
          <span className={theme.styles.badge} style={{ backgroundColor: p.tintViolet, color: p.primary, borderColor: p.border }}>
            Care4All Studio
          </span>
          <h1 className={`mt-3 text-3xl ${theme.styles.sectionTitle}`}>Connexion professionnelle</h1>
          <p className="mt-2 text-base" style={{ color: p.muted }}>Accédez au suivi de votre candidature ou à votre espace.</p>
        </motion.div>
        <motion.form
          noValidate
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease, delay: 0.1 }}
          className={`mt-6 ${theme.styles.card} p-5 sm:p-6 space-y-4`}
        >
          <Field label="E-mail professionnel" type="email" autoComplete="email" value={valeurs.email} onChange={(e) => setValeurs((v) => ({ ...v, email: e.target.value }))} error={tentative ? erreurs.email : null} />
          <Field label="Mot de passe" type="password" autoComplete="current-password" value={valeurs.motDePasse} onChange={(e) => setValeurs((v) => ({ ...v, motDePasse: e.target.value }))} error={tentative ? erreurs.motDePasse : null} />
          {echec && (
            <p role="alert" className="p-4 rounded-2xl border text-sm leading-relaxed" style={{ backgroundColor: p.tintRose, borderColor: p.rose }}>
              <strong>{echec.titre}</strong> {echec.detail}
            </p>
          )}
          <ServiceNotice visible={indisponible}>
            <strong>La connexion Studio n’est pas encore disponible.</strong> Le service d’authentification n’est pas
            encore connecté : aucune donnée n’a été envoyée.
          </ServiceNotice>
          <SubmitButton loading={envoi} loadingLabel="Connexion…" className="w-full">Se connecter</SubmitButton>
        </motion.form>
        <p className="mt-5 text-center text-sm">
          Pas encore de compte ?{' '}
          <Link to={studioPath('inscription')} className="font-bold underline underline-offset-4" style={{ color: p.primary }}>
            Rejoindre Studio
          </Link>
        </p>
      </main>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Suivi de candidature (protégé)                                      */
/* ------------------------------------------------------------------ */

export const StudioSuivi: React.FC = () => {
  const session = useSession();
  // Mode aperçu : étapes fictives du profil choisi (jamais en version publiée)
  const fictif = MODE_APERCU && session.statut === 'apercu' ? etapesSuiviApercu(session.profil) : null;
  // Statut réel : celui de la première organisation du compte, renvoyé par NestJS
  const organisation = session.statut === 'connecte' ? session.utilisateur.organisations[0] : undefined;
  const reel = organisation ? etapesSuiviReelles(organisation.statutVerification) : null;
  const etapes = fictif ?? reel;
  const naviguer = useNavigate();
  // Phase de test : à la fin du décompte, l'organisation devient « approuvée » → ouverture directe du tableau de bord.
  const attendaitApprobation = React.useRef(false);
  if (organisation?.statutVerification === 'soumis' && organisation.approbationAutoLe) attendaitApprobation.current = true;
  useEffect(() => {
    if (attendaitApprobation.current && organisation?.statutVerification === 'approuve') naviguer('/studio/espace', { replace: true });
  }, [organisation?.statutVerification, naviguer]);
  return (
  <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen">
    <StudioHeader />
    <main className="max-w-3xl mx-auto px-4 py-10">
      <h1 className={`text-3xl ${theme.styles.sectionTitle}`}>Suivi de candidature</h1>
      <p className="mt-2" style={{ color: p.muted }}>
        {organisation
          ? <>Dossier : <strong>{organisation.nom}</strong>. Statut transmis par l’équipe de vérification Care4All.</>
          : 'Le statut réel de votre dossier s’affichera ici une fois le service connecté. Aucun statut n’est inventé.'}
      </p>
      <Stagger className="mt-6 space-y-3">
        {PARCOURS_STUDIO.slice(4).map((e) => (
          <StaggerItem key={e.titre} className="flex items-center gap-3 p-4 rounded-2xl border bg-white" style={{ borderColor: p.border }}>
            <e.icon className="w-5 h-5" style={{ color: p.primary }} aria-hidden="true" />
            <span className="font-semibold">{e.titre}</span>
            <span className="ml-auto text-sm" style={{ color: p.muted }}>{etapes?.[e.titre] ?? 'Statut indisponible'}</span>
          </StaggerItem>
        ))}
      </Stagger>
      {organisation?.statutVerification === 'soumis' && organisation.approbationAutoLe && (
        <DecompteApprobation approbationAutoLe={organisation.approbationAutoLe} />
      )}
      {organisation?.statutVerification === 'approuve' && (
        <Link to="/studio/espace" className="mt-6 inline-flex items-center justify-center min-h-[2.75rem] px-6 rounded-xl font-bold text-white" style={{ backgroundColor: p.primary }}>
          Ouvrir mon espace
        </Link>
      )}
    </main>
  </div>
  );
};

/** « 1 minute », « 2 minutes », « 30 secondes ». */
function dureeLisible(secondes: number): string {
  if (secondes % 60 === 0) return `${secondes / 60} minute${secondes >= 120 ? 's' : ''}`;
  return `${secondes} secondes`;
}

/**
 * PHASE DE TEST : décompte jusqu'à l'approbation automatique décidée par le SERVEUR (date enregistrée au dépôt).
 * À zéro, la session est relue (le serveur approuve alors l'organisation) puis le tableau de bord s'ouvre.
 * Le décompte n'est qu'un affichage : il ne peut rien approuver lui-même.
 */
const DecompteApprobation: React.FC<{ approbationAutoLe: string }> = ({ approbationAutoLe }) => {
  const { verifier } = useActionsSession();
  const echeance = new Date(approbationAutoLe).getTime();
  const restant = () => Math.max(0, Math.ceil((echeance - Date.now()) / 1000));
  const [reste, setReste] = useState(restant);
  useEffect(() => {
    if (reste > 0) {
      const t = setTimeout(() => setReste(restant()), 1000);
      return () => clearTimeout(t);
    }
    // Échéance atteinte : relecture de la session ; si le serveur n'a pas encore basculé, nouvel essai 3 s plus tard.
    void verifier();
    const t = setInterval(() => void verifier(), 3000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reste]);
  const minutes = Math.floor(reste / 60);
  const secondes = String(reste % 60).padStart(2, '0');
  return (
    <div className="mt-6 p-5 rounded-2xl border bg-white space-y-2" style={{ borderColor: p.border }} aria-live="polite">
      <p className="text-sm font-bold uppercase tracking-wide" style={{ color: p.primary }}>Phase de test</p>
      <p className="leading-relaxed">
        Pendant la phase de test, les candidatures sont approuvées automatiquement, sans vérification humaine.
        Votre tableau de bord s’ouvre à la fin du décompte.
      </p>
      {reste > 0 ? (
        <p className="text-3xl font-display font-bold tabular-nums" role="timer" aria-label={`Ouverture dans ${reste} secondes`}>
          {minutes}:{secondes}
        </p>
      ) : (
        <p className="font-semibold">Ouverture de votre tableau de bord…</p>
      )}
    </div>
  );
};

/** Étapes du suivi d'après le statut de vérification décidé par la modération. */
function etapesSuiviReelles(statut: StatutVerification): Record<string, string> {
  const verification: Record<StatutVerification, string> = {
    brouillon: 'Non commencée', soumis: 'En attente', en_verification: 'En cours', complement_demande: 'Complément demandé',
    approuve: 'Terminée', refuse: 'Dossier refusé', suspendu: 'Compte suspendu',
  };
  return {
    Soumission: statut === 'brouillon' ? 'À compléter' : 'Terminée',
    'Vérification humaine': verification[statut],
    Approbation: statut === 'approuve' ? 'Approuvée' : statut === 'refuse' ? 'Refusée' : 'En attente',
    'Tableau de bord': statut === 'approuve' ? 'Accessible' : 'Verrouillé',
  };
}
