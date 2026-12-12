import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Flag, LifeBuoy, MessageCircle, MessagesSquare, PenLine, SearchX, Trash2 } from 'lucide-react';
import { communauteApi } from '../../api/communaute';
import { ApiError } from '../../api/http';
import type { PageResultats, ThemeId } from '../../api/contrats-publics';
import { LIBELLES_MOTIFS, MOTIFS_SIGNALEMENT, type AuteurVue, type MotifSignalement, type QuestionDetail, type QuestionResume } from '../../api/contrats-communaute';
import { ServiceNonConnecteError } from '../../lib/auth';
import { useSession } from '../../lib/session';
import { entreePath } from '../../routing';
import { ORDRE_THEMES, THEMES_SANTE } from '../../theme/themes-sante';
import { BarreRecherche, Bouton, EtatErreur, EtatVide, Modale, PucesFiltre, SqueletteCarte, useToast } from '../ui';

/**
 * Communauté : questions / réponses par thème.
 * Lecture libre ; publier, répondre et signaler demandent une session et un pseudonyme (jamais le nom réel).
 * Publication directe, masquage automatique après plusieurs signalements, revue par la modération.
 */

const code = (e: unknown) => (e instanceof ApiError ? (e.details as { code?: string } | undefined)?.code : undefined);

function messageErreur(e: unknown): string {
  switch (code(e)) {
    case 'COORDONNEES_INTERDITES':
      return 'Pour votre sécurité, les numéros de téléphone, adresses e-mail et liens ne sont pas acceptés dans la Communauté.';
    case 'PSEUDONYME_PRIS':
      return 'Ce pseudonyme est déjà utilisé. Choisissez-en un autre.';
    case 'PSEUDONYME_IDENTIFIANT':
      return 'Votre pseudonyme ne doit pas reprendre votre prénom ou votre nom.';
    case 'SIGNALEMENT_PROPRE_MESSAGE':
      return 'Vous ne pouvez pas signaler votre propre message.';
  }
  if (e instanceof ApiError && e.status === 429) return 'Trop de messages en peu de temps. Patientez quelques minutes.';
  if (e instanceof ApiError && e.status === 400) return 'Vérifiez votre message : il est trop court ou trop long.';
  return 'L’action n’a pas abouti. Vérifiez votre connexion puis réessayez.';
}

const dateCourte = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

const Auteur: React.FC<{ auteur: AuteurVue; date: string }> = ({ auteur, date }) => (
  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#5C5866]">
    <span className="font-bold text-[#25232B]">{auteur.pseudonyme}</span>
    {auteur.badge && (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF5F2] px-2 py-0.5 text-[0.8125rem] font-bold text-[#25232B]">
        <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> Professionnel vérifié · {auteur.badge.organisation}
      </span>
    )}
    <span>· {dateCourte(date)}</span>
  </p>
);

/** Rappel permanent : la Communauté n'est pas un service d'urgence. */
const BandeauAide: React.FC = () => (
  <aside className="flex gap-3 rounded-2xl border border-[#F5C2D7] bg-[#FCE5EF] p-4 text-sm" aria-label="En cas d’urgence">
    <LifeBuoy className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
    <p>
      Les réponses de la Communauté ne remplacent pas un avis médical. En cas de violence ou de danger : <strong>Bénin 114</strong> (INF, gratuit) ·{' '}
      <strong>Togo 1014</strong> (violences) ou <strong>1011</strong> (enfants). Ne partagez jamais votre nom, numéro ou adresse.
    </p>
  </aside>
);

/** Choix du pseudonyme, demandé à la première publication. */
const ModalePseudonyme: React.FC<{ ouverte: boolean; onFermer: () => void; onChoisi: () => void }> = ({ ouverte, onFermer, onChoisi }) => {
  const [valeur, setValeur] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const valide = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9._-]{3,24}$/.test(valeur);
  return (
    <Modale ouverte={ouverte} onFermer={onFermer} titre="Choisissez un pseudonyme" description="Il remplace votre nom dans la Communauté. Votre identité n’est jamais affichée.">
      <form
        className="space-y-3"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!valide) return setErreur('3 à 24 caractères : lettres, chiffres, point, tiret ou tiret bas, sans espace.');
          setEnvoi(true);
          setErreur(null);
          try {
            await communauteApi.choisirPseudonyme(valeur);
            onChoisi();
          } catch (e) {
            setErreur(messageErreur(e));
          } finally {
            setEnvoi(false);
          }
        }}
      >
        <label className="block text-sm font-bold">
          Pseudonyme
          <input
            value={valeur}
            onChange={(e) => setValeur(e.target.value.trim())}
            maxLength={24}
            autoComplete="off"
            className="mt-1 w-full min-h-[48px] rounded-xl border border-[#E6DFD3] px-3 text-base font-normal"
          />
        </label>
        {erreur && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{erreur}</p>}
        <Bouton type="submit" chargement={envoi} pleineLargeur>Enregistrer et continuer</Bouton>
      </form>
    </Modale>
  );
};

