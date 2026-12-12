import React, { useCallback, useEffect, useState } from 'react';
import { authApi, type UtilisateurConnecte } from '../api/auth';
import { ApiError, EVENEMENT_SESSION_PERDUE } from '../api/http';
import { ServiceNonConnecteError } from '../lib/auth';
import { LIBELLES_MOTIFS, type MotifSignalement } from '../api/contrats-communaute';
import {
  adminApi,
  type CampagneModeration,
  type ContenuRedaction,
  type DecisionOrganisation,
  type MessageModeration,
  type OrganisationModeration,
  type PageModeration,
  type ReferencePublique,
  type StatutContenu,
  type StatutVerification,
} from './api';

/**
 * Console d’administration Care4All : application séparée (entrée `admin/index.html`), absente de la version publique,
 * sans lien depuis la Vitrine, la PWA ou le Studio. Accès : session NestJS + rôle global vérifié par l’API à chaque appel.
 */

type Role = 'moderateur' | 'administrateur' | 'relecteur_sante';
const ROLES_ADMIN: Role[] = ['moderateur', 'administrateur', 'relecteur_sante'];
type Onglet = 'organisations' | 'pages' | 'campagnes' | 'contenus' | 'communaute' | 'references';
const ONGLETS: { id: Onglet; label: string; roles: Role[] }[] = [
  { id: 'organisations', label: 'Candidatures', roles: ['moderateur', 'administrateur'] },
  { id: 'pages', label: 'Pages', roles: ['moderateur', 'administrateur'] },
  { id: 'campagnes', label: 'Campagnes', roles: ['moderateur', 'administrateur'] },
  { id: 'contenus', label: 'Contenus santé', roles: ['moderateur', 'administrateur', 'relecteur_sante'] },
  { id: 'communaute', label: 'Communauté', roles: ['moderateur', 'administrateur'] },
  { id: 'references', label: 'Références publiques', roles: ['moderateur', 'administrateur'] },
];

const rolesDe = (u: UtilisateurConnecte) => (u.roles as string[]).filter((r): r is Role => (ROLES_ADMIN as string[]).includes(r));
const date = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const erreurTexte = (e: unknown) => (e instanceof ApiError ? `${e.status} · ${e.message}` : e instanceof ServiceNonConnecteError ? 'API non connectée (VITE_API_URL absent).' : 'Erreur réseau.');

const btn = 'inline-flex items-center min-h-[2.25rem] px-3 rounded-lg text-sm font-semibold border disabled:opacity-50';
const BTN = {
  ok: `${btn} bg-[#0F766E] border-[#0F766E] text-white`,
  ko: `${btn} bg-white border-[#B3261E] text-[#B3261E]`,
  neutre: `${btn} bg-white border-[#CFC8BC] text-[#25232B]`,
};

/* ------------------------------------------------------------------ Session */

type EtatSession = { e: 'verification' } | { e: 'anonyme' } | { e: 'connecte'; u: UtilisateurConnecte; roles: Role[] } | { e: 'indisponible'; message: string };

