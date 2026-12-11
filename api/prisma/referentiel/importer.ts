/**
 * Import IDEMPOTENT du référentiel de fiches de référence publique (Bénin / Togo).
 *
 * Par défaut : SIMULATION (lecture seule). Le script valide le fichier JSON, lit les organisations
 * existantes dans Neon et affiche ce qui serait créé, mis à jour ou ignoré (doublons). Aucune écriture.
 *
 *   npm run referentiel:simuler                                 → simulation (base de .env)
 *   CONFIRMER_IMPORT_REFERENTIEL=oui npm run referentiel:importer → écriture réelle
 *
 * L'écriture réelle est refusée tant que la migration proposée (prisma/propositions/20261212000000_referentiel_public)
 * n'est pas appliquée. Garanties :
 * - ne supprime rien, ne touche à aucun utilisateur ni à aucune adhésion ;
 * - n'écrase jamais une organisation Studio : un slug, un site web ou un sigle déjà présents côté Studio = doublon ignoré ;
 * - origineProfil = reference_publique, statutVerification = brouillon (jamais approuvé), aucun membre, aucune campagne ;
 * - rejouable : une fiche de référence déjà importée est seulement mise à jour (contenu, source, date de vérification).
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOMAINES_ANNUAIRE } from '../../src/contrats/public.contrats';
import { avecDelaisDeConnexion } from '../../src/prisma/delais';

type Fiche = {
  slug: string;
  nom: string;
  type: 'ong' | 'expert' | 'structure';
  pays: string;
  ville: string | null;
  adresse: string | null;
  zonesAction: string[];
  accroche: string;
  description: string;
  mission: string;
  specialite: string;
  domaines: string[];
  services: string[];
  contacts: { email?: string; telephone?: string; siteWeb: string };
  source: { url: string; pages: string[] };
  aConfirmer: string[];
};
type Referentiel = { verifieeLe: string; organisations: Fiche[] };
type Existante = { id: string; slug: string; nom: string; statutVerification: string; siteWeb: string | null; origine: string | null };

const APPLIQUER = process.argv.includes('--appliquer');
const CHEMIN = join(__dirname, 'organisations-benin-togo.json');

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const domaine = (url: string | null | undefined) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '').toLowerCase() : null;
  } catch {
    return null;
  }
};
/** Sigle entre parenthèses (« (ABPF) ») ou premier mot en capitales d'au moins 3 lettres, hors mots génériques. */
const GENERIQUES = new Set(['ong', 'ngo', 'asbl', 'association']);
const sigle = (nom: string) => {
  const entre = /\(([A-Z][A-Z0-9-]{2,})\)/.exec(nom)?.[1];
  if (entre) return entre.toLowerCase();
  for (const m of nom.matchAll(/\b([A-Z][A-Z-]{2,})\b/g)) if (!GENERIQUES.has(m[1].toLowerCase())) return m[1].toLowerCase();
  return '';
};

function valider(r: Referentiel): string[] {
  const erreurs: string[] = [];
  const domaines = new Set<string>(DOMAINES_ANNUAIRE);
  const slugs = new Set<string>();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.verifieeLe)) erreurs.push('verifieeLe : date AAAA-MM-JJ attendue');
  for (const f of r.organisations) {
    const p = `[${f.slug}]`;
    if (!/^[a-z0-9-]{3,80}$/.test(f.slug)) erreurs.push(`${p} slug invalide`);
    if (slugs.has(f.slug)) erreurs.push(`${p} slug en double dans le fichier`);
    slugs.add(f.slug);
    if (!f.nom.trim()) erreurs.push(`${p} nom manquant`);
    if (!['Bénin', 'Togo'].includes(f.pays)) erreurs.push(`${p} pays hors périmètre`);
    for (const d of f.domaines) if (!domaines.has(d)) erreurs.push(`${p} domaine hors vocabulaire : ${d}`);
    for (const u of [f.contacts.siteWeb, f.source.url, ...f.source.pages]) if (!/^https:\/\//.test(u)) erreurs.push(`${p} URL non https : ${u}`);
    if (domaine(f.source.url) !== domaine(f.contacts.siteWeb)) erreurs.push(`${p} la source doit être le site officiel`);
    if (f.contacts.email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.contacts.email)) erreurs.push(`${p} e-mail invalide`);
  }
  return erreurs;
}

/** Contenu de page au même format que celui saisi dans le Studio (lu par vueActeur / vueFiche). */
const contenuPage = (f: Fiche) => ({
  identite: { nomPublic: f.nom, accroche: f.accroche },
  presentation: { description: f.description, mission: f.mission, objectifs: '', domaines: f.domaines, services: f.services, specialite: f.specialite },
  localisation: { pays: f.pays, ...(f.ville ? { ville: f.ville } : {}), ...(f.adresse ? { adresse: f.adresse } : {}), zonesAction: f.zonesAction },
  contacts: { ...(f.contacts.email ? { email: f.contacts.email } : {}), ...(f.contacts.telephone ? { telephone: f.contacts.telephone } : {}), siteWeb: f.contacts.siteWeb, reseaux: [] },
});

