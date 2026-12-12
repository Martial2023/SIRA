import type { Campagne, Contenu, Organisation, Prisma } from '@prisma/client';
import {
  ActeurResume,
  CampagneDetail,
  CampagneResume,
  ContactsPublicsVue,
  ContenuDetaille,
  ContenuResume,
  FicheOrganisation,
  LIBELLES_THEMES,
  OrganisateurVue,
  PageResultats,
  SourceVue,
  ThemeId,
} from '../contrats/public.contrats';

/**
 * Conversion des enregistrements Prisma vers les contrats publics. Chaque fonction choisit champ par champ
 * ce qui sort : rien n'est recopié « en bloc » (pas de note de modération, de membre ni d'inscrit).
 */

export const page = <T>(elements: T[], total: number, numero: number, limite: number): PageResultats<T> => ({
  elements,
  total,
  page: numero,
  limite,
  pages: Math.max(1, Math.ceil(total / limite)),
});

const objet = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const chaine = (v: unknown): string => (typeof v === 'string' ? v : '');
const chaines = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const urlSure = (v: unknown): string | undefined => {
  const s = chaine(v).trim();
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : undefined;
};
const facultatif = (v: unknown): string | undefined => chaine(v).trim() || undefined;

/* ------------------------------------------------------------------ Organisations */

type OrgAvecPage = Organisation & { page: { contenuPublie: Prisma.JsonValue | null; publieLe: Date | null } | null };

export function vueOrganisateur(o: Pick<Organisation, 'id' | 'slug' | 'nom' | 'type' | 'statutVerification' | 'origineProfil'>): OrganisateurVue {
  return { id: o.id, slug: o.slug, nom: o.nom, type: o.type, verifie: o.statutVerification === 'approuve', origine: o.origineProfil };
}

export function vueActeur(o: OrgAvecPage): ActeurResume {
  const c = objet(o.page?.contenuPublie);
  const identite = objet(c.identite);
  const logo = urlSure(objet(identite.logo).url);
  return {
    id: o.id,
    slug: o.slug,
    nom: chaine(identite.nomPublic).trim() || o.nom,
    type: o.type,
    specialite: o.specialite ?? o.domaines[0] ?? '',
    ville: o.ville ?? '',
    pays: o.pays ?? '',
    verifie: o.statutVerification === 'approuve',
    origine: o.origineProfil,
    accroche: chaine(identite.accroche),
    domaines: o.domaines,
    ...(logo ? { logo } : {}),
  };
}

export function vueContacts(v: unknown): ContactsPublicsVue {
  const c = objet(v);
  const email = facultatif(c.email);
  const telephone = facultatif(c.telephone);
  const siteWeb = urlSure(c.siteWeb);
  const reseaux = (Array.isArray(c.reseaux) ? c.reseaux : [])
    .map((r) => ({ reseau: chaine(objet(r).reseau), url: urlSure(objet(r).url) }))
    .filter((r): r is { reseau: string; url: string } => !!r.reseau && !!r.url);
  return { ...(email ? { email } : {}), ...(telephone ? { telephone } : {}), ...(siteWeb ? { siteWeb } : {}), reseaux };
}

export function vueFiche(o: OrgAvecPage, campagnes: CampagneResume[]): FicheOrganisation {
  const c = objet(o.page?.contenuPublie);
  const presentation = objet(c.presentation);
  const localisation = objet(c.localisation);
  const adresse = facultatif(localisation.adresse);
  return {
    ...vueActeur(o),
    presentation: { description: chaine(presentation.description), mission: chaine(presentation.mission), objectifs: chaine(presentation.objectifs) },
    zonesAction: chaines(localisation.zonesAction),
    ...(adresse ? { adresse } : {}),
    services: o.services,
    contacts: vueContacts(c.contacts),
    publieLe: (o.page?.publieLe ?? o.modifieLe).toISOString(),
    ...(o.origineProfil === 'reference_publique' && o.sourceUrl && o.sourceVerifieeLe
      ? { source: { url: o.sourceUrl, verifieeLe: o.sourceVerifieeLe.toISOString() } }
      : {}),
    campagnes,
  };
}

/** Projection « annuaire » recopiée sur l'organisation au moment où la modération publie la page. */
export function projectionAnnuaire(contenu: unknown) {
  const c = objet(contenu);
  const presentation = objet(c.presentation);
  const localisation = objet(c.localisation);
  return {
    ville: facultatif(localisation.ville) ?? null,
    pays: facultatif(localisation.pays) ?? null,
    domaines: chaines(presentation.domaines).slice(0, 20),
    services: chaines(presentation.services).slice(0, 30),
    specialite: facultatif(presentation.specialite) ?? null,
  };
}

