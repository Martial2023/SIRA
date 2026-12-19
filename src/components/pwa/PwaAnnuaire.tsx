import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Globe, Loader2, Mail, MapPin, Phone, SearchX, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/http';
import { DOMAINES_ANNUAIRE, type ActeurResume, type FicheOrganisation, type PageResultats, type TypeOrganisation } from '../../api/contrats-publics';
import { MODE_APERCU, ServiceNonConnecteError } from '../../lib/auth';
import { theme } from '../../theme/theme';
import { BadgeDemo, BarreRecherche, EtatErreur, EtatVide, SqueletteCarte } from '../ui';

const LIBELLES: Record<TypeOrganisation, string> = { ong: 'ONG', expert: 'Expert de santé', structure: 'Structure sanitaire' };
const FILTRES: { id: TypeOrganisation | 'tous'; label: string }[] = [
  { id: 'tous', label: 'Tout' },
  { id: 'ong', label: 'ONG' },
  { id: 'expert', label: 'Experts' },
  { id: 'structure', label: 'Structures' },
];
const PAYS: { id: string; label: string }[] = [
  { id: '', label: 'Tous les pays' },
  { id: 'Bénin', label: 'Bénin' },
  { id: 'Togo', label: 'Togo' },
];
const dateFr = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Pastille de filtre (même rendu que les filtres existants). */
const Pastille: React.FC<{ actif: boolean; onClick: () => void; children: React.ReactNode }> = ({ actif, onClick, children }) => {
  const p = theme.palette;
  return (
    <button
      type="button"
      aria-pressed={actif}
      onClick={onClick}
      className="px-3.5 py-1.5 text-sm font-bold border rounded-lg"
      style={{ borderColor: actif ? p.primary : p.border, backgroundColor: actif ? p.primary : p.surface, color: actif ? '#FFFFFF' : p.ink }}
    >
      {children}
    </button>
  );
};

/** Mode aperçu uniquement (jamais en version publique ni en intégration) : fiches clairement fictives. */
const DEMO = [
  { name: 'Centre Santé Jeunes Akpakpa [Démo]', kind: 'Structure sanitaire', city: 'Cotonou', phone: '+229 01 00 00 01 (démo)' },
  { name: 'ONG Bouclier Communautaire [Démo]', kind: 'ONG VBG & Prévention', city: 'Abomey-Calavi', phone: '+229 01 00 00 02 (démo)' },
  { name: 'Dr. Mireille Houngbédji [Fictif]', kind: 'Médecin santé publique', city: 'Porto-Novo', phone: 'Consultation sur RDV (démo)' },
];

type Etat =
  | { etat: 'chargement' }
  | { etat: 'pret'; page: PageResultats<ActeurResume> }
  | { etat: 'apercu' }
  | { etat: 'vide-public' }
  | { etat: 'erreur' };

/**
 * Annuaire Santé : organisations APPROUVÉES dont la fiche a été publiée par la modération (NestJS → Neon).
 * Seules les coordonnées publiques saisies par l'organisation et validées sont affichées.
 */
