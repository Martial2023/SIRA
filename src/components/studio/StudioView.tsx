import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  FileUp,
  HeartHandshake,
  Menu,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { StudioRoleId, VerificationStatus } from '../../types/care4all';
import { SIMULATED_OPPORTUNITIES } from '../../data/mockData';
import { useBackOr } from '../../routing';
import { theme } from '../../theme/theme';

interface StudioViewProps {
  activeRole: StudioRoleId;
  onChangeRole: (role: StudioRoleId) => void;
}

const EXPERT_STEPS = [
  '1. Choix Expert',
  '2. Compte & contact',
  '3. Profession & affiliation',
  '4. Diplômes & justificatifs',
  '5. Contributions',
  '6. Récapitulatif & consentements',
  '7. Soumission',
  '8. Suivi de vérification',
  '9. Décision humaine',
  '10. Onboarding Studio',
];

const STATUS_LABELS: Record<VerificationStatus, { label: string; tone: 'violet' | 'turquoise' | 'rose' | 'orange' | 'yellow' }> = {
  brouillon: { label: 'Brouillon', tone: 'yellow' },
  soumis: { label: 'Soumis — en file', tone: 'violet' },
  verification: { label: 'En vérification humaine', tone: 'turquoise' },
  complement_demande: { label: 'Complément demandé', tone: 'orange' },
  approuve: { label: 'Approuvé par modérateur', tone: 'turquoise' },
  refuse: { label: 'Refusé', tone: 'rose' },
  suspendu: { label: 'Suspendu', tone: 'rose' },
};