/* ------------------------------------------------------------------ Campagnes */

export type CampagneAvecOrg = Campagne & {
  organisation: Pick<Organisation, 'id' | 'slug' | 'nom' | 'type' | 'statutVerification' | 'origineProfil'>;
  _count?: { inscriptions: number };
};

export function vueCampagne(c: CampagneAvecOrg): CampagneResume {
  const inscrits = c._count?.inscriptions ?? 0;
  return {
    id: c.id,
    slug: c.slug,
    titre: c.titre,
    type: c.type,
    themeId: c.theme,
    ville: c.ville,
    lieu: c.lieu,
    debut: c.debut.toISOString(),
    ...(c.fin ? { fin: c.fin.toISOString() } : {}),
    ...(c.horaires ? { horaires: c.horaires } : {}),
    gratuit: c.gratuit,
    ...(c.places != null ? { placesRestantes: Math.max(0, c.places - inscrits) } : {}),
    statut: 'publie',
    organisateur: vueOrganisateur(c.organisation),
    inscriptionPossible: c.inscriptionsOuvertes,
    ...(c.sourceUrl && c.sourceNom && c.sourceVerifieeLe
      ? { signalee: { nom: c.sourceNom, url: c.sourceUrl, verifieeLe: c.sourceVerifieeLe.toISOString() } }
      : {}),
  };
}

export function vueCampagneDetail(c: CampagneAvecOrg): CampagneDetail {
  return {
    ...vueCampagne(c),
    description: c.description,
    pays: c.pays,
    ...(c.adresse ? { adresse: c.adresse } : {}),
    ...(c.conditions ? { conditions: c.conditions } : {}),
    ...(!c.gratuit && c.tarif ? { tarif: c.tarif } : {}),
    ...(c.places != null ? { places: c.places } : {}),
    publieLe: (c.publieLe ?? c.modifieLe).toISOString(),
  };
}

/* ------------------------------------------------------------------ Contenus */

const sourcesDe = (v: unknown): SourceVue[] =>
  (Array.isArray(v) ? v : []).map((s) => {
    const o = objet(s);
    const url = urlSure(o.url);
    const annee = typeof o.annee === 'number' ? o.annee : undefined;
    return { titre: chaine(o.titre), editeur: chaine(o.editeur), ...(annee ? { annee } : {}), ...(url ? { url } : {}) };
  }).filter((s) => s.titre);

export function vueContenu(c: Contenu): ContenuResume {
  const themeId = c.theme as ThemeId;
  return {
    id: c.id,
    slug: c.slug,
    titre: c.titre,
    resume: c.resume,
    type: c.type,
    theme: LIBELLES_THEMES[themeId] ?? c.theme,
    themeId,
    duree: c.dureeMinutes,
    misAJourLe: c.misAJourLe.toISOString(),
    publieLe: (c.publieLe ?? c.misAJourLe).toISOString(),
    source: sourcesDe(c.sources)[0]?.editeur ?? '',
    ...(urlSure(c.illustration) ? { illustration: c.illustration as string } : {}),
    // Un contenu publié a été relu (contrainte en base), sauf en « phase de test » : pas de relecture annoncée.
    ...(c.reluLe && c.relecteurNom
      ? { relecture: { par: c.relecteurNom, fonction: c.relecteurFonction ?? '', le: c.reluLe.toISOString() } }
      : {}),
    ...(c.phaseTest ? { phaseTest: true as const } : {}),
    ...(c.type === 'capsule' ? { nbDiapositives: Array.isArray(objet(c.corps).diapositives) ? (objet(c.corps).diapositives as unknown[]).length : 0 } : {}),
  };
}

export function vueContenuDetaille(c: Contenu): ContenuDetaille {
  const corps = objet(c.corps);
  const diapositives = (Array.isArray(corps.diapositives) ? corps.diapositives : []).map((d) => {
    const o = objet(d);
    const aRetenir = facultatif(o.aRetenir);
    return { titre: chaine(o.titre), texte: chaine(o.texte), ...(aRetenir ? { aRetenir } : {}) };
  });
  const sections = (Array.isArray(corps.sections) ? corps.sections : []).map((s) => ({ titre: chaine(objet(s).titre), paragraphes: chaines(objet(s).paragraphes) }));
  return {
    ...vueContenu(c),
    sources: sourcesDe(c.sources),
    ...(diapositives.length ? { diapositives } : {}),
    ...(sections.length ? { sections } : {}),
    motsCles: c.motsCles,
  };
}