const ModaleSignalement: React.FC<{ cible: { type: 'questions' | 'reponses'; id: string } | null; onFermer: () => void }> = ({ cible, onFermer }) => {
  const [motif, setMotif] = useState<MotifSignalement>('information_dangereuse');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const toast = useToast();
  return (
    <Modale ouverte={!!cible} onFermer={onFermer} titre="Signaler ce message" description="La modération de Care4All examinera votre signalement. Votre identité n’est pas communiquée à l’auteur.">
      <form
        className="space-y-3"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (!cible) return;
          setEnvoi(true);
          setErreur(null);
          try {
            const r = await communauteApi.signaler(cible.type, cible.id, motif);
            toast('succes', r.masque ? 'Merci. Ce message est masqué en attendant la modération.' : 'Merci, votre signalement a été transmis à la modération.');
            onFermer();
          } catch (e) {
            setErreur(messageErreur(e));
          } finally {
            setEnvoi(false);
          }
        }}
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-bold">Motif</legend>
          {MOTIFS_SIGNALEMENT.map((m) => (
            <label key={m} className="flex items-center gap-2 text-sm">
              <input type="radio" name="motif" checked={motif === m} onChange={() => setMotif(m)} /> {LIBELLES_MOTIFS[m]}
            </label>
          ))}
        </fieldset>
        {erreur && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{erreur}</p>}
        <Bouton type="submit" variante="danger" chargement={envoi} pleineLargeur>Envoyer le signalement</Bouton>
      </form>
    </Modale>
  );
};

/** Garde d'action : session requise, puis pseudonyme (demandé si l'API répond PSEUDONYME_REQUIS). */
function useActionCommunaute() {
  const session = useSession();
  const navigate = useNavigate();
  const [enAttente, setEnAttente] = useState<{ action: () => Promise<void>; onErreur: (m: string) => void } | null>(null);
  const connecte = session.statut === 'connecte';
  const executer = async (action: () => Promise<void>, onErreur: (m: string) => void) => {
    if (!connecte) {
      navigate(entreePath('connexion', `${location.pathname}${location.search}`));
      return;
    }
    try {
      await action();
    } catch (e) {
      if (code(e) === 'PSEUDONYME_REQUIS') setEnAttente({ action, onErreur });
      else onErreur(messageErreur(e));
    }
  };
  const modale = (
    <ModalePseudonyme
      ouverte={!!enAttente}
      onFermer={() => setEnAttente(null)}
      onChoisi={() => {
        // Rejoue l'action avec la même gestion d'erreur (ex. coordonnées refusées après le choix du pseudonyme)
        const a = enAttente;
        setEnAttente(null);
        if (a) void executer(a.action, a.onErreur);
      }}
    />
  );
  return { connecte, executer, modale };
}

