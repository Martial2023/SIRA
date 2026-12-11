import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Loader2, Mail, MapPin, Phone, SearchX, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/http';
import type { ActeurResume, FicheOrganisation, PageResultats, TypeOrganisation } from '../../api/contrats-publics';
import { MODE_APERCU, ServiceNonConnecteError } from '../../lib/auth';
import { theme } from '../../theme/theme';
import { BarreRecherche, EtatErreur, EtatVide, SqueletteCarte } from '../ui';

const LIBELLES: Record<TypeOrganisation, string> = { ong: 'ONG', expert: 'Expert de santé', structure: 'Structure sanitaire' };
const FILTRES: { id: TypeOrganisation | 'tous'; label: string }[] = [
  { id: 'tous', label: 'Tout' },
  { id: 'ong', label: 'ONG' },
  { id: 'expert', label: 'Experts' },
  { id: 'structure', label: 'Structures' },
];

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
      apiFetch<PageResultats<ActeurResume>>(`/public/annuaire?${q}`)
        .then((page) => actif && setEtat({ etat: 'pret', page }))
        .catch((e) => actif && setEtat(e instanceof ServiceNonConnecteError ? { etat: MODE_APERCU ? 'apercu' : 'vide-public' } : { etat: 'erreur' }));
    }, 250);
    return () => {
      actif = false;
      clearTimeout(t);
    };
  }, [type, ville, numero, essai]);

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
          {etat.etat === 'apercu' ? 'Annuaire Santé • Contacts simulés de démonstration' : 'Annuaire Santé • Acteurs vérifiés par Care4All'}
        </span>
        <h1 className={`mt-2 text-2xl ${theme.styles.sectionTitle}`}>ONG, Experts et Structures sanitaires</h1>

        {etat.etat !== 'apercu' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Type d’acteur">
              {FILTRES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={type === f.id}
                  onClick={() => {
                    setType(f.id);
                    setNumero(1);
                  }}
                  className="px-3.5 py-1.5 text-sm font-bold border rounded-lg"
                  style={{ borderColor: type === f.id ? p.primary : p.border, backgroundColor: type === f.id ? p.primary : p.surface, color: type === f.id ? '#FFFFFF' : p.ink }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <BarreRecherche
              valeur={ville}
              onChange={(v: string) => {
                setVille(v);
                setNumero(1);
              }}
              placeholder="Ville (ex. Cotonou)"
              libelle="Filtrer par ville"
            />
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
                </div>
                <div className="font-display font-bold text-base">{a.nom}</div>
                {a.ville && (
                  <div className="text-xs flex items-center gap-1" style={{ color: p.muted }}>
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {a.ville}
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
                ville || type !== 'tous'
                  ? 'Aucun acteur vérifié ne correspond à ces critères. Essayez une autre ville ou un autre type.'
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

/** Fiche publique d'un acteur (version approuvée par la modération). */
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
            <div className="text-xs font-bold" style={{ color: p.primary }}>{LIBELLES[fiche.type]}{fiche.verifie ? ' • Vérifié par Care4All' : ''}</div>
            <h2 className="font-display font-bold text-xl">{fiche.nom}</h2>
            {fiche.accroche && <p className="text-sm" style={{ color: p.muted }}>{fiche.accroche}</p>}
          </div>
          {fiche.presentation.description && <p className="text-sm whitespace-pre-line">{fiche.presentation.description}</p>}
          {fiche.domaines.length > 0 && <p className="text-xs"><strong>Domaines :</strong> {fiche.domaines.join(' • ')}</p>}
          {fiche.services.length > 0 && <p className="text-xs"><strong>Services :</strong> {fiche.services.join(' • ')}</p>}
          <p className="text-xs flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {[fiche.adresse, fiche.ville, fiche.pays].filter(Boolean).join(', ')}
            {fiche.zonesAction.length > 0 && ` — zones d’action : ${fiche.zonesAction.join(', ')}`}
          </p>
          <ul className="text-xs space-y-1">
            {fiche.contacts.telephone && <li className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" aria-hidden="true" /> {fiche.contacts.telephone}</li>}
            {fiche.contacts.email && <li className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" aria-hidden="true" /> {fiche.contacts.email}</li>}
            {fiche.contacts.siteWeb && (
              <li className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <a href={fiche.contacts.siteWeb} target="_blank" rel="noopener noreferrer" className="underline">Site web <ExternalLink className="inline w-3 h-3" aria-hidden="true" /></a>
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