export const PwaAnnuaire: React.FC = () => {
  const p = theme.palette;
  const [type, setType] = useState<TypeOrganisation | 'tous'>('tous');
  const [ville, setVille] = useState('');
  const [nom, setNom] = useState('');
  const [pays, setPays] = useState('');
  const [domaine, setDomaine] = useState('');
  const [numero, setNumero] = useState(1);
  const [essai, setEssai] = useState(0);
  const [etat, setEtat] = useState<Etat>({ etat: 'chargement' });
  const [params, setParams] = useSearchParams();
  const ficheSlug = params.get('fiche');

  useEffect(() => {
    let actif = true;
    const t = setTimeout(() => {
      setEtat({ etat: 'chargement' });
      const q = new URLSearchParams({ limite: '12', page: String(numero) });
      if (type !== 'tous') q.set('type', type);
      if (ville.trim()) q.set('ville', ville.trim());
      if (nom.trim()) q.set('q', nom.trim());
      if (pays) q.set('pays', pays);
      if (domaine) q.set('domaine', domaine);
      apiFetch<PageResultats<ActeurResume>>(`/public/annuaire?${q}`)
        .then((page) => actif && setEtat({ etat: 'pret', page }))
        .catch((e) => actif && setEtat(e instanceof ServiceNonConnecteError ? { etat: MODE_APERCU ? 'apercu' : 'vide-public' } : { etat: 'erreur' }));
    }, 250);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [type, ville, nom, pays, domaine, numero, essai]);

  const ouvrirFiche = (slug: string) => {
    params.set('fiche', slug);
    setParams(params);
  };
  const fermerFiche = () => {
    params.delete('fiche');
    setParams(params, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className={`${theme.styles.card} p-6`}>
        <span className={theme.styles.badge} style={{ backgroundColor: etat.etat === 'apercu' ? p.tintOrange : p.tintTurquoise, color: p.ink }}>
          {etat.etat === 'apercu' ? 'Annuaire Santé • Contacts simulés de démonstration' : 'Annuaire Santé • Acteurs vérifiés et références publiques'}
        </span>
        <h1 className={`mt-2 text-2xl ${theme.styles.sectionTitle}`}>ONG, Experts et Structures sanitaires</h1>

        {etat.etat !== 'apercu' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Type d’acteur">
              {FILTRES.map((f) => (
                <Pastille key={f.id} actif={type === f.id} onClick={() => { setType(f.id); setNumero(1); }}>
                  {f.label}
                </Pastille>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pays">
              {PAYS.map((f) => (
                <Pastille key={f.id || 'tous'} actif={pays === f.id} onClick={() => { setPays(f.id); setNumero(1); }}>
                  {f.label}
                </Pastille>
              ))}
            </div>
            <div className="grid md:grid-cols-3 gap-3">
              <BarreRecherche
                valeur={nom}
                onChange={(v: string) => { setNom(v); setNumero(1); }}
                placeholder="Nom (ex. ABPF)"
                libelle="Rechercher par nom"
              />
              <BarreRecherche
                valeur={ville}
                onChange={(v: string) => { setVille(v); setNumero(1); }}
                placeholder="Ville (ex. Cotonou)"
                libelle="Filtrer par ville"
              />
              <label className="block">
                <span className="sr-only">Filtrer par domaine de santé</span>
                <select
                  value={domaine}
                  onChange={(e) => { setDomaine(e.target.value); setNumero(1); }}
                  className="w-full min-h-[52px] px-4 rounded-2xl border bg-white text-base outline-none focus:border-[#673AB7]"
                  style={{ borderColor: p.border, color: p.ink }}
                >
                  <option value="">Tous les domaines de santé</option>
                  {DOMAINES_ANNUAIRE.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}

        {ficheSlug && <FicheActeur slug={ficheSlug} onFermer={fermerFiche} />}

        <div className="mt-4 grid md:grid-cols-2 gap-4">
          {etat.etat === 'chargement' && (
            <>
              <SqueletteCarte />
              <SqueletteCarte />
            </>
          )}
          {etat.etat === 'apercu' &&
            DEMO.map((entry) => (
              <div key={entry.name} className="p-4 rounded-xl border bg-white space-y-1" style={{ borderColor: p.border }}>
                <div className="text-xs font-bold" style={{ color: p.primary }}>{entry.kind}</div>
                <div className="font-display font-bold text-base">{entry.name}</div>
                <div className="text-xs flex items-center gap-1" style={{ color: p.muted }}>
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {entry.city}
                </div>
                <div className="text-xs flex items-center gap-1 font-semibold">
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" /> {entry.phone}
                </div>
              </div>
            ))}
          {etat.etat === 'pret' &&
            etat.page.elements.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => ouvrirFiche(a.slug)}
                className="text-left p-4 rounded-xl border bg-white space-y-1 hover:opacity-90 transition-opacity"
                style={{ borderColor: p.border }}
              >
                <div className="text-xs font-bold flex items-center justify-between gap-2" style={{ color: p.primary }}>
                  <span>{LIBELLES[a.type]}{a.specialite ? ` • ${a.specialite}` : ''}</span>
                  {a.verifie && (
                    <span className="inline-flex items-center gap-1" style={{ color: p.ink }}>
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Vérifié
                    </span>
                  )}
                  {a.origine === 'reference_publique' && (
                    <span className="inline-flex items-center gap-1" style={{ color: p.muted }}>
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" /> Référence publique
                    </span>
                  )}
                  {a.origine === 'demonstration' && <BadgeDemo />}
                </div>
                <div className="font-display font-bold text-base">{a.nom}</div>
                {(a.ville || a.pays) && (
                  <div className="text-xs flex items-center gap-1" style={{ color: p.muted }}>
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {[a.ville, a.pays].filter(Boolean).join(', ')}
                  </div>
                )}
                {a.accroche && <div className="text-xs" style={{ color: p.muted }}>{a.accroche}</div>}
              </button>
            ))}
        </div>

        {etat.etat === 'pret' && etat.page.elements.length === 0 && (
          <div className="mt-4">
            <EtatVide
              titre="Aucun acteur trouvé"
              message={
                ville || nom || pays || domaine || type !== 'tous'
                  ? 'Aucun acteur ne correspond à ces critères. Essayez un autre nom, pays, domaine, ville ou type.'
                  : 'Les ONG, experts et structures apparaîtront ici dès que leur fiche aura été vérifiée et publiée.'
              }
              icone={<SearchX className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
              teinte="menthe"
            />
          </div>
        )}
        {etat.etat === 'vide-public' && (
          <div className="mt-4">
            <EtatVide
              titre="Annuaire bientôt disponible"
              message="L’annuaire s’affichera dès que le service Care4All sera connecté."
              icone={<SearchX className="w-9 h-9 text-[#25232B]" aria-hidden="true" />}
              teinte="menthe"
            />
          </div>
        )}
        {etat.etat === 'erreur' && (
          <div className="mt-4">
            <EtatErreur message="L’annuaire n’a pas pu être chargé. Vérifiez votre connexion." onReessayer={() => setEssai((n) => n + 1)} />
          </div>
        )}

        {etat.etat === 'pret' && etat.page.pages > 1 && (
          <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination de l’annuaire">
            <button type="button" disabled={numero <= 1} onClick={() => setNumero((n) => n - 1)} className="font-bold underline disabled:opacity-40">
              Précédent
            </button>
            <span style={{ color: p.muted }}>
              Page {etat.page.page} / {etat.page.pages}
            </span>
            <button type="button" disabled={numero >= etat.page.pages} onClick={() => setNumero((n) => n + 1)} className="font-bold underline disabled:opacity-40">
              Suivant
            </button>
          </nav>
        )}
      </div>
    </div>
  );
};

/** Fiche publique d'un acteur : version approuvée par la modération (Studio) ou fiche de référence publique sourcée. */
const FicheActeur: React.FC<{ slug: string; onFermer: () => void }> = ({ slug, onFermer }) => {
  const p = theme.palette;
  const [fiche, setFiche] = useState<FicheOrganisation | 'chargement' | 'introuvable' | 'erreur'>('chargement');
  useEffect(() => {
    let actif = true;
    setFiche('chargement');
    apiFetch<FicheOrganisation>(`/public/organisations/${encodeURIComponent(slug)}`)
      .then((f) => actif && setFiche(f))
      .catch((e) => actif && setFiche((e as { status?: number }).status === 404 || e instanceof ServiceNonConnecteError ? 'introuvable' : 'erreur'));
    return () => {
      actif = false;
    };
  }, [slug]);

  return (
    <section className="mt-4 p-5 rounded-2xl border space-y-3" style={{ borderColor: p.primary, backgroundColor: p.tintViolet }} aria-live="polite">
      <div className="flex justify-end">
        <button type="button" onClick={onFermer} className="text-xs font-bold underline">Fermer la fiche</button>
      </div>
      {fiche === 'chargement' && (
        <p className="text-sm inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Chargement de la fiche…</p>
      )}
      {fiche === 'introuvable' && <p className="text-sm">Cette fiche n’est pas (ou plus) publiée sur Care4All.</p>}
      {fiche === 'erreur' && <p className="text-sm" role="alert">La fiche n’a pas pu être chargée. Réessayez dans un instant.</p>}
      {typeof fiche === 'object' && (
        <>
          <div>
            <div className="text-xs font-bold" style={{ color: p.primary }}>
              {LIBELLES[fiche.type]}
              {fiche.verifie ? ' • Vérifié par Care4All' : ''}
              {fiche.origine === 'reference_publique' ? ' • Fiche de référence publique' : ''}
            </div>
            {fiche.origine === 'demonstration' && <BadgeDemo />}
            <h2 className="font-display font-bold text-xl">{fiche.nom}</h2>
            {fiche.accroche && <p className="text-sm" style={{ color: p.muted }}>{fiche.accroche}</p>}
          </div>
          {fiche.origine === 'demonstration' && (
            <div className="text-xs p-3 rounded-xl border space-y-1" style={{ borderColor: '#F5C2D7', backgroundColor: '#FCE5EF' }} role="note">
              <p>
                <strong>Exemple fictif de démonstration.</strong> Cette fiche a été inventée pour tester Care4All : ce professionnel ou
                cette structure n’existe pas. Ne cherchez pas à le contacter ni à vous y rendre.
              </p>
            </div>
          )}
          {fiche.origine === 'reference_publique' && (
            <div className="text-xs p-3 rounded-xl border bg-white space-y-1" style={{ borderColor: p.border }} role="note">
              <p>
                Informations issues du site officiel de l’organisation{fiche.source ? `, vérifiées le ${dateFr(fiche.source.verifieeLe)}` : ''}.
                Cette organisation n’est pas partenaire de Care4All et ne gère pas cette fiche.
              </p>
              {fiche.source && (
                <a href={fiche.source.url} target="_blank" rel="noopener noreferrer" className="underline font-semibold">
                  Consulter la source officielle <ExternalLink className="inline w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
          {fiche.presentation.description && <p className="text-sm whitespace-pre-line">{fiche.presentation.description}</p>}
          {fiche.domaines.length > 0 && <p className="text-xs"><strong>Domaines :</strong> {fiche.domaines.join(' • ')}</p>}
          {fiche.presentation.mission && <p className="text-xs"><strong>Mission :</strong> {fiche.presentation.mission}</p>}
          {fiche.services.length > 0 && <p className="text-xs"><strong>Services :</strong> {fiche.services.join(' • ')}</p>}
          <p className="text-xs flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {[fiche.adresse, fiche.ville, fiche.pays].filter(Boolean).join(', ')}
          </p>
          {fiche.zonesAction.length > 0 && <p className="text-xs"><strong>Zones d’intervention :</strong> {fiche.zonesAction.join(' • ')}</p>}
          <ul className="text-xs space-y-1">
            {fiche.contacts.telephone && <li className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" aria-hidden="true" /> {fiche.contacts.telephone}</li>}
            {fiche.contacts.email && <li className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" aria-hidden="true" /> {fiche.contacts.email}</li>}
            {fiche.contacts.siteWeb && (
              <li className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <a href={fiche.contacts.siteWeb} target="_blank" rel="noopener noreferrer" className="underline">Site officiel <ExternalLink className="inline w-3 h-3" aria-hidden="true" /></a>
              </li>
            )}
            {!fiche.contacts.telephone && !fiche.contacts.email && !fiche.contacts.siteWeb && <li style={{ color: p.muted }}>Aucun contact public renseigné.</li>}
          </ul>
          {fiche.campagnes.length > 0 && (
            <div className="text-xs">
              <strong>Prochaines campagnes :</strong>
              <ul className="mt-1 space-y-1">
                {fiche.campagnes.map((c) => (
                  <li key={c.id}>
                    <Link className="underline" to={`/app/campagnes?campagne=${encodeURIComponent(c.slug)}`}>{c.titre}</Link> — {c.ville}, {new Date(c.debut).toLocaleDateString('fr-FR')}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
};
