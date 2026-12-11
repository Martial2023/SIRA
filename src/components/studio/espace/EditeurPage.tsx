import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CircleDot, Eye, ImagePlus, Save, Send, Trash2 } from 'lucide-react';
import { studioApi } from '../../../api/studio/client';
import { COULEURS_ACCENT, CouleurAccent, contenuVide, Media, OrganisationPublique, PageOrganisationContenu } from '../../../api/studio/contrats';
import { ServiceNonConnecteError } from '../../../lib/auth';
import { API_URL, ApiError } from '../../../api/http';
import { Field, ServiceNotice, SubmitButton } from '../../forms/Field';
import { OrganisationPublicPage } from '../OrganisationPublicPage';
import { ApercuModal, BasculeFormat, CadreApercu, FormatApercu } from './ApercuModal';
import { motionTokens, theme } from '../../../theme/theme';

const p = theme.palette;
const { ease } = motionTokens;

const ONGLETS = [
  { id: 'identite', label: 'Identité' },
  { id: 'presentation', label: 'Présentation' },
  { id: 'localisation', label: 'Localisation' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'galerie', label: 'Galerie' },
] as const;
type OngletId = (typeof ONGLETS)[number]['id'];

const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const TAILLE_MAX = 5 * 1024 * 1024;

/** Zone de texte accessible (même style que `Field`). */
const ZoneTexte: React.FC<{ label: string; valeur: string; onChange: (v: string) => void; hint?: string; lignes?: number }> = ({ label, valeur, onChange, hint, lignes = 4 }) => {
  const id = useMemo(() => `zt-${label.replace(/\W+/g, '-').toLowerCase()}`, [label]);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">{label}</label>
      <textarea
        id={id}
        rows={lignes}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-aide` : undefined}
        className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl border bg-white outline-none transition-[border-color,box-shadow] focus:border-[#673AB7] focus:shadow-[0_0_0_3px_rgba(103,58,183,0.18)]"
        style={{ borderColor: p.border }}
      />
      {hint && <p id={`${id}-aide`} className="mt-1 text-xs" style={{ color: p.muted }}>{hint}</p>}
    </div>
  );
};

const listeDepuisTexte = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);

/** Retire les images encore locales (adresse `blob:`), qui ne peuvent pas être envoyées sans le module médias. */
function sansImagesLocales(c: PageOrganisationContenu): { contenu: PageOrganisationContenu; retirees: number } {
  const locale = (m?: Media) => Boolean(m?.url.startsWith('blob:'));
  const galerie = c.galerie.filter((m) => !locale(m));
  const retirees = Number(locale(c.identite.logo)) + Number(locale(c.identite.banniere)) + (c.galerie.length - galerie.length);
  const identite = { ...c.identite, logo: locale(c.identite.logo) ? undefined : c.identite.logo, banniere: locale(c.identite.banniere) ? undefined : c.identite.banniere };
  return { contenu: { ...c, identite, galerie }, retirees };
}

function messageErreurServeur(e: unknown, defaut: string): string {
  if (e instanceof ApiError) return e.status >= 500 ? `${defaut} Le service rencontre un problème : réessayez.` : e.message || defaut;
  return `${defaut} Vérifiez votre connexion puis réessayez.`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEPHONE = /^\+?[0-9][0-9\s.-]{7,}$/;
const URL_SURE = /^https:\/\/[^\s.]+\.[^\s]{2,}$/;

/** Erreurs de saisie (affichées sous les champs). */
function erreursContacts(c: PageOrganisationContenu['contacts']) {
  return {
    email: c.email && !EMAIL.test(c.email.trim()) ? 'Adresse e-mail invalide.' : null,
    telephone: c.telephone && !TELEPHONE.test(c.telephone.trim()) ? 'Numéro de téléphone invalide (ex. +229 01 00 00 00 00).' : null,
    siteWeb: c.siteWeb && !URL_SURE.test(c.siteWeb.trim()) ? 'Le lien doit commencer par https:// .' : null,
    reseaux: (c.reseaux ?? []).some((r) => !URL_SURE.test(r.url)) ? 'Chaque lien doit commencer par https:// .' : null,
  };
}

/** Champs requis avant une soumission pour validation : renvoie l'onglet concerné. */
function champsManquants(c: PageOrganisationContenu): { champ: string; onglet: OngletId }[] {
  const manque: { champ: string; onglet: OngletId }[] = [];
  if (!c.identite.nomPublic.trim()) manque.push({ champ: 'Nom public', onglet: 'identite' });
  if (!c.presentation.description.trim()) manque.push({ champ: 'Description', onglet: 'presentation' });
  if (!c.presentation.mission.trim()) manque.push({ champ: 'Mission', onglet: 'presentation' });
  if (!c.localisation.ville.trim()) manque.push({ champ: 'Ville', onglet: 'localisation' });
  if (!c.contacts.email?.trim() && !c.contacts.telephone?.trim()) manque.push({ champ: 'E-mail ou téléphone professionnel', onglet: 'contacts' });
  return manque;
}

/**
 * Éditeur de la page publique d'une organisation.
 * Le brouillon vit uniquement dans cette page tant que l'API n'est pas connectée :
 * les images choisies sont affichées localement et ne sont envoyées nulle part.
 */
export const EditeurPage: React.FC<{ organisationId: string | null }> = ({ organisationId }) => {
  const [onglet, setOnglet] = useState<OngletId>('identite');
  const [contenu, setContenu] = useState<PageOrganisationContenu>(contenuVide);
  const [texteDomaines, setTexteDomaines] = useState('');
  const [texteZones, setTexteZones] = useState('');
  const [format, setFormat] = useState<FormatApercu>('mobile');
  const [apercuOuvert, setApercuOuvert] = useState(false);
  const [action, setAction] = useState<null | 'enregistrer' | 'soumettre'>(null);
  const [message, setMessage] = useState<null | 'enregistrer' | 'soumettre'>(null);
  /** Résultat réel renvoyé par le serveur (succès confirmé ou erreur), jamais supposé */
  const [retour, setRetour] = useState<null | { ton: 'succes' | 'erreur'; texte: string }>(null);
  const [erreurImage, setErreurImage] = useState<string | null>(null);
  /** Vrai dès la première modification : le brouillon n'existe que dans cette page. */
  const [modifie, setModifie] = useState(false);
  const [manquants, setManquants] = useState<{ champ: string; onglet: OngletId }[]>([]);
  /**
   * Avec l'API : l'éditeur reste verrouillé tant que l'organisation et son brouillon ne sont pas chargés.
   * Sinon, une saisie rapide pourrait être écrasée par le brouillon arrivé ensuite, ou l'écraser par une page vide.
   */
  const [brouillon, setBrouillon] = useState<'local' | 'chargement' | 'pret' | 'erreur'>(API_URL ? 'chargement' : 'local');
  const verrouille = brouillon === 'chargement' || brouillon === 'erreur';

  // Avertit avant de quitter ou de recharger la page tant que le brouillon n'est enregistré nulle part
  useEffect(() => {
    if (!modifie) return;
    const avertir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [modifie]);

  // Brouillon enregistré sur le serveur : chargé à l'ouverture (API connectée uniquement)
  useEffect(() => {
    if (!API_URL || !organisationId) return;
    let actif = true;
    studioApi
      .lirePage(organisationId)
      .then((page) => {
        if (!actif) return;
        setContenu(page.contenu);
        setTexteDomaines(page.contenu.presentation.domaines.join(', '));
        setTexteZones(page.contenu.localisation.zonesAction.join(', '));
        setBrouillon('pret');
      })
      .catch((e) => {
        if (!actif) return;
        setBrouillon('erreur');
        setRetour({
          ton: 'erreur',
          texte: `${messageErreurServeur(e, 'Le brouillon enregistré n’a pas pu être chargé.')} L’édition reste bloquée pour ne pas l’écraser : rechargez la page.`,
        });
      });
    return () => {
      actif = false;
    };
  }, [organisationId]);

  // Libère les URL locales des images à la fermeture de l'éditeur
  useEffect(
    () => () => {
      [contenu.identite.logo, contenu.identite.banniere, ...contenu.galerie].forEach((m) => m?.url.startsWith('blob:') && URL.revokeObjectURL(m.url));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const maj = <K extends keyof PageOrganisationContenu>(cle: K, valeur: Partial<PageOrganisationContenu[K]>) => {
    setModifie(true);
    setContenu((c) => ({ ...c, [cle]: { ...(c[cle] as object), ...valeur } }));
  };
  const erreursContact = erreursContacts(contenu.contacts);
  const contactsInvalides = Object.values(erreursContact).some(Boolean);

  const imageLocale = (f: File): Media | null => {
    if (!IMAGES.includes(f.type) || f.size > TAILLE_MAX) {
      setErreurImage(`Image refusée (JPG, PNG ou WebP de 5 Mo maximum) : ${f.name}`);
      return null;
    }
    setErreurImage(null);
    return { id: `local-${f.name}-${f.size}`, url: URL.createObjectURL(f), type: 'image', alt: '' };
  };

  const organisation: OrganisationPublique = {
    id: organisationId ?? '',
    slug: '',
    type: 'ong',
    contenu: { ...contenu, presentation: { ...contenu.presentation, domaines: listeDepuisTexte(texteDomaines) }, localisation: { ...contenu.localisation, zonesAction: listeDepuisTexte(texteZones) } },
    verifiee: false,
    campagnes: [],
    publications: [],
    lives: [],
  };

  const executer = async (type: 'enregistrer' | 'soumettre') => {
    if (verrouille || (API_URL && !organisationId)) return;
    setMessage(null);
    if (contactsInvalides) {
      setManquants([]);
      setOnglet('contacts');
      return;
    }
    if (type === 'soumettre') {
      const m = champsManquants(organisation.contenu);
      setManquants(m);
      if (m.length) {
        setOnglet(m[0].onglet);
        return;
      }
    }
    setAction(type);
    try {
      setRetour(null);
      // Les images restent locales tant que l'envoi de médias n'est pas disponible : elles ne sont pas transmises.
      const { contenu: envoye, retirees } = sansImagesLocales(organisation.contenu);
      if (type === 'enregistrer') await studioApi.enregistrerPage(organisationId ?? '', envoye);
      else await studioApi.soumettrePage(organisationId ?? '');
      if (type === 'enregistrer') setModifie(false);
      setRetour({
        ton: 'succes',
        texte:
          (type === 'enregistrer' ? 'Brouillon enregistré sur le serveur Care4All.' : 'Page soumise : elle sera vérifiée avant publication.') +
          (type === 'enregistrer' && retirees ? ` ${retirees} image(s) non envoyée(s) : l’envoi de médias arrive dans un prochain lot.` : ''),
      });
    } catch (e) {
      if (e instanceof ServiceNonConnecteError) setMessage(type);
      else setRetour({ ton: 'erreur', texte: messageErreurServeur(e, type === 'enregistrer' ? 'L’enregistrement a échoué.' : 'La soumission a échoué.') });
    } finally {
      setAction(null);
    }
  };

  const Apercu = (
    <OrganisationPublicPage organisation={organisation} format={format} apercu />
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display font-bold text-sm" style={{ color: p.primary }}>Care4All Studio / Ma page publique</p>
          <h1 className="mt-1 font-display font-extrabold text-3xl tracking-[-0.02em]">Éditeur de page publique</h1>
          <p className="mt-1 text-sm" style={{ color: p.muted }}>
            {API_URL
              ? 'Le brouillon est enregistré sur le serveur Care4All quand vous cliquez sur « Enregistrer ».'
              : 'Brouillon local : rien n’est enregistré sur un serveur tant que le service n’est pas connecté.'}
          </p>
          <AnimatePresence>
            {modifie && (
              <motion.span
                role="status"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`${theme.styles.badge} mt-2`}
                style={{ backgroundColor: p.tintOrange, color: p.ink, borderColor: p.orange }}
              >
                <CircleDot className="w-4 h-4" style={{ color: p.orange }} aria-hidden="true" />
                Brouillon non enregistré
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="flex flex-wrap gap-2">
          <motion.button
            type="button"
            onClick={() => setApercuOuvert(true)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            className="xl:hidden inline-flex items-center gap-2 px-4 text-sm font-semibold rounded-xl border-[1.5px] bg-white"
            style={{ borderColor: p.secondary }}
          >
            <Eye className="w-4 h-4" /> Prévisualiser
          </motion.button>
          <SubmitButton type="button" disabled={verrouille} loading={action === 'enregistrer'} loadingLabel="Enregistrement…" onClick={() => executer('enregistrer')} className="bg-white! text-[#673AB7]! border-[#673AB7]! shadow-none!">
            <Save className="w-4 h-4" /> Enregistrer
          </SubmitButton>
          <SubmitButton type="button" disabled={verrouille} loading={action === 'soumettre'} loadingLabel="Envoi…" onClick={() => executer('soumettre')}>
            <Send className="w-4 h-4" /> Soumettre pour validation
          </SubmitButton>
        </div>
      </div>

      {brouillon === 'chargement' && (
        <p role="status" className="p-4 rounded-2xl border text-sm font-semibold" style={{ backgroundColor: p.surfaceAlt, borderColor: p.border, color: p.ink }}>
          Chargement du brouillon enregistré…
        </p>
      )}

      <AnimatePresence>
        {retour && (
          <motion.p
            role={retour.ton === 'erreur' ? 'alert' : 'status'}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-4 rounded-2xl border text-sm font-semibold"
            style={retour.ton === 'succes' ? { backgroundColor: p.tintTurquoise, borderColor: p.secondary, color: p.ink } : { backgroundColor: p.tintRose, borderColor: p.rose, color: p.ink }}
          >
            {retour.texte}
          </motion.p>
        )}
      </AnimatePresence>

      <ServiceNotice visible={message !== null}>
        <strong>{message === 'soumettre' ? 'La soumission' : 'L’enregistrement'} n’est pas encore disponible.</strong> L’API
        Care4All Studio (NestJS) n’est pas connectée : votre brouillon reste uniquement dans cette page et sera perdu
        si vous la quittez.
      </ServiceNotice>

      <AnimatePresence>
        {(manquants.length > 0 || (contactsInvalides && onglet !== 'contacts')) && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-start gap-3 p-4 rounded-2xl border text-sm"
            style={{ backgroundColor: p.tintRose, borderColor: p.rose, color: p.ink }}
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: p.rose }} aria-hidden="true" />
            <div>
              {manquants.length > 0 ? (
                <>
                  <strong>Champs requis avant la soumission :</strong> {manquants.map((m) => m.champ).join(', ')}.
                </>
              ) : (
                <strong>Certains contacts sont invalides : corrigez-les dans l’onglet Contacts.</strong>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Formulaire */}
        <div className="min-w-0 xl:col-span-6 bg-white rounded-3xl border" style={{ borderColor: p.border }}>
          <div role="tablist" aria-label="Sections de la page" className="flex gap-1 overflow-x-auto no-scrollbar border-b px-3 pt-2" style={{ borderColor: p.border }}>
            {ONGLETS.map((o) => (
              <button
                key={o.id}
                role="tab"
                id={`onglet-${o.id}`}
                aria-selected={onglet === o.id}
                aria-controls={`panneau-${o.id}`}
                type="button"
                onClick={() => setOnglet(o.id)}
                className="relative shrink-0 px-3.5 text-sm font-semibold"
                style={{ color: onglet === o.id ? p.primary : p.muted }}
              >
                {o.label}
                {onglet === o.id && <motion.span layoutId="editeur-onglet" className="absolute left-2 right-2 -bottom-px h-[3px] rounded-full" style={{ backgroundColor: p.primary }} />}
              </button>
            ))}
          </div>

          <div className="p-5 sm:p-6">
            {/* `contents` : aucun effet sur la mise en page ; `disabled` bloque tous les champs pendant le chargement */}
            <fieldset disabled={verrouille} aria-busy={brouillon === 'chargement'} className="contents">
            <AnimatePresence mode="wait">
              <motion.div
                key={onglet}
                role="tabpanel"
                id={`panneau-${onglet}`}
                aria-labelledby={`onglet-${onglet}`}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.25, ease }}
                className="space-y-4"
              >
                {onglet === 'identite' && (
                  <>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {(['logo', 'banniere'] as const).map((cle) => {
                        const media = contenu.identite[cle];
                        return (
                          <div key={cle}>
                            <span className="block text-sm font-semibold mb-1.5">{cle === 'logo' ? 'Logo' : 'Bannière'}</span>
                            <label className="flex flex-col items-center justify-center gap-1.5 h-28 rounded-2xl border-2 border-dashed cursor-pointer overflow-hidden transition-colors hover:bg-[#F2ECFA]" style={{ borderColor: p.primary }}>
                              {media ? (
                                <img src={media.url} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <>
                                  <ImagePlus className="w-6 h-6" style={{ color: p.primary }} aria-hidden="true" />
                                  <span className="text-sm font-semibold">Choisir une image</span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                aria-label={cle === 'logo' ? 'Choisir le logo' : 'Choisir la bannière'}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  const m = f ? imageLocale(f) : null;
                                  if (m) maj('identite', { [cle]: { ...m, alt: cle === 'logo' ? `Logo de ${contenu.identite.nomPublic || 'l’organisation'}` : 'Bannière de l’organisation' } });
                                }}
                              />
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    {erreurImage && <p role="alert" className="text-sm font-semibold">{erreurImage}</p>}
                    <Field label="Nom public" value={contenu.identite.nomPublic} onChange={(e) => maj('identite', { nomPublic: e.target.value })} />
                    <Field label="Phrase de présentation" hint="Une phrase courte affichée sous le nom." value={contenu.identite.accroche} onChange={(e) => maj('identite', { accroche: e.target.value })} />
                    <fieldset>
                      <legend className="text-sm font-semibold mb-2">Couleur d’accent</legend>
                      <div className="flex flex-wrap gap-3">
                        {(Object.keys(COULEURS_ACCENT) as CouleurAccent[]).map((c) => {
                          const choisie = contenu.identite.couleurAccent === c;
                          return (
                            <label key={c} className="relative cursor-pointer" title={c}>
                              <input type="radio" name="accent" value={c} checked={choisie} onChange={() => maj('identite', { couleurAccent: c })} className="sr-only peer" aria-label={`Couleur ${c}`} />
                              <motion.span
                                animate={{ scale: choisie ? 1.12 : 1 }}
                                className="block w-10 h-10 rounded-full border-4 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-[#673AB7]"
                                style={{ backgroundColor: COULEURS_ACCENT[c], borderColor: choisie ? p.ink : '#FFFFFF', boxShadow: '0 0 0 1px #E6DFD3' }}
                              />
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  </>
                )}

                {onglet === 'presentation' && (
                  <>
                    <ZoneTexte label="Description" valeur={contenu.presentation.description} onChange={(v) => maj('presentation', { description: v })} lignes={5} />
                    <ZoneTexte label="Mission" valeur={contenu.presentation.mission} onChange={(v) => maj('presentation', { mission: v })} lignes={3} />
                    <ZoneTexte label="Histoire" valeur={contenu.presentation.histoire} onChange={(v) => maj('presentation', { histoire: v })} lignes={3} />
                    <ZoneTexte label="Objectifs" valeur={contenu.presentation.objectifs} onChange={(v) => maj('presentation', { objectifs: v })} lignes={3} />
                    <Field label="Domaines d’intervention" hint="Séparez les domaines par des virgules (ex. Santé maternelle, Dépistage)." value={texteDomaines} onChange={(e) => (setModifie(true), setTexteDomaines(e.target.value))} />
                  </>
                )}

                {onglet === 'localisation' && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="Pays" value={contenu.localisation.pays} onChange={(e) => maj('localisation', { pays: e.target.value })} />
                    <Field label="Ville" value={contenu.localisation.ville} onChange={(e) => maj('localisation', { ville: e.target.value })} />
                    <Field className="sm:col-span-2" label="Zones d’action" hint="Séparez les zones par des virgules." value={texteZones} onChange={(e) => (setModifie(true), setTexteZones(e.target.value))} />
                    <Field className="sm:col-span-2" label="Adresse professionnelle publique" hint="Uniquement une adresse professionnelle, jamais une adresse personnelle." value={contenu.localisation.adresse ?? ''} onChange={(e) => maj('localisation', { adresse: e.target.value })} />
                  </div>
                )}

                {onglet === 'contacts' && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label="E-mail professionnel" type="email" value={contenu.contacts.email ?? ''} onChange={(e) => maj('contacts', { email: e.target.value })} error={erreursContact.email} />
                    <Field label="Téléphone professionnel" type="tel" value={contenu.contacts.telephone ?? ''} onChange={(e) => maj('contacts', { telephone: e.target.value })} error={erreursContact.telephone} />
                    <Field className="sm:col-span-2" label="Site officiel" type="url" placeholder="https://" value={contenu.contacts.siteWeb ?? ''} onChange={(e) => maj('contacts', { siteWeb: e.target.value })} error={erreursContact.siteWeb} />
                    <Field
                      className="sm:col-span-2"
                      label="Réseaux sociaux"
                      hint="Liens séparés par des virgules (Facebook, Instagram, LinkedIn…)."
                      value={(contenu.contacts.reseaux ?? []).map((r) => r.url).join(', ')}
                      onChange={(e) => maj('contacts', { reseaux: listeDepuisTexte(e.target.value).map((url) => ({ reseau: 'facebook' as const, url })) })}
                      error={erreursContact.reseaux}
                    />
                  </div>
                )}

                {onglet === 'galerie' && (
                  <>
                    <p className="text-sm" style={{ color: p.muted }}>
                      Images de vos réalisations (JPG, PNG ou WebP, 5 Mo maximum). Chaque image sera vérifiée avant publication.
                      L’ajout de vidéos sera possible avec le service d’hébergement.
                    </p>
                    <label className="flex items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed cursor-pointer transition-colors hover:bg-[#F2ECFA]" style={{ borderColor: p.primary }}>
                      <ImagePlus className="w-5 h-5" style={{ color: p.primary }} aria-hidden="true" />
                      <span className="font-semibold">Ajouter des images</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const ajouts = Array.from(e.target.files ?? []).map(imageLocale).filter(Boolean) as Media[];
                          setModifie(true);
                          setContenu((c) => ({ ...c, galerie: [...c.galerie, ...ajouts.map((m) => ({ ...m, alt: 'Réalisation de l’organisation' }))] }));
                        }}
                      />
                    </label>
                    {erreurImage && <p role="alert" className="text-sm font-semibold">{erreurImage}</p>}
                    <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      <AnimatePresence initial={false}>
                        {contenu.galerie.map((m) => (
                          <motion.li key={m.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative">
                            <img src={m.url} alt="" className="aspect-square w-full object-cover rounded-xl" />
                            <button
                              type="button"
                              onClick={() => setContenu((c) => ({ ...c, galerie: c.galerie.filter((x) => x.id !== m.id) }))}
                              aria-label="Retirer l’image"
                              className="absolute top-1 right-1 inline-flex items-center justify-center rounded-lg bg-white/90"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            </fieldset>
          </div>
        </div>

        {/* Aperçu en direct (grand écran) */}
        <div className="hidden xl:block min-w-0 xl:col-span-6 sticky top-24 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold">
              Aperçu en direct{' '}
              <span className="font-body font-semibold text-sm" style={{ color: p.muted }}>— données non enregistrées</span>
            </h2>
            <BasculeFormat format={format} onChange={setFormat} />
          </div>
          <CadreApercu format={format}>{Apercu}</CadreApercu>
        </div>
      </div>

      <ApercuModal ouvert={apercuOuvert} onFermer={() => setApercuOuvert(false)} note={modifie ? 'Brouillon non enregistré : ces informations n’existent que dans cette page.' : 'Page vide : aucun contenu n’a encore été saisi.'}>
        {(f) => <OrganisationPublicPage organisation={organisation} format={f} apercu />}
      </ApercuModal>
    </div>
  );
};
