/**
 * Import IDEMPOTENT du référentiel public Bénin / Togo : organisations et structures de référence,
 * campagnes signalées, contenus Santé & Conseils « phase de test ».
 *
 * Par défaut : SIMULATION (lecture seule). Le script valide les trois fichiers JSON, lit la base et affiche ce qui
 * serait créé, mis à jour ou ignoré. Aucune écriture.
 *
 *   npm run referentiel:simuler                                     → simulation (base de .env)
 *   CONFIRMER_IMPORT_REFERENTIEL=oui npm run referentiel:importer   → écriture réelle
 *
 * Garanties :
 * - ne supprime rien, ne touche à aucun utilisateur, aucune adhésion, aucune inscription ;
 * - n'écrase jamais une organisation Studio (slug, site web, sigle ou nom identiques = doublon ignoré) ;
 * - organisations : origineProfil = reference_publique, jamais « approuvée », aucun membre (garde-fous en base) ;
 * - campagnes : signalées (source officielle, inscriptions fermées), rattachées à une référence publique ;
 * - contenus : phaseTest = true (jamais servis en production) ; un contenu déjà RELU n'est jamais modifié ;
 * - écriture refusée en production et sur une base non autorisée pour le développement.
 */
import { Prisma, PrismaClient, TypeCampagne, TypeContenu, TypeOrganisation } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseAutoriseePourSeed } from '../../src/config/base-developpement';
import { DOMAINES_ANNUAIRE, THEMES_IDS } from '../../src/contrats/public.contrats';
import { avecDelaisDeConnexion } from '../../src/prisma/delais';

/* ------------------------------------------------------------------ Formats des fichiers */

type Fiche = {
  slug: string;
  nom: string;
  type: TypeOrganisation;
  pays: 'Bénin' | 'Togo';
  ville: string | null;
  adresse: string | null;
  zonesAction: string[];
  accroche: string;
  description: string;
  mission: string;
  specialite: string;
  domaines: string[];
  services: string[];
  contacts: { email?: string; telephone?: string; siteWeb?: string };
  source: { url: string; pages: string[] };
  aConfirmer: string[];
  /** Date de vérification propre à la fiche (sinon celle du fichier) */
  verifieeLe?: string;
};
type FichierOrganisations = { verifieeLe: string; organisations: Fiche[] };

type CampagneSignalee = {
  slug: string;
  organisation: string;
  titre: string;
  description: string;
  type: TypeCampagne;
  theme: string;
  debut: string;
  fin: string | null;
  horaires: string | null;
  pays: 'Bénin' | 'Togo';
  ville: string;
  lieu: string;
  conditions: string | null;
  gratuit: boolean;
  tarif: string | null;
  source: { nom: string; url: string };
};
type FichierCampagnes = { verifieeLe: string; campagnes: CampagneSignalee[] };

type SourceContenu = { titre: string; editeur: string; annee?: number; url: string };
type ContenuSante = {
  slug: string;
  type: TypeContenu;
  theme: string;
  titre: string;
  resume: string;
  dureeMinutes: number;
  motsCles: string[];
  sections: { titre: string; paragraphes: string[] }[];
  sources: SourceContenu[];
};
type FichierContenus = { verifieeLe: string; contenus: ContenuSante[] };

/* ------------------------------------------------------------------ Lecture et validation */

const APPLIQUER = process.argv.includes('--appliquer');
const lire = <T>(fichier: string): T => JSON.parse(readFileSync(join(__dirname, fichier), 'utf8')) as T;

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const domaine = (url: string | null | undefined) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '').toLowerCase() : null;
  } catch {
    return null;
  }
};
/** Sigle entre parenthèses (« (ABPF) ») ou premier mot en capitales d'au moins 3 lettres, hors mots génériques. */
const GENERIQUES = new Set(['ong', 'ngo', 'asbl', 'association', 'chu']);
const sigle = (nom: string) => {
  const entre = /\(([A-Z][A-Z0-9-]{2,})\)/.exec(nom)?.[1];
  if (entre) return entre.toLowerCase();
  for (const m of nom.matchAll(/\b([A-Z][A-Z-]{2,})\b/g)) if (!GENERIQUES.has(m[1].toLowerCase())) return m[1].toLowerCase();
  return '';
};

