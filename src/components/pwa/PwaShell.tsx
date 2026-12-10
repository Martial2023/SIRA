import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  EyeOff,
  LogOut,
  MapPin,
  MessagesSquare,
  Phone,
  PlayCircle,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PwaTabId } from '../../types/care4all';
import { LEARN_CATEGORIES, SIMULATED_ACTIVITIES } from '../../data/mockData';
import { Bibliotheque } from './conseils/Bibliotheque';
import { FicheContenu } from './conseils/FicheContenu';
import { LecteurCapsule } from './conseils/LecteurCapsule';
import { PwaExplorer } from './PwaExplorer';
import { PwaSiraView } from './PwaSiraView';
import { PwaActivitiesView } from './PwaActivitiesView';
import { PwaAccueil } from './PwaAccueil';
import { useBackOr } from '../../routing';
import { useNavigate } from 'react-router-dom';
import { quickExit, useQuickExitShortcut } from '../../lib/quickExit';
import { BarreLaterale, BarreNavigationMobile, EnteteMobile } from './PwaNavigation';
import { NAV_MOBILE, RUBRIQUES } from '../../theme/rubriques';
import { BandeauHorsLigne, EtatVide, Teinte } from '../ui';
import { theme } from '../../theme/theme';
import { useActionsSession, useSession } from '../../lib/session';

interface PwaShellProps {
  siraPortraitUrl: string | null;
  activeTab: PwaTabId;
  onChangeTab: (tab: PwaTabId) => void;
  /** Santé & Conseils : fiche ou lecteur de capsule */
  contenu?: { slug: string; lecture: boolean };
}