export const AdminApp: React.FC = () => {
  const [session, setSession] = useState<EtatSession>({ e: 'verification' });
  const verifier = useCallback(async () => {
    try {
      const u = await authApi.moi();
      setSession({ e: 'connecte', u, roles: rolesDe(u) });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setSession({ e: 'anonyme' });
      else setSession({ e: 'indisponible', message: erreurTexte(e) });
    }
  }, []);
  useEffect(() => {
    void verifier();
    const perdu = () => setSession({ e: 'anonyme' });
    window.addEventListener(EVENEMENT_SESSION_PERDUE, perdu);
    return () => window.removeEventListener(EVENEMENT_SESSION_PERDUE, perdu);
  }, [verifier]);

  return (
    <div className="min-h-screen bg-[#F6F3EE] text-[#25232B]">
      <header className="border-b border-[#E6DFD3] bg-[#25232B] text-white">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="font-display font-extrabold">Care4All · Console d’administration</p>
          {session.e === 'connecte' && (
            <div className="flex items-center gap-3 text-sm">
              <span>
                {session.u.prenom} {session.u.nom} · {session.roles.join(', ') || 'aucun rôle'}
              </span>
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={async () => {
                  await authApi.deconnexion().catch(() => undefined);
                  setSession({ e: 'anonyme' });
                }}
              >
                Se déconnecter
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {session.e === 'verification' && <p>Vérification de la session…</p>}
        {session.e === 'indisponible' && (
          <div role="alert" className="space-y-3">
            <p className="font-semibold">Service indisponible : {session.message}</p>
            <button type="button" className={BTN.neutre} onClick={verifier}>Réessayer</button>
          </div>
        )}
        {session.e === 'anonyme' && <Connexion onConnecte={verifier} />}
        {session.e === 'connecte' && session.roles.length === 0 && (
          <div role="alert" className="max-w-lg space-y-2">
            <h1 className="font-display font-bold text-2xl">Accès refusé</h1>
            <p>Ce compte n’a pas de rôle de modération, d’administration ou de relecture médicale.</p>
          </div>
        )}
        {session.e === 'connecte' && session.roles.length > 0 && <Console roles={session.roles} />}
      </main>
    </div>
  );
};

const Connexion: React.FC<{ onConnecte: () => void }> = ({ onConnecte }) => {
  const [email, setEmail] = useState('');
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  return (
    <form
      className="mx-auto max-w-sm space-y-4 rounded-2xl border border-[#E6DFD3] bg-white p-6"
      onSubmit={async (ev) => {
        ev.preventDefault();
        setEnvoi(true);
        setErreur(null);
        try {
          await authApi.connexion(email.trim(), mdp);
          onConnecte();
        } catch (e) {
          setErreur(e instanceof ApiError && (e.status === 401 || e.status === 400) ? 'Identifiants incorrects.' : erreurTexte(e));
        } finally {
          setEnvoi(false);
        }
      }}
    >
      <h1 className="font-display font-bold text-2xl">Connexion</h1>
      <label className="block text-sm font-bold">
        E-mail
        <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full min-h-[44px] rounded-lg border border-[#CFC8BC] px-3 font-normal" />
      </label>
      <label className="block text-sm font-bold">
        Mot de passe
        <input type="password" required autoComplete="current-password" value={mdp} onChange={(e) => setMdp(e.target.value)} className="mt-1 w-full min-h-[44px] rounded-lg border border-[#CFC8BC] px-3 font-normal" />
      </label>
      {erreur && <p role="alert" className="text-sm font-semibold text-[#B3261E]">{erreur}</p>}
      <button type="submit" disabled={envoi} className={`${BTN.ok} w-full justify-center`}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
    </form>
  );
};

/* ------------------------------------------------------------------ Console */

const Console: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const visibles = ONGLETS.filter((o) => o.roles.some((r) => roles.includes(r)));
  const [onglet, setOnglet] = useState<Onglet>(visibles[0].id);
  return (
    <div className="space-y-5">
      <nav role="tablist" aria-label="Sections" className="flex flex-wrap gap-2">
        {visibles.map((o) => (
          <button
            key={o.id}
            role="tab"
            type="button"
            aria-selected={onglet === o.id}
            onClick={() => setOnglet(o.id)}
            className={`px-4 min-h-[2.5rem] rounded-full border text-sm font-bold ${onglet === o.id ? 'bg-[#673AB7] border-[#673AB7] text-white' : 'bg-white border-[#E6DFD3]'}`}
          >
            {o.label}
          </button>
        ))}
      </nav>
      <section role="tabpanel">
        {onglet === 'organisations' && <Organisations />}
        {onglet === 'pages' && <Pages />}
        {onglet === 'campagnes' && <Campagnes />}
        {onglet === 'contenus' && <Contenus roles={roles} />}
        {onglet === 'communaute' && <Communaute />}
        {onglet === 'references' && <References />}
      </section>
    </div>
  );
};

/** Chargement + rechargement d'une liste ; les décisions rechargent la liste après succès. */
function useListe<T>(charger: () => Promise<T>, deps: unknown[]) {
  const [etat, setEtat] = useState<{ e: 'chargement' } | { e: 'pret'; d: T } | { e: 'erreur'; m: string }>({ e: 'chargement' });
  const [n, setN] = useState(0);
  useEffect(() => {
    let actif = true;
    setEtat({ e: 'chargement' });
    charger()
      .then((d) => actif && setEtat({ e: 'pret', d }))
      .catch((e) => actif && setEtat({ e: 'erreur', m: erreurTexte(e) }));
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { etat, recharger: () => setN((x) => x + 1) };
}

/** Exécute une décision, affiche l'erreur éventuelle, recharge en cas de succès. */
function useDecision(recharger: () => void) {
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const decider = async (cle: string, action: () => Promise<unknown>) => {
    setEnCours(cle);
    setErreur(null);
    try {
      await action();
      recharger();
    } catch (e) {
      setErreur(erreurTexte(e));
    } finally {
      setEnCours(null);
    }
  };
  return { enCours, erreur, decider };
}

const Etat: React.FC<{ etat: { e: string; m?: string }; vide: boolean; texteVide: string }> = ({ etat, vide, texteVide }) =>
  etat.e === 'chargement' ? <p>Chargement…</p> : etat.e === 'erreur' ? <p role="alert" className="font-semibold text-[#B3261E]">{etat.m}</p> : vide ? <p className="text-[#5C5866]">{texteVide}</p> : null;

const Filtre = <T extends string>({ valeur, options, onChange, libelle }: { valeur: T; options: [T, string][]; onChange: (v: T) => void; libelle: string }) => (
  <label className="inline-flex items-center gap-2 text-sm font-bold">
    {libelle}
    <select value={valeur} onChange={(e) => onChange(e.target.value as T)} className="min-h-[2.25rem] rounded-lg border border-[#CFC8BC] bg-white px-2 font-normal">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </label>
);

const Carte: React.FC<{ children: React.ReactNode }> = ({ children }) => <li className="space-y-2 rounded-2xl border border-[#E6DFD3] bg-white p-4">{children}</li>;
const ErreurDecision: React.FC<{ m: string | null }> = ({ m }) => (m ? <p role="alert" className="font-semibold text-[#B3261E]">{m}</p> : null);
const demanderNote = (question: string) => window.prompt(question)?.trim() || undefined;

const STATUTS_CONTENU: [StatutContenu, string][] = [['soumis', 'Soumis'], ['publie', 'Publiés'], ['refuse', 'Refusés'], ['archive', 'Archivés'], ['brouillon', 'Brouillons'], ['approuve', 'Relus (non publiés)']];

/* ------------------------------------------------------------------ Candidatures */

const Organisations: React.FC = () => {
  const [statut, setStatut] = useState<StatutVerification | ''>('soumis');
  const { etat, recharger } = useListe(() => adminApi.organisations(statut || undefined), [statut]);
  const { enCours, erreur, decider } = useDecision(recharger);
  const liste = etat.e === 'pret' ? etat.d : [];
  const action = (o: OrganisationModeration, s: DecisionOrganisation, libelle: string, style: string, note = false) => (
    <button type="button" disabled={enCours === o.id || o.statutVerification === s} className={style} onClick={() => decider(o.id, () => adminApi.deciderOrganisation(o.id, s, note ? demanderNote(`Note pour « ${o.nom} » (visible par l’organisation)`) : undefined))}>
      {libelle}
    </button>
  );
  return (
    <div className="space-y-4">
      <Filtre libelle="Statut" valeur={statut} onChange={setStatut} options={[['soumis', 'Soumises'], ['en_verification', 'En vérification'], ['complement_demande', 'Complément demandé'], ['approuve', 'Approuvées'], ['refuse', 'Refusées'], ['suspendu', 'Suspendues'], ['', 'Toutes']]} />
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Aucune organisation pour ce statut." />
      <ul className="grid gap-3">
        {liste.map((o) => (
          <Carte key={o.id}>
            <p className="font-bold text-lg">{o.nom} <span className="text-sm font-normal text-[#5C5866]">· {o.type} · {o.statutVerification} · déposée le {date(o.creeLe)}</span></p>
            {o.adhesions[0] && (
              <p className="text-sm">
                Responsable : {o.adhesions[0].utilisateur.prenom} {o.adhesions[0].utilisateur.nom} · {o.adhesions[0].utilisateur.email} {o.adhesions[0].utilisateur.emailVerifie ? '(e-mail vérifié)' : '(e-mail non vérifié)'}
              </p>
            )}
            {o.dossierCandidature && (
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">Dossier de candidature</summary>
                <dl className="mt-2 grid sm:grid-cols-[12rem_1fr] gap-x-3 gap-y-1">
                  {Object.entries(o.dossierCandidature).map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt className="font-semibold">{k}</dt>
                      <dd className="break-words">{typeof v === 'string' ? v : JSON.stringify(v)}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              </details>
            )}
            {o.justificatifs.length > 0 && (
              <ul className="text-sm list-disc pl-5">
                {o.justificatifs.map((j) => (
                  <li key={j.id}>
                    <a className="underline" href={adminApi.lienJustificatif(o.id, j.id)} download>{j.nomFichier}</a> ({Math.round(j.taille / 1024)} Ko)
                  </li>
                ))}
              </ul>
            )}
            {o.noteModeration && <p className="text-sm">Note : {o.noteModeration}</p>}
            <div className="flex flex-wrap gap-2">
              {action(o, 'approuve', 'Approuver', BTN.ok)}
              {action(o, 'complement_demande', 'Demander un complément', BTN.neutre, true)}
              {action(o, 'refuse', 'Refuser', BTN.ko, true)}
              {action(o, 'suspendu', 'Suspendre', BTN.ko, true)}
            </div>
          </Carte>
        ))}
      </ul>
    </div>
  );
};

/* ------------------------------------------------------------------ Pages et campagnes */

const Pages: React.FC = () => {
  const [statut, setStatut] = useState<StatutContenu>('soumis');
  const { etat, recharger } = useListe(() => adminApi.pages(statut), [statut]);
  const { enCours, erreur, decider } = useDecision(recharger);
  const liste: PageModeration[] = etat.e === 'pret' ? etat.d : [];
  return (
    <div className="space-y-4">
      <Filtre libelle="Statut" valeur={statut} onChange={setStatut} options={STATUTS_CONTENU} />
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Aucune page pour ce statut." />
      <ul className="grid gap-3">
        {liste.map((p) => (
          <Carte key={p.organisationId}>
            <p className="font-bold text-lg">{p.organisation.nom} <span className="text-sm font-normal text-[#5C5866]">· organisation {p.organisation.statutVerification} · mise à jour le {date(p.misAJourLe)}</span></p>
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">Contenu proposé</summary>
              <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-[#F6F3EE] p-3 text-[0.8125rem]">{JSON.stringify(p.contenu, null, 2)}</pre>
            </details>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN.ok} disabled={enCours === p.organisationId || p.statut !== 'soumis'} onClick={() => decider(p.organisationId, () => adminApi.deciderPage(p.organisationId, 'publie'))}>Publier</button>
              <button type="button" className={BTN.ko} disabled={enCours === p.organisationId} onClick={() => decider(p.organisationId, () => adminApi.deciderPage(p.organisationId, 'refuse', demanderNote('Motif du refus (visible par l’organisation)')))}>Refuser</button>
              <button type="button" className={BTN.neutre} disabled={enCours === p.organisationId} onClick={() => decider(p.organisationId, () => adminApi.deciderPage(p.organisationId, 'archive'))}>Archiver</button>
            </div>
          </Carte>
        ))}
      </ul>
    </div>
  );
};

const Campagnes: React.FC = () => {
  const [statut, setStatut] = useState<StatutContenu>('soumis');
  const { etat, recharger } = useListe(() => adminApi.campagnes(statut), [statut]);
  const { enCours, erreur, decider } = useDecision(recharger);
  const liste: CampagneModeration[] = etat.e === 'pret' ? etat.d : [];
  return (
    <div className="space-y-4">
      <Filtre libelle="Statut" valeur={statut} onChange={setStatut} options={STATUTS_CONTENU} />
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Aucune campagne pour ce statut." />
      <ul className="grid gap-3">
        {liste.map((c) => (
          <Carte key={c.id}>
            <p className="font-bold text-lg">{c.titre}</p>
            <p className="text-sm text-[#5C5866]">{c.organisation.nom} (organisation {c.organisation.statutVerification}) · {c.ville}, {c.lieu} · du {date(c.debut)} au {date(c.fin)}</p>
            <p className="text-sm whitespace-pre-line">{c.description}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN.ok} disabled={enCours === c.id || c.statut !== 'soumis'} onClick={() => decider(c.id, () => adminApi.deciderCampagne(c.id, 'publie'))}>Publier</button>
              <button type="button" className={BTN.ko} disabled={enCours === c.id} onClick={() => decider(c.id, () => adminApi.deciderCampagne(c.id, 'refuse', demanderNote('Motif du refus (visible par l’organisation)')))}>Refuser</button>
              <button type="button" className={BTN.neutre} disabled={enCours === c.id} onClick={() => decider(c.id, () => adminApi.deciderCampagne(c.id, 'archive'))}>Archiver</button>
            </div>
          </Carte>
        ))}
      </ul>
    </div>
  );
};

/* ------------------------------------------------------------------ Contenus santé */

const Contenus: React.FC<{ roles: Role[] }> = ({ roles }) => {
  const relecteur = roles.includes('relecteur_sante');
  const editeur = roles.includes('moderateur') || roles.includes('administrateur');
  const [statut, setStatut] = useState<StatutContenu | 'phase_test'>(relecteur ? 'phase_test' : 'soumis');
  const { etat, recharger } = useListe(() => adminApi.contenus(statut === 'phase_test' ? 'publie' : statut), [statut]);
  const { enCours, erreur, decider } = useDecision(recharger);
  const tous: ContenuRedaction[] = etat.e === 'pret' ? etat.d : [];
  const liste = statut === 'phase_test' ? tous.filter((c) => c.phaseTest && !c.reluLe) : tous;
  const relire = (c: ContenuRedaction, avis: 'valide' | 'corrections') => {
    const fonction = window.prompt('Votre fonction (affichée avec la relecture), ex. « Médecin, CHU de Cotonou »')?.trim();
    if (!fonction) return;
    const note = avis === 'corrections' ? demanderNote('Corrections demandées') : undefined;
    void decider(c.id, () => adminApi.relireContenu(c.id, avis, fonction, note));
  };
  return (
    <div className="space-y-4">
      <Filtre libelle="Afficher" valeur={statut} onChange={setStatut} options={[['phase_test', 'Publiés en phase de test (à relire)'], ...STATUTS_CONTENU]} />
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Aucun contenu pour ce filtre." />
      <ul className="grid gap-3">
        {liste.map((c) => {
          const aRelire = c.statut === 'soumis' || (c.statut === 'publie' && c.phaseTest && !c.reluLe);
          return (
            <Carte key={c.id}>
              <p className="font-bold text-lg">{c.titre}</p>
              <p className="text-sm text-[#5C5866]">
                {c.type} · {c.theme} · {c.statut}
                {c.phaseTest ? ' · phase de test, relecture médicale en attente' : ''}
                {c.reluLe ? ` · relu par ${c.relecteurNom} le ${date(c.reluLe)}` : ''}
              </p>
              <p className="text-sm">{c.resume}</p>
              {c.sources.length > 0 && (
                <ul className="text-sm list-disc pl-5">
                  {c.sources.map((s, i) => (
                    <li key={i}>{s.url ? <a className="underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.titre}</a> : s.titre} — {s.editeur}</li>
                  ))}
                </ul>
              )}
              {c.noteModeration && <p className="text-sm">Note : {c.noteModeration}</p>}
              <div className="flex flex-wrap gap-2">
                {relecteur && aRelire && (
                  <>
                    <button type="button" className={BTN.ok} disabled={enCours === c.id} onClick={() => relire(c, 'valide')}>Valider (relecture médicale)</button>
                    <button type="button" className={BTN.ko} disabled={enCours === c.id} onClick={() => relire(c, 'corrections')}>Demander des corrections</button>
                  </>
                )}
                {editeur && (c.statut === 'brouillon' || c.statut === 'refuse') && (
                  <button type="button" className={BTN.neutre} disabled={enCours === c.id} onClick={() => decider(c.id, () => adminApi.soumettreContenu(c.id))}>Envoyer en relecture</button>
                )}
                {editeur && c.statut === 'approuve' && (
                  <button type="button" className={BTN.ok} disabled={enCours === c.id} onClick={() => decider(c.id, () => adminApi.publierContenu(c.id, 'publie'))}>Publier</button>
                )}
                {editeur && c.statut === 'publie' && (
                  <button type="button" className={BTN.ko} disabled={enCours === c.id} onClick={() => decider(c.id, () => adminApi.publierContenu(c.id, 'archive'))}>Archiver (retirer du public)</button>
                )}
              </div>
            </Carte>
          );
        })}
      </ul>
    </div>
  );
};

/* ------------------------------------------------------------------ Communauté */

const Communaute: React.FC = () => {
  const [filtre, setFiltre] = useState<'a_traiter' | 'masques' | 'recents'>('a_traiter');
  const { etat, recharger } = useListe(() => adminApi.communaute(filtre), [filtre]);
  const { enCours, erreur, decider } = useDecision(recharger);
  const liste: MessageModeration[] = etat.e === 'pret' ? [...etat.d.questions, ...etat.d.reponses].sort((a, b) => b.creeLe.localeCompare(a.creeLe)) : [];
  return (
    <div className="space-y-4">
      <Filtre libelle="Afficher" valeur={filtre} onChange={setFiltre} options={[['a_traiter', 'Signalés à traiter'], ['masques', 'Masqués'], ['recents', 'Récents']]} />
      <p className="text-sm text-[#5C5866]">Seul le pseudonyme est visible : la décision porte sur le contenu, pas sur la personne.</p>
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Rien à examiner." />
      <ul className="grid gap-3">
        {liste.map((m) => (
          <Carte key={m.id}>
            <p className="text-sm text-[#5C5866]">
              {m.type === 'question' ? 'Question' : `Réponse à « ${m.question?.titre} »`} · {m.pseudonyme} · {date(m.creeLe)} · {m.statut}
              {m.masqueAutomatiquement ? ' (masquée automatiquement)' : ''}
            </p>
            {m.titre && <p className="font-bold text-lg">{m.titre}</p>}
            <p className="whitespace-pre-line">{m.corps}</p>
            {m.signalements.length > 0 && (
              <ul className="text-sm list-disc pl-5">
                {m.signalements.map((s, i) => (
                  <li key={i}>{LIBELLES_MOTIFS[s.motif as MotifSignalement] ?? s.motif}{s.detail ? ` — ${s.detail}` : ''} ({date(s.creeLe)})</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN.ok} disabled={enCours === m.id} onClick={() => decider(m.id, () => adminApi.deciderMessage(m.type, m.id, 'publie'))}>{m.statut === 'masque' ? 'Rétablir' : 'Conserver (clore les signalements)'}</button>
              <button type="button" className={BTN.ko} disabled={enCours === m.id} onClick={() => decider(m.id, () => adminApi.deciderMessage(m.type, m.id, 'masque', demanderNote('Note interne (facultative)')))}>Masquer</button>
            </div>
          </Carte>
        ))}
      </ul>
    </div>
  );
};

/* ------------------------------------------------------------------ Références publiques */

const References: React.FC = () => {
  const { etat, recharger } = useListe(() => adminApi.references(), []);
  const { enCours, erreur, decider } = useDecision(recharger);
  const liste: ReferencePublique[] = etat.e === 'pret' ? etat.d : [];
  return (
    <div className="space-y-4">
      <p className="text-sm text-[#5C5866]">Fiches rédigées par Care4All à partir de sources publiques. Elles ne sont jamais présentées comme partenaires.</p>
      <ErreurDecision m={erreur} />
      <Etat etat={etat} vide={!liste.length} texteVide="Aucune fiche de référence." />
      <ul className="grid gap-3 md:grid-cols-2">
        {liste.map((r) => (
          <Carte key={r.id}>
            <p className="font-bold">{r.nom}</p>
            <p className="text-sm text-[#5C5866]">
              {r.type} · {[r.ville, r.pays].filter(Boolean).join(', ')} · source vérifiée le {date(r.sourceVerifieeLe)}
            </p>
            {r.sourceUrl && <a className="text-sm underline break-all" href={r.sourceUrl} target="_blank" rel="noopener noreferrer">{r.sourceUrl}</a>}
            <Filtre
              libelle="Statut éditorial"
              valeur={r.statutEditorial}
              onChange={(v) => decider(r.id, () => adminApi.statutReference(r.id, v))}
              options={[['a_verifier', 'À vérifier'], ['verifie', 'Vérifiée (non publiée)'], ['publie', 'Publiée'], ['retire', 'Retirée']]}
            />
            {enCours === r.id && <p className="text-sm">Enregistrement…</p>}
          </Carte>
        ))}
      </ul>
    </div>
  );
};