/**
 * Sources acceptées : le site officiel de l'organisation, ou une source institutionnelle (gouvernements béninois et
 * togolais, agences des Nations unies, Mouvement de la Croix-Rouge, annuaire international de lignes d'écoute).
 */
const SOURCES_INSTITUTIONNELLES = [
  'gouv.bj', 'sgg.gouv.bj', 'social.gouv.bj', 'sante.gouv.bj', 'republicoftogo.com', 'gouv.tg',
  'who.int', 'afro.who.int', 'undp.org', 'unicef.org', 'unfpa.org', 'unaids.org', 'unwomen.org',
  'ifrc.org', 'icrc.org', 'gov.uk', 'findahelpline.com', 'wildaf-ao.org', 'pnlmnt.bj',
];
const sourceAcceptee = (url: string, siteOfficiel?: string) => {
  const d = domaine(url);
  if (!d) return false;
  if (siteOfficiel && d === domaine(siteOfficiel)) return true;
  return SOURCES_INSTITUTIONNELLES.some((s) => d === s || d.endsWith(`.${s}`));
};
const https = (u: string) => /^https:\/\/[^\s]+$/.test(u);
const dateValide = (s: string) => /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(Date.parse(s));

function validerOrganisations(r: FichierOrganisations): string[] {
  const erreurs: string[] = [];
  const domaines = new Set<string>(DOMAINES_ANNUAIRE);
  const slugs = new Set<string>();
  if (!dateValide(r.verifieeLe)) erreurs.push('organisations.verifieeLe : date AAAA-MM-JJ attendue');
  for (const f of r.organisations) {
    const p = `[organisation ${f.slug}]`;
    if (!/^[a-z0-9-]{3,80}$/.test(f.slug)) erreurs.push(`${p} slug invalide`);
    if (slugs.has(f.slug)) erreurs.push(`${p} slug en double`);
    slugs.add(f.slug);
    if (!f.nom.trim() || !f.accroche.trim() || !f.description.trim()) erreurs.push(`${p} nom, accroche ou description manquant`);
    if (!['ong', 'expert', 'structure'].includes(f.type)) erreurs.push(`${p} type invalide`);
    if (f.type === 'expert') erreurs.push(`${p} aucune personne physique dans le référentiel (consentement) : type « expert » refusé`);
    if (!['Bénin', 'Togo'].includes(f.pays)) erreurs.push(`${p} pays hors périmètre`);
    for (const d of f.domaines) if (!domaines.has(d)) erreurs.push(`${p} domaine hors vocabulaire : ${d}`);
    if (!f.domaines.length) erreurs.push(`${p} au moins un domaine`);
    for (const u of [f.contacts.siteWeb, f.source.url, ...f.source.pages].filter(Boolean) as string[]) if (!https(u)) erreurs.push(`${p} URL non https : ${u}`);
    if (!sourceAcceptee(f.source.url, f.contacts.siteWeb)) erreurs.push(`${p} source ni officielle ni institutionnelle : ${f.source.url}`);
    if (f.contacts.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.contacts.email)) erreurs.push(`${p} e-mail invalide`);
    if (f.verifieeLe && !dateValide(f.verifieeLe)) erreurs.push(`${p} verifieeLe invalide`);
  }
  return erreurs;
}