export const PwaShell: React.FC<PwaShellProps> = ({
  siraPortraitUrl,
  activeTab,
  onChangeTab,
  contenu,
}) => {
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState<string[]>([]);
  const [registeredIds, setRegisteredIds] = useState<string[]>([]);
  const goBack = useBackOr(activeTab === 'accueil' ? '/' : '/app');
  useQuickExitShortcut();

  // États Profil
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [audioAuto, setAudioAuto] = useState(false);
  const [highContrastText, setHighContrastText] = useState(false);
  const [historyOptIn, setHistoryOptIn] = useState(false);
  const [deleteRequested, setDeleteRequested] = useState(false);

  const p = theme.palette;


  const registerActivity = (id: string) => {
    setRegisteredIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };



  // Rubriques principales : pas de bouton retour (on y accède depuis la navigation)
  const racine = NAV_MOBILE.includes(activeTab);
  // Sira et Campagnes affichent leur propre en-tête de retour
  const enTetePropre = activeTab === 'sira' || activeTab === 'activites';

  return (
    <div style={{ backgroundColor: p.bg, color: p.ink }} className="min-h-screen lg:flex">
      <BarreLaterale actif={activeTab} onChange={onChangeTab} siraUrl={siraPortraitUrl} />

      <div className="flex-1 min-w-0">
        <BandeauHorsLigne />
        {!enTetePropre && (
          <EnteteMobile
            titre={racine ? undefined : RUBRIQUES[activeTab].label}
            onRetour={racine ? undefined : goBack}
            onAide={() => onChangeTab('protection')}
          />
        )}

        {/* Le padding bas mobile réserve la hauteur de la barre de navigation (+ zone sûre) : aucun contenu masqué. */}
        <div className="pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:pb-12">
        <main className="min-w-0 max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-6 lg:pt-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${contenu?.slug ?? ''}`}
              initial={{ opacity: 0, x: 20, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -20, scale: 0.98 }}
              transition={{ duration: theme.motion.duration, ease: theme.motion.ease }}
            >
              {activeTab === 'accueil' && <PwaAccueil onChangeTab={onChangeTab} siraUrl={siraPortraitUrl} />}

              {activeTab === 'apprendre' && (contenu ? <FicheContenu slug={contenu.slug} /> : <Bibliotheque />)}

              {activeTab === 'sira' && (
                <PwaSiraView
                  siraPortraitUrl={siraPortraitUrl}
                  onConfirmActivityRegistration={registerActivity}
                  onOpenTab={onChangeTab}
                />
              )}

              {activeTab === 'activites' && (
                <PwaActivitiesView
                  registeredIds={registeredIds}
                  onRegister={registerActivity}
                />
              )}

              {activeTab === 'annuaire' && (
                <div className="space-y-4">
                  <div className={`${theme.styles.card} p-6`}>
                    <span className={theme.styles.badge} style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                      Annuaire Santé • Contacts simulés de démonstration
                    </span>
                    <h1 className={`mt-2 text-2xl ${theme.styles.sectionTitle}`}>
                      ONG, Experts et Structures sanitaires
                    </h1>
                    <div className="mt-4 grid md:grid-cols-2 gap-4">
                      {[
                        { name: 'Centre Santé Jeunes Akpakpa [Démo]', kind: 'Structure sanitaire', city: 'Cotonou', phone: '+229 01 00 00 01 (démo)' },
                        { name: 'ONG Bouclier Communautaire [Démo]', kind: 'ONG VBG & Prévention', city: 'Abomey-Calavi', phone: '+229 01 00 00 02 (démo)' },
                        { name: 'Dr. Mireille Houngbédji [Fictif]', kind: 'Médecin santé publique', city: 'Porto-Novo', phone: 'Consultation sur RDV (démo)' },
                      ].map((entry) => (
                        <div key={entry.name} className="p-4 rounded-xl border bg-white space-y-1" style={{ borderColor: p.border }}>
                          <div className="text-xs font-bold" style={{ color: p.primary }}>{entry.kind}</div>
                          <div className="font-display font-bold text-base">{entry.name}</div>
                          <div className="text-xs flex items-center gap-1" style={{ color: p.muted }}>
                            <MapPin className="w-3.5 h-3.5" /> {entry.city}
                          </div>
                          <div className="text-xs flex items-center gap-1 font-semibold">
                            <Phone className="w-3.5 h-3.5" /> {entry.phone}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'protection' && (
                <div className="space-y-5">
                  <div className={`${theme.styles.card} p-6 space-y-4`} style={{ backgroundColor: p.tintRose }}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className={theme.styles.badge} style={{ backgroundColor: '#FFFFFF', color: p.ink }}>
                          Espace confidentiel • Aucun signalement automatique
                        </span>
                        <h1 className={`mt-2 text-2xl sm:text-3xl ${theme.styles.sectionTitle}`}>
                          Aide & Protection (VBG, harcèlement, sextorsion)
                        </h1>
                      </div>
                      <button
                        type="button"
                        onClick={quickExit}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm ${theme.styles.buttonAccent}`}
                      >
                        <EyeOff className="w-4 h-4" />
                        Sortie rapide immédiate
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed">
                      Si vous subissez des menaces, du chantage à l’image intime (sextorsion) ou des violences : vous
                      n’êtes pas responsable. Care4All ne déclenche jamais d’alerte à votre insu et ne stocke pas ces
                      consultations hors ligne.
                    </p>
                    <p className="text-xs leading-relaxed">
                      <strong>Sortie rapide :</strong> le bouton ou deux appuis sur la touche Échap ouvrent immédiatement
                      une page neutre. Pour plus de discrétion, utilisez la navigation privée ou effacez ensuite
                      l’historique de votre navigateur.
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                      <div>
                        <div className="font-display font-bold text-sm">Contacts officiels d’assistance</div>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Les numéros officiels du Bénin et du Togo seront affichés ici uniquement après vérification.
                          En cas de danger immédiat, rendez-vous au centre de santé ou au commissariat le plus proche.
                        </p>
                      </div>
                      <div>
                        <div className="font-display font-bold text-sm">Réflexes de sécurité numérique</div>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Ne payez jamais, capturez les échanges, bloquez le compte puis demandez un accompagnement humain.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'profil' && (
                <div className="space-y-5">
                  <div className={`${theme.styles.card} p-6 space-y-5`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className={`text-2xl ${theme.styles.sectionTitle}`}>Mon Profil & Confidentialité</h1>
                        <p className="text-xs mt-1" style={{ color: p.muted }}>
                          Paramètres locaux à cet appareil (démonstration)
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full" style={{ backgroundColor: p.tintTurquoise, color: p.ink }}>
                        <ShieldCheck className="w-4 h-4" /> Données minimisées
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                        <div className="font-display font-bold text-sm">Mes favoris Apprendre ({favorites.length})</div>
                        <ul className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                          {favorites.length === 0 ? (
                            <li>Aucun favori enregistré.</li>
                          ) : (
                            favorites.map((fid) => (
                              <li key={fid}>• {LEARN_CATEGORIES.find((c) => c.id === fid)?.title ?? fid}</li>
                            ))
                          )}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl border" style={{ borderColor: p.border }}>
                        <div className="font-display font-bold text-sm">Mes inscriptions démo ({registeredIds.length})</div>
                        <ul className="mt-2 space-y-1 text-xs" style={{ color: p.muted }}>
                          {registeredIds.length === 0 ? (
                            <li>Aucune inscription enregistrée pour le moment.</li>
                          ) : (
                            registeredIds.map((aid) => (
                              <li key={aid}>• {SIMULATED_ACTIVITIES.find((a) => a.id === aid)?.title ?? aid}</li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>

                    <div className="space-y-3 pt-2 border-t" style={{ borderColor: p.border }}>
                      <h2 className="font-display font-bold text-base">Préférences & accessibilité</h2>
                      {[
                        { label: 'Notifications de campagnes à proximité', checked: notifEnabled, set: setNotifEnabled },
                        { label: 'Lecture audio facilitée des capsules', checked: audioAuto, set: setAudioAuto },
                        { label: 'Contraste & lisibilité renforcés', checked: highContrastText, set: setHighContrastText },
                        { label: 'Conserver un historique Sira (désactivé par défaut)', checked: historyOptIn, set: setHistoryOptIn },
                      ].map((opt) => (
                        <label key={opt.label} className="flex items-center justify-between p-3 rounded-xl border cursor-pointer" style={{ borderColor: p.border }}>
                          <span className="text-sm font-medium">{opt.label}</span>
                          <input
                            type="checkbox"
                            checked={opt.checked}
                            onChange={(e) => opt.set(e.target.checked)}
                          />
                        </label>
                      ))}
                    </div>

                    <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: p.border }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFavorites([]);
                          setRegisteredIds([]);
                          setDeleteRequested(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold border rounded-xl"
                        style={{ borderColor: p.rose, color: p.ink }}
                      >
                        <Trash2 className="w-4 h-4" />
                        Effacer mes données locales / Suppression de compte (démo)
                      </button>
                      {deleteRequested && (
                        <span className="text-xs font-bold" style={{ color: p.ink }}>
                          Données locales de démonstration réinitialisées.
                        </span>
                      )}
                    </div>

                    <CompteSession />
                  </div>
                </div>
              )}
              {activeTab === 'explorer' && <PwaExplorer onChangeTab={onChangeTab} />}
              {activeTab === 'lives' && (
                <RubriqueEnPreparation
                  titre="Lives & Vidéos"
                  message="Les lives et replays proposés par des acteurs de santé vérifiés apparaîtront ici. Aucune diffusion n’est encore programmée."
                  icone={<PlayCircle className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
                  teinte="peche"
                  onAccueil={() => onChangeTab('accueil')}
                />
              )}
              {activeTab === 'communaute' && (
                <RubriqueEnPreparation
                  titre="Communauté"
                  message="Un espace d’échange modéré pour poser des questions et partager des expériences, dans le respect de chacun."
                  icone={<MessagesSquare className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
                  teinte="peche"
                  onAccueil={() => onChangeTab('accueil')}
                />
              )}
              {activeTab === 'parametres' && (
                <div className="space-y-5">
                  <RubriqueEnPreparation
                    titre="Paramètres"
                    message="Notifications, confidentialité, mot de passe et préférences seront réglables ici une fois votre compte connecté."
                    icone={<Settings className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
                    teinte="creme"
                    onAccueil={() => onChangeTab('accueil')}
                  />
                  <button
                    type="button"
                    onClick={() => navigate('/app/onboarding')}
                    className="inline-flex items-center gap-2 px-4 rounded-2xl border border-[#E6DFD3] bg-white text-sm font-semibold"
                  >
                    Revoir la présentation de Care4All
                  </button>
                  <CompteSession />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
        </div>
      </div>

      <BarreNavigationMobile actif={activeTab} onChange={onChangeTab} siraUrl={siraPortraitUrl} />

      {/* Lecteur de capsule plein écran, hors de la zone animée (une transformation décalerait sa position fixe) */}
      {activeTab === 'apprendre' && contenu?.lecture && <LecteurCapsule slug={contenu.slug} />}
    </div>
  );
};

/** Rubrique dont le contenu arrive dans un prochain lot : état explicite, jamais un écran vide. */
const RubriqueEnPreparation: React.FC<{ titre: string; message: string; icone: React.ReactNode; teinte: Teinte; onAccueil: () => void }> = ({ titre, message, icone, teinte, onAccueil }) => (
  <div className="space-y-5">
    <h1 className="font-display font-extrabold text-[1.875rem] sm:text-4xl tracking-[-0.025em] leading-tight">{titre}</h1>
    <EtatVide titre="Rubrique en préparation" message={message} icone={icone} teinte={teinte} action={{ libelle: 'Retour à l’accueil', onClick: onAccueil }} />
  </div>
);

/** Compte connecté et déconnexion réelle (révocation de la session sur le serveur). */
const CompteSession: React.FC = () => {
  const session = useSession();
  const { deconnecter } = useActionsSession();
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'echec'>('repos');
  if (session.statut !== 'connecte') return null;
  const u = session.utilisateur;
  return (
    <section aria-labelledby="titre-compte" className="pt-3 border-t space-y-3" style={{ borderColor: theme.palette.border }}>
      <h2 id="titre-compte" className="font-display font-bold text-base">Mon compte</h2>
      <p className="text-sm">
        <strong>{u.prenom} {u.nom}</strong> · {u.email}
      </p>
      <button
        type="button"
        disabled={etat === 'envoi'}
        onClick={async () => {
          setEtat('envoi');
          if (!(await deconnecter('/app/connexion'))) setEtat('echec');
        }}
        className="inline-flex items-center gap-2 min-h-[2.75rem] px-5 text-sm font-bold rounded-xl border-[1.5px] bg-white disabled:opacity-60"
        style={{ borderColor: theme.palette.primary, color: theme.palette.primary }}
      >
        <LogOut className="w-4 h-4" aria-hidden="true" /> {etat === 'envoi' ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
      {etat === 'echec' && (
        <p role="alert" className="text-sm font-semibold">
          La déconnexion n’a pas été confirmée par le serveur : vous êtes toujours connecté. Vérifiez votre connexion puis réessayez.
        </p>
      )}
    </section>
  );
};