const FormulaireQuestion: React.FC<{ themeInitial?: ThemeId; onPubliee: (id: string) => void; onAnnuler: () => void }> = ({ themeInitial, onPubliee, onAnnuler }) => {
  const [theme, setTheme] = useState<ThemeId>(themeInitial ?? 'sante-sexuelle');
  const [titre, setTitre] = useState('');
  const [corps, setCorps] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const { executer, modale } = useActionCommunaute();
  const pret = titre.trim().length >= 8 && corps.trim().length >= 10;
  // La modale du pseudonyme contient son propre formulaire : elle est rendue hors de celui-ci (pas de formulaires imbriqués).
  return (
    <>
    <form
      className="space-y-4 rounded-3xl border border-[#E6DFD3] bg-white p-5"
      aria-labelledby="titre-nouvelle-question"
      onSubmit={async (ev) => {
        ev.preventDefault();
        setEnvoi(true);
        setErreur(null);
        await executer(async () => {
          const { id } = await communauteApi.poser({ theme, titre: titre.trim(), corps: corps.trim() });
          onPubliee(id);
        }, setErreur);
        setEnvoi(false);
      }}
    >
      <h2 id="titre-nouvelle-question" className="font-display font-bold text-xl">Poser une question</h2>
      <label className="block text-sm font-bold">
        Thème
        <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeId)} className="mt-1 w-full min-h-[48px] rounded-xl border border-[#E6DFD3] bg-white px-3 text-base font-normal">
          {ORDRE_THEMES.map((t) => <option key={t} value={t}>{THEMES_SANTE[t].label}</option>)}
        </select>
      </label>
      <label className="block text-sm font-bold">
        Votre question (titre)
        <input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={140} className="mt-1 w-full min-h-[48px] rounded-xl border border-[#E6DFD3] px-3 text-base font-normal" />
      </label>
      <label className="block text-sm font-bold">
        Détails
        <textarea value={corps} onChange={(e) => setCorps(e.target.value)} maxLength={3000} rows={5} className="mt-1 w-full rounded-xl border border-[#E6DFD3] p-3 text-base font-normal" />
        <span className="block mt-1 text-[0.8125rem] font-normal text-[#5C5866]">Publiée sous votre pseudonyme. Pas de nom, de numéro, d’e-mail ni de lien.</span>
      </label>
      {erreur && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{erreur}</p>}
      <div className="flex flex-wrap gap-2">
        <Bouton type="submit" chargement={envoi} disabled={!pret}>Publier</Bouton>
        <Bouton type="button" variante="fantome" onClick={onAnnuler}>Annuler</Bouton>
      </div>
    </form>
    {modale}
    </>
  );
};