function validerCampagnes(r: FichierCampagnes, organisations: Set<string>): string[] {
  const erreurs: string[] = [];
  const slugs = new Set<string>();
  const types = new Set(['campagne', 'depistage', 'collecte_sang', 'sensibilisation']);
  if (!dateValide(r.verifieeLe)) erreurs.push('campagnes.verifieeLe : date AAAA-MM-JJ attendue');
  for (const c of r.campagnes) {
    const p = `[campagne ${c.slug}]`;
    if (!/^[a-z0-9-]{3,80}$/.test(c.slug) || slugs.has(c.slug)) erreurs.push(`${p} slug invalide ou en double`);
    slugs.add(c.slug);
    if (!organisations.has(c.organisation)) erreurs.push(`${p} organisateur absent du référentiel : ${c.organisation}`);
    if (!types.has(c.type)) erreurs.push(`${p} type invalide`);
    if (!(THEMES_IDS as string[]).includes(c.theme)) erreurs.push(`${p} thème invalide`);
    if (!dateValide(c.debut) || (c.fin && !dateValide(c.fin))) erreurs.push(`${p} dates invalides`);
    if (c.fin && Date.parse(c.fin) < Date.parse(c.debut)) erreurs.push(`${p} fin avant début`);
    if (!c.gratuit && !c.tarif) erreurs.push(`${p} tarif obligatoire si la gratuité n'est pas établie`);
    if (!https(c.source.url) || !c.source.nom.trim()) erreurs.push(`${p} source invalide`);
  }
  return erreurs;
}

function validerContenus(r: FichierContenus): string[] {
  const erreurs: string[] = [];
  const slugs = new Set<string>();
  if (!dateValide(r.verifieeLe)) erreurs.push('contenus.verifieeLe : date AAAA-MM-JJ attendue');
  for (const c of r.contenus) {
    const p = `[contenu ${c.slug}]`;
    if (!/^[a-z0-9-]{3,100}$/.test(c.slug) || slugs.has(c.slug)) erreurs.push(`${p} slug invalide ou en double`);
    slugs.add(c.slug);
    if (!(THEMES_IDS as string[]).includes(c.theme)) erreurs.push(`${p} thème invalide : ${c.theme}`);
    if (c.type !== 'article') erreurs.push(`${p} seuls les articles sont importés`);
    if (!c.sections.length || c.sections.some((s) => !s.titre.trim() || !s.paragraphes.length)) erreurs.push(`${p} sections incomplètes`);
    if (!c.sources.length) erreurs.push(`${p} au moins une source`);
    for (const s of c.sources) if (!https(s.url) || !s.titre.trim() || !s.editeur.trim()) erreurs.push(`${p} source incomplète : ${s.titre}`);
    if (!(c.dureeMinutes > 0)) erreurs.push(`${p} durée invalide`);
  }
  return erreurs;
}

/** Contenu de page au même format que celui saisi dans le Studio (lu par vueActeur / vueFiche). */
const contenuPage = (f: Fiche) => ({
  identite: { nomPublic: f.nom, accroche: f.accroche },
  presentation: { description: f.description, mission: f.mission, objectifs: '', domaines: f.domaines, services: f.services, specialite: f.specialite },
  localisation: { pays: f.pays, ...(f.ville ? { ville: f.ville } : {}), ...(f.adresse ? { adresse: f.adresse } : {}), zonesAction: f.zonesAction },
  contacts: {
    ...(f.contacts.email ? { email: f.contacts.email } : {}),
    ...(f.contacts.telephone ? { telephone: f.contacts.telephone } : {}),
    ...(f.contacts.siteWeb ? { siteWeb: f.contacts.siteWeb } : {}),
    reseaux: [],
  },
});

/* ------------------------------------------------------------------ Programme */