export const StudioView: React.FC<StudioViewProps> = ({
  activeRole,
  onChangeRole,
}) => {
  const [expertStep, setExpertStep] = useState(1);
  const [demoStatus, setDemoStatus] = useState<VerificationStatus>('soumis');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [formState, setFormState] = useState({
    fullName: 'Dr. Afiavi Dossou (Exemple démo)',
    email: 'afiavi.dossou@exemple-benin.org',
    phone: '+229 01 90 00 00 00',
    otpVerified: true,
    profession: 'Médecin / Santé communautaire',
    specialty: 'Santé reproductive & adolescents',
    yearsExp: '6 ans',
    affiliation: 'Clinique Espoir Cotonou (Démo)',
    licenseNumber: 'ORD-BN-0000-DEMO',
    uploadedFiles: ['diplome_doctorat_demo.pdf', 'attestation_ordre_demo.pdf'],
    contributions: ['Relecture capsules Apprendre', 'Animation Lives éducatifs'],
    consentAccuracy: true,
    consentHumanReview: true,
  });

  const p = theme.palette;
  const goBack = useBackOr(activeRole === 'presentation' ? '/' : '/studio');

  const sidebarItems: { id: StudioRoleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'presentation', label: 'Présentation Studio', icon: Users },
    { id: 'inscription-expert', label: 'Inscription Expert (10 étapes)', icon: Stethoscope },
    { id: 'ong', label: 'Aperçu Studio ONG', icon: HeartHandshake },
    { id: 'expert', label: 'Aperçu Studio Expert', icon: Stethoscope },
    { id: 'structure', label: 'Aperçu Studio Structure', icon: Building2 },
    { id: 'opportunites', label: 'Opportunités & Appels', icon: Briefcase },
  ];

  return (
    <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen py-6">
      {/* Mobile Header */}
      <div className="lg:hidden max-w-7xl mx-auto px-4 sm:px-6 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            className="p-2 rounded-lg border bg-white"
            style={{ borderColor: p.border }}
            aria-label="Retour"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
              Espace professionnel
            </span>
            <h2 className="font-display font-extrabold text-lg">Care4All Studio</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="p-2 rounded-lg"
          style={{ backgroundColor: p.tintViolet }}
          aria-label="Menu"
        >
          {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 bg-black/50"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="h-full w-3/4 max-w-sm"
              style={{ backgroundColor: p.surface }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 space-y-4">
                <div className="pb-3 border-b" style={{ borderColor: p.border }}>
                  <h2 className="font-display font-extrabold text-lg">Care4All Studio</h2>
                  <p className="text-xs" style={{ color: p.muted }}>
                    Validation humaine requise
                  </p>
                </div>
                <nav className="space-y-1.5">
                  {sidebarItems.map((item) => {
                    const active = activeRole === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onChangeRole(item.id);
                          setMobileSidebarOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-bold text-left transition-all"
                        style={{
                          backgroundColor: active ? p.tintViolet : 'transparent',
                          color: active ? p.primary : p.ink,
                          borderRadius: '10px',
                        }}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-6">
        {/* Sidebar Studio (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-4">
          <div className={`${theme.styles.card} p-4 sticky top-20`}>
            <div className="pb-3 mb-3 border-b" style={{ borderColor: p.border }}>
              <span className="text-xs font-extrabold uppercase tracking-wider" style={{ color: p.ink }}>
                Espace professionnel
              </span>
              <h2 className="font-display font-extrabold text-lg">Care4All Studio</h2>
              <p className="text-xs" style={{ color: p.muted }}>
                Validation humaine requise • Aucun lien admin public
              </p>
            </div>

            <nav className="space-y-1.5">
              {sidebarItems.map((item) => {
                const active = activeRole === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeRole(item.id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs sm:text-sm font-bold text-left transition-all"
                    style={{
                      backgroundColor: active ? p.tintViolet : 'transparent',
                      color: active ? p.primary : p.ink,
                      borderRadius: '10px',
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Contenu Studio */}
        <main className="lg:col-span-9 space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRole}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: theme.motion.duration, ease: theme.motion.ease }}
            >
              {activeRole === 'presentation' && (
                <div className="space-y-6">
              <div className={`${theme.styles.card} p-6 sm:p-8`} style={{ backgroundColor: p.tintTurquoise }}>
                <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>
                  Care4All Studio • Acteurs vérifiés
                </span>
                <h1 className={`mt-3 text-2xl sm:text-4xl ${theme.styles.heroTitle}`}>
                  Un studio dédié aux ONG, Experts et Structures sanitaires
                </h1>
                <p className="mt-3 text-sm sm:text-base max-w-2xl leading-relaxed">
                  Chaque catégorie dispose de son inscription dédiée, de son examen humain des justificatifs, de
                  permissions distinctes et de son propre tableau de bord. Aucun professionnel n’est déclaré vérifié
                  automatiquement.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-5">
                {[
                  {
                    role: 'ong' as StudioRoleId,
                    title: 'ONG & Associations',
                    desc: 'Organisation, campagnes, publications, contenus, Lives, participants autorisés et opportunités.',
                    bg: p.tintViolet,
                    cta: 'Explorer Studio ONG',
                  },
                  {
                    role: 'inscription-expert' as StudioRoleId,
                    title: 'Experts de santé',
                    desc: 'Profil vérifié, qualifications, contributions Apprendre, Lives, invitations et opportunités.',
                    bg: p.tintYellow,
                    cta: 'Démarrer inscription (10 étapes)',
                  },
                  {
                    role: 'structure' as StudioRoleId,
                    title: 'Structures sanitaires',
                    desc: 'Établissement, services, équipe, localisation, campagnes, collectes de sang et statistiques.',
                    bg: p.tintOrange,
                    cta: 'Explorer Studio Structure',
                  },
                ].map((card) => (
                  <div key={card.role} className={`${theme.styles.card} p-5 flex flex-col justify-between`} style={{ backgroundColor: card.bg }}>
                    <div>
                      <h2 className="font-display font-bold text-xl">{card.title}</h2>
                      <p className="mt-2 text-sm leading-relaxed">{card.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeRole(card.role)}
                      className={`mt-5 px-4 py-2 text-xs font-bold ${theme.styles.buttonPrimary}`}
                    >
                      {card.cta}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeRole === 'inscription-expert' && (
            <div className={`${theme.styles.card} p-6 sm:p-8 space-y-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className={theme.styles.badge} style={{ backgroundColor: p.tintViolet, color: p.primary }}>
                    Parcours complet en 10 étapes • Simulation Phase 1
                  </span>
                  <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                    Inscription Expert Care4All Studio
                  </h1>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: p.tintYellow }}>
                  Étape {expertStep} / 10
                </span>
              </div>

              {/* Stepper 10 étapes */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {EXPERT_STEPS.map((label, idx) => {
                  const stepNum = idx + 1;
                  const active = expertStep === stepNum;
                  const done = expertStep > stepNum;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setExpertStep(stepNum)}
                      className="p-2 text-xs font-bold text-left border transition-all"
                      style={{
                        borderRadius: '8px',
                        borderColor: active ? p.primary : done ? p.secondary : p.border,
                        backgroundColor: active ? p.tintViolet : done ? p.tintTurquoise : '#FFFFFF',
                        color: active ? p.primary : done ? p.secondary : p.muted,
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Contenu dynamique de chaque étape (1 à 10) */}
              <div className="p-5 rounded-2xl border space-y-4" style={{ backgroundColor: p.bg, borderColor: p.border }}>
                {expertStep === 1 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">1. Choix de la catégorie : Expert</h2>
                    <p className="text-sm" style={{ color: p.muted }}>
                      Vous inscrivez un profil individuel qualifié (médecin, sage-femme, infirmier·ère, psychologue,
                      pharmacien·ne ou éducateur·rice spécialisé·e). Des parcours équivalents existent pour ONG et
                      Structures sanitaires.
                    </p>
                  </div>
                )}

                {expertStep === 2 && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold mb-1">Nom complet</label>
                      <input
                        type="text"
                        value={formState.fullName}
                        onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Téléphone & vérification OTP (simulée)</label>
                      <input
                        type="text"
                        value={formState.phone}
                        onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    <div className="sm:col-span-2 text-xs font-bold flex items-center gap-2" style={{ color: p.ink }}>
                      <CheckCircle2 className="w-4 h-4" /> Contact vérifié par code SMS/Email (simulation prototype)
                    </div>
                  </div>
                )}

                {expertStep === 3 && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="expert-profession" className="block text-xs font-bold mb-1">Profession</label>
                      <input
                        id="expert-profession"
                        type="text"
                        value={formState.profession}
                        onChange={(e) => setFormState((s) => ({ ...s, profession: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    {/* Spécialité et expérience : deux champs distincts (corrige la saisie qui
                        ajoutait « (6 ans) » à chaque frappe lorsque les deux valeurs partageaient un champ). */}
                    <div>
                      <label htmlFor="expert-specialty" className="block text-xs font-bold mb-1">Spécialité</label>
                      <input
                        id="expert-specialty"
                        type="text"
                        value={formState.specialty}
                        onChange={(e) => setFormState((s) => ({ ...s, specialty: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    <div>
                      <label htmlFor="expert-years" className="block text-xs font-bold mb-1">Années d’expérience</label>
                      <input
                        id="expert-years"
                        type="text"
                        inputMode="numeric"
                        value={formState.yearsExp}
                        onChange={(e) => setFormState((s) => ({ ...s, yearsExp: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="expert-affiliation" className="block text-xs font-bold mb-1">Affiliation / structure d’exercice</label>
                      <input
                        id="expert-affiliation"
                        type="text"
                        value={formState.affiliation}
                        onChange={(e) => setFormState({ ...formState, affiliation: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                  </div>
                )}

                {expertStep === 4 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">4. Diplômes, autorisation & justificatifs</h2>
                    <div>
                      <label className="block text-xs font-bold mb-1">Numéro professionnel / d’ordre (si applicable)</label>
                      <input
                        type="text"
                        value={formState.licenseNumber}
                        onChange={(e) => setFormState({ ...formState, licenseNumber: e.target.value })}
                        className="w-full px-3 py-2 text-sm border rounded-xl bg-white"
                        style={{ borderColor: p.border }}
                      />
                    </div>
                    <div className="p-4 rounded-xl border-2 border-dashed bg-white flex items-center justify-between gap-3" style={{ borderColor: p.primary }}>
                      <div className="flex items-center gap-2 text-xs">
                        <FileUp className="w-4 h-4" style={{ color: p.primary }} />
                        <span>Stockage privé chiffré côté serveur (préparé backend) : {formState.uploadedFiles.join(', ')}</span>
                      </div>
                      <span className="text-xs font-bold px-2 py-1 rounded bg-black/5">Démo</span>
                    </div>
                  </div>
                )}

                {expertStep === 5 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">5. Domaines de contribution souhaités</h2>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {[
                        'Relecture capsules Apprendre',
                        'Animation Lives éducatifs',
                        'Orientation campagnes terrain',
                        'Réponse aux appels à projets',
                      ].map((item) => {
                        const checked = formState.contributions.includes(item);
                        return (
                          <label key={item} className="flex items-center gap-2 p-3 rounded-xl border bg-white text-xs font-semibold cursor-pointer" style={{ borderColor: p.border }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFormState((s) => ({
                                  ...s,
                                  contributions: checked
                                    ? s.contributions.filter((c) => c !== item)
                                    : [...s.contributions, item],
                                }))
                              }
                            />
                            {item}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {expertStep === 6 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">6. Récapitulatif & consentements nécessaires</h2>
                    <div className="p-4 rounded-xl bg-white border text-xs space-y-1" style={{ borderColor: p.border }}>
                      <div><strong>Identité :</strong> {formState.fullName}</div>
                      <div><strong>Profession :</strong> {formState.profession} — {formState.specialty}</div>
                      <div><strong>Numéro pro :</strong> {formState.licenseNumber}</div>
                      <div><strong>Justificatifs :</strong> {formState.uploadedFiles.join(', ')}</div>
                    </div>
                    <label className="flex items-start gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={formState.consentHumanReview}
                        onChange={(e) => setFormState({ ...formState, consentHumanReview: e.target.checked })}
                      />
                      <span>
                        Je comprends qu’aucun compte n’est vérifié automatiquement et j’accepte l’examen humain de mes
                        justificatifs par l’administration privée Care4All.
                      </span>
                    </label>
                  </div>
                )}

                {expertStep === 7 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">7. Soumission du dossier</h2>
                    <p className="text-sm">
                      Votre dossier simulé passe au statut <strong>« Soumis »</strong> et rejoint la file d’examen
                      humain. Aucune validation automatique n’est attribuée.
                    </p>
                  </div>
                )}

                {expertStep === 8 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">8. Suivi des statuts de vérification</h2>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(STATUS_LABELS) as VerificationStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDemoStatus(st)}
                          className="px-3 py-1.5 text-xs font-bold border"
                          style={{
                            borderRadius: '8px',
                            borderColor: demoStatus === st ? p.primary : p.border,
                            backgroundColor: demoStatus === st ? p.primary : '#FFFFFF',
                            color: demoStatus === st ? '#FFFFFF' : p.ink,
                          }}
                        >
                          {STATUS_LABELS[st].label}
                        </button>
                      ))}
                    </div>
                    <div className="p-4 rounded-xl bg-white border text-xs" style={{ borderColor: p.border }}>
                      Statut actuel simulé : <strong>{STATUS_LABELS[demoStatus].label}</strong>
                    </div>
                  </div>
                )}

                {expertStep === 9 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">9. Décision humaine (Approbation, complément ou refus)</h2>
                    <p className="text-sm" style={{ color: p.muted }}>
                      Un modérateur habilité vérifie les pièces jointes et consigne une décision motivée (approuvé,
                      complément demandé ou refusé) dans les journaux d’audit privés.
                    </p>
                  </div>
                )}

                {expertStep === 10 && (
                  <div className="space-y-3">
                    <h2 className="font-display font-bold text-lg">10. Onboarding Studio après approbation</h2>
                    <div className="p-4 rounded-xl bg-white border flex items-center gap-3 text-sm" style={{ borderColor: p.secondary }}>
                      <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: p.secondary }} />
                      <span>
                        Une fois approuvé, l’expert accède à son tableau de bord Studio Expert (contenus éducatifs,
                        Lives, invitations et opportunités).
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={expertStep === 1}
                  onClick={() => setExpertStep((s) => Math.max(1, s - 1))}
                  className="px-4 py-2 text-xs font-bold border bg-white disabled:opacity-40"
                  style={{ borderColor: p.border, borderRadius: '10px' }}
                >
                  Étape précédente
                </button>
                {expertStep < 10 ? (
                  <button
                    type="button"
                    onClick={() => setExpertStep((s) => Math.min(10, s + 1))}
                    className={`px-5 py-2.5 text-xs font-bold ${theme.styles.buttonPrimary}`}
                  >
                    Étape suivante →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChangeRole('expert')}
                    className={`px-5 py-2.5 text-xs font-bold ${theme.styles.buttonSecondary}`}
                  >
                    Ouvrir l’aperçu Studio Expert
                  </button>
                )}
              </div>
            </div>
          )}

          {(activeRole === 'ong' || activeRole === 'expert' || activeRole === 'structure') && (
            <div className={`${theme.styles.card} p-6 sm:p-8 space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className={theme.styles.badge} style={{ backgroundColor: p.tintOrange, color: p.ink }}>
                    Aperçu Dashboard Studio • Données fictives
                  </span>
                  <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                    {activeRole === 'ong'
                      ? 'Studio ONG — Campagnes, Lives & Opportunités'
                      : activeRole === 'expert'
                      ? 'Studio Expert — Contributions & Lives'
                      : 'Studio Structure sanitaire — Établissement, Collectes & Équipe'}
                  </h1>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                {(activeRole === 'ong'
                  ? [
                      { k: 'Campagnes publiées (démo)', v: '3' },
                      { k: 'Participants inscrits (démo)', v: '142' },
                      { k: 'Candidatures opportunités', v: '1 brouillon' },
                    ]
                  : activeRole === 'expert'
                  ? [
                      { k: 'Capsules relues (démo)', v: '4' },
                      { k: 'Lives planifiés (démo)', v: '1' },
                      { k: 'Statut vérification', v: 'En attente (démo)' },
                    ]
                  : [
                      { k: 'Services actifs (démo)', v: '5 unités' },
                      { k: 'Collectes de sang (démo)', v: '2 à venir' },
                      { k: 'Équipe médicale déclarée', v: '8 membres' },
                    ]
                ).map((stat) => (
                  <div key={stat.k} className="p-4 rounded-2xl border bg-white" style={{ borderColor: p.border }}>
                    <div className="font-display font-extrabold text-2xl" style={{ color: p.primary }}>{stat.v}</div>
                    <div className="text-xs font-semibold mt-1" style={{ color: p.muted }}>{stat.k}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeRole === 'opportunites' && (
            <div className="space-y-4">
              <div className={`${theme.styles.card} p-6`}>
                <span className={theme.styles.badge} style={{ backgroundColor: p.tintViolet, color: p.primary }}>
                  Module Opportunités & Appels d’offres • Décision humaine uniquement
                </span>
                <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                  Appels à projets, formations & marchés sanitaires (Démo)
                </h1>
                <p className="mt-1 text-sm" style={{ color: p.muted }}>
                  Traçabilité, pondération transparente et prévention des conflits d’intérêts. Sira ne décide jamais des
                  attributions.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                {SIMULATED_OPPORTUNITIES.map((opp) => (
                  <div key={opp.id} className={`${theme.styles.card} p-5 space-y-3`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full" style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                        {opp.kind}
                      </span>
                      <span className="text-xs font-bold" style={{ color: p.ink }}>
                        Échéance : {opp.deadline}
                      </span>
                    </div>
                    <h2 className="font-display font-bold text-lg">{opp.title}</h2>
                    <p className="text-xs font-semibold" style={{ color: p.muted }}>
                      {opp.issuer} • Zone : {opp.zone}
                    </p>
                    <p className="text-sm">{opp.objectives}</p>
                    <div className="p-3 rounded-xl border text-xs space-y-1" style={{ backgroundColor: p.bg, borderColor: p.border }}>
                      <div className="font-bold">Critères pondérés :</div>
                      {opp.criteria.map((c) => (
                        <div key={c.label} className="flex justify-between">
                          <span>{c.label}</span>
                          <strong>{c.weight}%</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