const FilQuestion: React.FC<{ id: string; onRetour: () => void }> = ({ id, onRetour }) => {
  const [etat, setEtat] = useState<{ etat: 'chargement' } | { etat: 'pret'; q: QuestionDetail } | { etat: 'introuvable' } | { etat: 'erreur' }>({ etat: 'chargement' });
  const [essai, setEssai] = useState(0);
  const [reponse, setReponse] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [signalement, setSignalement] = useState<{ type: 'questions' | 'reponses'; id: string } | null>(null);
  const { connecte, executer, modale } = useActionCommunaute();
  const toast = useToast();

  useEffect(() => {
    let actif = true;
    communauteApi
      .question(id)
      .then((q) => actif && setEtat({ etat: 'pret', q }))
      .catch((e) => actif && setEtat((e as { status?: number }).status === 404 || e instanceof ServiceNonConnecteError ? { etat: 'introuvable' } : { etat: 'erreur' }));
    return () => {
      actif = false;
    };
  }, [id, essai]);

  const supprimer = async (type: 'questions' | 'reponses', cible: string) => {
    if (!window.confirm('Supprimer définitivement ce message ?')) return;
    try {
      if (type === 'questions') {
        await communauteApi.supprimerQuestion(cible);
        toast('succes', 'Votre question a été supprimée.');
        onRetour();
      } else {
        await communauteApi.supprimerReponse(cible);
        setEssai((n) => n + 1);
      }
    } catch (e) {
      toast('erreur', messageErreur(e));
    }
  };

  const actions = (type: 'questions' | 'reponses', cible: string, estAuteur?: true) =>
    estAuteur ? (
      <button type="button" onClick={() => supprimer(type, cible)} className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">
        <Trash2 className="w-4 h-4" aria-hidden="true" /> Supprimer
      </button>
    ) : connecte ? (
      <button type="button" onClick={() => setSignalement({ type, id: cible })} className="inline-flex items-center gap-1 text-sm font-semibold text-[#5C5866] underline underline-offset-4">
        <Flag className="w-4 h-4" aria-hidden="true" /> Signaler
      </button>
    ) : null;

  return (
    <div className="space-y-5">
      <button type="button" onClick={onRetour} className="inline-flex items-center gap-2 text-sm font-bold">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Toutes les questions
      </button>
      {etat.etat === 'chargement' && <SqueletteCarte />}
      {etat.etat === 'introuvable' && <EtatErreur titre="Question introuvable" message="Cette question n’existe pas ou n’est plus visible." />}
      {etat.etat === 'erreur' && <EtatErreur message="La question n’a pas pu être chargée. Vérifiez votre connexion." onReessayer={() => setEssai((n) => n + 1)} />}
      {etat.etat === 'pret' && (
        <>
          <article className="space-y-3 rounded-3xl border border-[#E6DFD3] bg-white p-5">
            <span className="inline-block rounded-full px-3 py-1 text-[0.8125rem] font-bold" style={{ backgroundColor: THEMES_SANTE[etat.q.themeId].fond }}>
              {THEMES_SANTE[etat.q.themeId].court}
            </span>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-[-0.02em] leading-tight">{etat.q.titre}</h1>
            <Auteur auteur={etat.q.auteur} date={etat.q.creeLe} />
            <p className="whitespace-pre-line text-base leading-relaxed">{etat.q.corps}</p>
            {actions('questions', etat.q.id, etat.q.estAuteur)}
          </article>

          <section aria-labelledby="titre-reponses" className="space-y-3">
            <h2 id="titre-reponses" className="font-display font-bold text-lg">
              {etat.q.reponses.length === 0 ? 'Pas encore de réponse' : `${etat.q.reponses.length} réponse${etat.q.reponses.length > 1 ? 's' : ''}`}
            </h2>
            <ul className="space-y-3">
              {etat.q.reponses.map((r) => (
                <li key={r.id} className={`space-y-2 rounded-2xl border p-4 ${r.auteur.badge ? 'border-[#16B5B5] bg-[#F3FBFA]' : 'border-[#E6DFD3] bg-white'}`}>
                  <Auteur auteur={r.auteur} date={r.creeLe} />
                  <p className="whitespace-pre-line leading-relaxed">{r.corps}</p>
                  {actions('reponses', r.id, r.estAuteur)}
                </li>
              ))}
            </ul>
          </section>

          <form
            className="space-y-3 rounded-3xl border border-[#E6DFD3] bg-white p-5"
            onSubmit={async (ev) => {
              ev.preventDefault();
              setEnvoi(true);
              setErreur(null);
              await executer(async () => {
                await communauteApi.repondre(etat.q.id, reponse.trim());
                setReponse('');
                setEssai((n) => n + 1);
              }, setErreur);
              setEnvoi(false);
            }}
          >
            <label className="block text-sm font-bold">
              Votre réponse
              <textarea value={reponse} onChange={(e) => setReponse(e.target.value)} maxLength={3000} rows={4} className="mt-1 w-full rounded-xl border border-[#E6DFD3] p-3 text-base font-normal" />
            </label>
            {erreur && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{erreur}</p>}
            <Bouton type="submit" chargement={envoi} disabled={connecte && reponse.trim().length < 2} icone={<MessageCircle className="w-4 h-4" />}>
              {connecte ? 'Répondre' : 'Se connecter pour répondre'}
            </Bouton>
          </form>
        </>
      )}
      <ModaleSignalement cible={signalement} onFermer={() => setSignalement(null)} />
      {modale}
    </div>
  );
};