async function main() {
  const ref = JSON.parse(readFileSync(CHEMIN, 'utf8')) as Referentiel;
  const erreurs = valider(ref);
  if (erreurs.length) {
    console.error('Fichier de référentiel invalide :\n- ' + erreurs.join('\n- '));
    process.exit(1);
  }

  const prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  try {
    const colonnes = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'Organisation' AND column_name = 'origineProfil'`;
    const migrationAppliquee = Number(colonnes[0]?.n ?? 0) > 0;

    // Lecture seule : organisations existantes + site web publié ou en brouillon.
    const existantes = await prisma.$queryRawUnsafe<Existante[]>(`
      SELECT o.id, o.slug, o.nom, o."statutVerification"::text AS "statutVerification",
             COALESCE(p."contenuPublie"->'contacts'->>'siteWeb', p.contenu->'contacts'->>'siteWeb') AS "siteWeb",
             ${migrationAppliquee ? 'o."origineProfil"::text' : 'NULL'} AS origine
      FROM "Organisation" o LEFT JOIN "PageOrganisation" p ON p."organisationId" = o.id`);

    console.log(`Base : schéma « ${(await prisma.$queryRaw<{ s: string }[]>`SELECT current_schema() AS s`)[0].s} », ${existantes.length} organisation(s) existante(s).`);
    console.log(`Migration référentiel appliquée : ${migrationAppliquee ? 'oui' : 'NON'}\n`);

    const plan: { fiche: Fiche; action: 'creer' | 'mettre_a_jour' | 'ignorer'; motif: string; id?: string }[] = [];
    for (const f of ref.organisations) {
      const memeSlug = existantes.find((e) => e.slug === f.slug);
      if (memeSlug) {
        plan.push(memeSlug.origine === 'reference_publique'
          ? { fiche: f, action: 'mettre_a_jour', motif: 'fiche de référence déjà importée', id: memeSlug.id }
          : { fiche: f, action: 'ignorer', motif: `slug déjà utilisé par une organisation Studio (${memeSlug.nom})` });
        continue;
      }
      const d = domaine(f.contacts.siteWeb);
      const s = sigle(f.nom);
      const doublon = existantes.find((e) => (d && domaine(e.siteWeb) === d) || (s && sigle(e.nom) === s) || sansAccents(e.nom) === sansAccents(f.nom));
      plan.push(doublon
        ? { fiche: f, action: 'ignorer', motif: `doublon probable : « ${doublon.nom} » (${doublon.slug}, ${doublon.statutVerification})` }
        : { fiche: f, action: 'creer', motif: 'aucune organisation correspondante' });
    }

    for (const l of plan) console.log(`${l.action.toUpperCase().padEnd(14)} ${l.fiche.slug.padEnd(20)} ${l.fiche.pays.padEnd(6)} — ${l.motif}`);
    const compte = (a: string) => plan.filter((l) => l.action === a).length;
    console.log(`\nRésultat attendu : ${compte('creer')} création(s), ${compte('mettre_a_jour')} mise(s) à jour, ${compte('ignorer')} ignorée(s). Aucune suppression, aucun compte, aucune campagne.`);

    if (!APPLIQUER) {
      console.log('\nSIMULATION : aucune écriture effectuée.');
      return;
    }
    if (!migrationAppliquee) throw new Error('Écriture refusée : la migration 20261212000000_referentiel_public n’est pas appliquée sur ce schéma.');
    if (process.env.CONFIRMER_IMPORT_REFERENTIEL !== 'oui') throw new Error('Écriture refusée : définir CONFIRMER_IMPORT_REFERENTIEL=oui après validation du référentiel.');

    const verifieeLe = new Date(`${ref.verifieeLe}T12:00:00Z`);
    await prisma.$transaction(async (tx) => {
      for (const l of plan) {
        if (l.action === 'ignorer') continue;
        const f = l.fiche;
        const contenu = JSON.stringify(contenuPage(f));
        const champs = [f.nom, f.ville, f.pays, f.domaines, f.services, f.specialite || null, f.source.url, verifieeLe, f.source.pages] as const;
        let id = l.id;
        if (l.action === 'creer') {
          const r = await tx.$queryRaw<{ id: string }[]>`
            INSERT INTO "Organisation" (id, slug, nom, type, "statutVerification", ville, pays, domaines, services, specialite,
              "origineProfil", "statutRevendication", "statutEditorial", "sourceUrl", "sourceVerifieeLe", "sourcesConsultees", "modifieLe")
            VALUES (gen_random_uuid(), ${f.slug}, ${champs[0]}, ${f.type}::"TypeOrganisation", 'brouillon', ${champs[1]}, ${champs[2]},
              ${champs[3]}, ${champs[4]}, ${champs[5]}, 'reference_publique', 'non_revendique', 'publie', ${champs[6]}, ${champs[7]}, ${champs[8]}, now())
            RETURNING id`;
          id = r[0].id;
        } else {
          await tx.$executeRaw`
            UPDATE "Organisation" SET nom = ${champs[0]}, ville = ${champs[1]}, pays = ${champs[2]}, domaines = ${champs[3]}, services = ${champs[4]},
              specialite = ${champs[5]}, "sourceUrl" = ${champs[6]}, "sourceVerifieeLe" = ${champs[7]}, "sourcesConsultees" = ${champs[8]}, "modifieLe" = now()
            WHERE id = ${id}::uuid AND "origineProfil" = 'reference_publique'`;
        }
        await tx.$executeRaw`
          INSERT INTO "PageOrganisation" ("organisationId", statut, contenu, "contenuPublie", "publieLe", "misAJourLe")
          VALUES (${id}::uuid, 'publie', ${contenu}::jsonb, ${contenu}::jsonb, now(), now())
          ON CONFLICT ("organisationId") DO UPDATE SET contenu = EXCLUDED.contenu, "contenuPublie" = EXCLUDED."contenuPublie", "misAJourLe" = now()`;
      }
    }, { timeout: 60_000 });
    console.log('\nImport terminé.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