async function main() {
  const orgs = lire<FichierOrganisations>('organisations-benin-togo.json');
  const camps = lire<FichierCampagnes>('campagnes-signalees.json');
  const conts = lire<FichierContenus>('contenus-sante.json');
  const erreurs = [
    ...validerOrganisations(orgs),
    ...validerCampagnes(camps, new Set(orgs.organisations.map((o) => o.slug))),
    ...validerContenus(conts),
  ];
  if (erreurs.length) {
    console.error('Référentiel invalide :\n- ' + erreurs.join('\n- '));
    process.exit(1);
  }

  const prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  try {
    // Prisma qualifie ses requêtes par le schéma de l'URL (?schema=…) : c'est lui qui reçoit les écritures.
    const schema = new URL(process.env.DATABASE_URL ?? 'postgresql://x/x').searchParams.get('schema') ?? 'public';
    const existantes = await prisma.organisation.findMany({
      select: { id: true, slug: true, nom: true, statutVerification: true, origineProfil: true, page: { select: { contenu: true, contenuPublie: true } } },
    });
    const siteDe = (p: { contenu: Prisma.JsonValue; contenuPublie: Prisma.JsonValue | null } | null) => {
      const lireSite = (v: unknown) => ((v as { contacts?: { siteWeb?: string } } | null)?.contacts?.siteWeb ?? null);
      return lireSite(p?.contenuPublie) ?? lireSite(p?.contenu);
    };
    console.log(`Base : schéma « ${schema} », ${existantes.length} organisation(s) existante(s).\n`);

    // Organisations
    type Ligne = { fiche: Fiche; action: 'creer' | 'mettre_a_jour' | 'ignorer'; motif: string; id?: string };
    const plan: Ligne[] = [];
    for (const f of orgs.organisations) {
      const memeSlug = existantes.find((e) => e.slug === f.slug);
      if (memeSlug) {
        plan.push(memeSlug.origineProfil === 'reference_publique'
          ? { fiche: f, action: 'mettre_a_jour', motif: 'référence déjà importée', id: memeSlug.id }
          : { fiche: f, action: 'ignorer', motif: `slug déjà utilisé par une organisation Studio (${memeSlug.nom})` });
        continue;
      }
      const d = domaine(f.contacts.siteWeb);
      const s = sigle(f.nom);
      const doublon = existantes.find(
        (e) => e.origineProfil === 'studio' && ((d && domaine(siteDe(e.page)) === d) || (s && sigle(e.nom) === s) || sansAccents(e.nom) === sansAccents(f.nom)),
      );
      plan.push(doublon
        ? { fiche: f, action: 'ignorer', motif: `doublon probable : « ${doublon.nom} » (${doublon.slug})` }
        : { fiche: f, action: 'creer', motif: 'nouvelle référence publique' });
    }
    for (const l of plan) console.log(`${l.action.toUpperCase().padEnd(14)} ${l.fiche.slug.padEnd(28)} ${l.fiche.pays.padEnd(6)} — ${l.motif}`);

    // Campagnes et contenus
    const campagnesExistantes = new Map(
      (await prisma.campagne.findMany({ where: { slug: { in: camps.campagnes.map((c) => c.slug) } }, select: { slug: true, sourceUrl: true } })).map((c) => [c.slug, c]),
    );
    for (const c of camps.campagnes) {
      const e = campagnesExistantes.get(c.slug);
      console.log(`${(e ? (e.sourceUrl ? 'METTRE_A_JOUR' : 'IGNORER') : 'CREER').padEnd(14)} campagne ${c.slug}${e && !e.sourceUrl ? ' — slug déjà pris par une campagne Studio' : ''}`);
    }
    const contenusExistants = new Map(
      (await prisma.contenu.findMany({ where: { slug: { in: conts.contenus.map((c) => c.slug) } }, select: { slug: true, phaseTest: true, reluLe: true } })).map((c) => [c.slug, c]),
    );
    for (const c of conts.contenus) {
      const e = contenusExistants.get(c.slug);
      const action = !e ? 'CREER' : e.phaseTest && !e.reluLe ? 'METTRE_A_JOUR' : 'IGNORER';
      console.log(`${action.padEnd(14)} contenu ${c.slug}${action === 'IGNORER' ? ' — contenu déjà relu ou hors phase de test : jamais modifié' : ''}`);
    }
    const compte = (a: string) => plan.filter((l) => l.action === a).length;
    console.log(`\nOrganisations : ${compte('creer')} création(s), ${compte('mettre_a_jour')} mise(s) à jour, ${compte('ignorer')} ignorée(s).`);
    console.log(`Campagnes signalées : ${camps.campagnes.length}. Contenus phase de test : ${conts.contenus.length}. Aucune suppression.`);

    if (!APPLIQUER) {
      console.log('\nSIMULATION : aucune écriture effectuée.');
      return;
    }
    if (process.env.NODE_ENV === 'production') throw new Error('Écriture refusée en production.');
    const refus = baseAutoriseePourSeed(process.env.DATABASE_URL, process.env.NODE_ENV ?? 'development');
    if (refus) throw new Error(`Écriture refusée : ${refus}`);
    if (process.env.CONFIRMER_IMPORT_REFERENTIEL !== 'oui') throw new Error('Écriture refusée : définir CONFIRMER_IMPORT_REFERENTIEL=oui.');

    await prisma.$transaction(
      async (tx) => {
        const ids = new Map<string, string>();
        for (const l of plan) {
          if (l.action === 'ignorer') continue;
          const f = l.fiche;
          const champs = {
            nom: f.nom,
            ville: f.ville,
            pays: f.pays,
            domaines: f.domaines,
            services: f.services,
            specialite: f.specialite || null,
            sourceUrl: f.source.url,
            sourceVerifieeLe: new Date(`${f.verifieeLe ?? orgs.verifieeLe}T12:00:00Z`),
            sourcesConsultees: f.source.pages,
          };
          const org = l.action === 'creer'
            ? await tx.organisation.create({
                data: {
                  ...champs,
                  slug: f.slug,
                  type: f.type,
                  statutVerification: 'brouillon',
                  origineProfil: 'reference_publique',
                  statutRevendication: 'non_revendique',
                  statutEditorial: 'publie',
                },
              })
            : await tx.organisation.update({ where: { id: l.id }, data: champs });
          ids.set(f.slug, org.id);
          const contenu = contenuPage(f) as Prisma.InputJsonValue;
          await tx.pageOrganisation.upsert({
            where: { organisationId: org.id },
            create: { organisationId: org.id, statut: 'publie', contenu, contenuPublie: contenu, publieLe: new Date() },
            update: { contenu, contenuPublie: contenu },
          });
        }

        const verifieeCamps = new Date(`${camps.verifieeLe}T12:00:00Z`);
        for (const c of camps.campagnes) {
          const organisationId = ids.get(c.organisation);
          if (!organisationId) {
            console.log(`Campagne ${c.slug} ignorée : organisateur ${c.organisation} non importé.`);
            continue;
          }
          const existante = campagnesExistantes.get(c.slug);
          if (existante && !existante.sourceUrl) continue;
          const data = {
            organisationId,
            titre: c.titre,
            description: c.description,
            type: c.type,
            theme: c.theme,
            debut: new Date(c.debut),
            fin: c.fin ? new Date(c.fin) : null,
            horaires: c.horaires,
            pays: c.pays,
            ville: c.ville,
            lieu: c.lieu,
            conditions: c.conditions,
            gratuit: c.gratuit,
            tarif: c.tarif,
            statut: 'publie' as const,
            publieLe: new Date(),
            sourceUrl: c.source.url,
            sourceNom: c.source.nom,
            sourceVerifieeLe: verifieeCamps,
            inscriptionsOuvertes: false,
          };
          await tx.campagne.upsert({ where: { slug: c.slug }, create: { slug: c.slug, ...data }, update: data });
        }

        for (const c of conts.contenus) {
          const e = contenusExistants.get(c.slug);
          if (e && !(e.phaseTest && !e.reluLe)) continue;
          const data = {
            type: c.type,
            theme: c.theme,
            titre: c.titre,
            resume: c.resume,
            corps: { sections: c.sections } as Prisma.InputJsonValue,
            sources: c.sources as unknown as Prisma.InputJsonValue,
            motsCles: c.motsCles.map((m) => m.toLowerCase()),
            dureeMinutes: c.dureeMinutes,
            statut: 'publie' as const,
            phaseTest: true,
            publieLe: new Date(),
          };
          await tx.contenu.upsert({ where: { slug: c.slug }, create: { slug: c.slug, ...data }, update: data });
        }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
    console.log('\nImport terminé.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