export const PwaCommunaute: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const questionId = params.get('question');
  const [theme, setTheme] = useState<ThemeId | 'tous'>('tous');
  const [recherche, setRecherche] = useState('');
  const [numero, setNumero] = useState(1);
  const [essai, setEssai] = useState(0);
  const [ecrire, setEcrire] = useState(false);
  const [etat, setEtat] = useState<{ etat: 'chargement' } | { etat: 'pret'; page: PageResultats<QuestionResume> } | { etat: 'indisponible' } | { etat: 'erreur' }>({ etat: 'chargement' });
  const { connecte } = useActionCommunaute();
  const navigate = useNavigate();

  useEffect(() => {
    if (questionId) return;
    let actif = true;
    const t = setTimeout(() => {
      setEtat({ etat: 'chargement' });
      communauteApi
        .questions({ theme: theme === 'tous' ? undefined : theme, q: recherche, page: numero })
        .then((page) => actif && setEtat({ etat: 'pret', page }))
        .catch((e) => actif && setEtat(e instanceof ServiceNonConnecteError ? { etat: 'indisponible' } : { etat: 'erreur' }));
    }, 250);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [theme, recherche, numero, essai, questionId]);

  const ouvrir = (id: string) => {
    params.set('question', id);
    setParams(params);
  };
  const fermer = () => {
    params.delete('question');
    setParams(params, { replace: true });
    setEssai((n) => n + 1);
  };

  if (questionId) return <FilQuestion id={questionId} onRetour={fermer} />;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#673AB7]">Échanges modérés</p>
        <h1 className="font-display font-extrabold text-[1.875rem] sm:text-4xl tracking-[-0.025em] leading-tight">Communauté</h1>
        <p className="max-w-2xl text-[#5C5866]">Posez vos questions de santé sous pseudonyme. Les professionnels vérifiés sont signalés par un badge.</p>
      </header>
      <BandeauAide />

      {ecrire ? (
        <FormulaireQuestion
          themeInitial={theme === 'tous' ? undefined : theme}
          onAnnuler={() => setEcrire(false)}
          onPubliee={(id) => {
            setEcrire(false);
            ouvrir(id);
          }}
        />
      ) : (
        <Bouton
          icone={<PenLine className="w-4 h-4" />}
          onClick={() => (connecte ? setEcrire(true) : navigate(entreePath('connexion', '/app/communaute')))}
          disabled={etat.etat === 'indisponible'}
        >
          {connecte ? 'Poser une question' : 'Se connecter pour poser une question'}
        </Bouton>
      )}

      <PucesFiltre<ThemeId | 'tous'>
        libelle="Filtrer par thème"
        options={[{ id: 'tous', label: 'Tous' }, ...ORDRE_THEMES.map((t) => ({ id: t, label: THEMES_SANTE[t].court }))]}
        valeur={[theme]}
        onChange={(v) => {
          setTheme(v[0] ?? 'tous');
          setNumero(1);
        }}
      />
      <BarreRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setNumero(1); }} libelle="Rechercher une question" placeholder="Rechercher (ex. dépistage)" />

      {etat.etat === 'chargement' && <div className="grid gap-3"><SqueletteCarte /><SqueletteCarte /></div>}
      {etat.etat === 'indisponible' && (
        <EtatVide titre="Communauté bientôt disponible" message="Les échanges s’afficheront dès que le service Care4All sera connecté." icone={<MessagesSquare className="w-9 h-9 text-[#25232B]" aria-hidden="true" />} teinte="peche" />
      )}
      {etat.etat === 'erreur' && <EtatErreur message="Les questions n’ont pas pu être chargées. Vérifiez votre connexion." onReessayer={() => setEssai((n) => n + 1)} />}
      {etat.etat === 'pret' && etat.page.elements.length === 0 && (
        <EtatVide
          titre="Aucune question pour l’instant"
          message={recherche || theme !== 'tous' ? 'Aucune question ne correspond. Essayez un autre thème ou un autre mot.' : 'Soyez la première personne à poser une question.'}
          icone={<SearchX className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
          teinte="peche"
        />
      )}
      {etat.etat === 'pret' && etat.page.elements.length > 0 && (
        <ul className="grid gap-3" aria-label="Questions de la Communauté">
          {etat.page.elements.map((q) => (
            <li key={q.id}>
              <button type="button" onClick={() => ouvrir(q.id)} className="w-full text-left space-y-2 rounded-2xl border border-[#E6DFD3] bg-white p-4 hover:border-[#673AB7] transition-colors">
                <span className="inline-block rounded-full px-2.5 py-0.5 text-[0.8125rem] font-bold" style={{ backgroundColor: THEMES_SANTE[q.themeId].fond }}>
                  {THEMES_SANTE[q.themeId].court}
                </span>
                <span className="block font-display font-bold text-lg leading-snug">{q.titre}</span>
                <span className="block text-sm text-[#5C5866] line-clamp-2">{q.extrait}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-[#5C5866]">
                  <span className="font-semibold text-[#25232B]">{q.auteur.pseudonyme}</span>· {dateCourte(q.creeLe)} · {q.nbReponses} réponse{q.nbReponses > 1 ? 's' : ''}
                  {q.reponduParProfessionnel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF5F2] px-2 py-0.5 text-[0.8125rem] font-bold text-[#25232B]">
                      <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" /> Réponse d’un professionnel
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {etat.etat === 'pret' && etat.page.pages > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label="Pagination des questions">
          <button type="button" disabled={numero <= 1} onClick={() => setNumero((n) => n - 1)} className="font-bold underline disabled:opacity-40">Précédent</button>
          <span>Page {etat.page.page} / {etat.page.pages}</span>
          <button type="button" disabled={numero >= etat.page.pages} onClick={() => setNumero((n) => n + 1)} className="font-bold underline disabled:opacity-40">Suivant</button>
        </nav>
      )}
    </div>
  );
};
