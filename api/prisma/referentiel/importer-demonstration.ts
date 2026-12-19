/**
 * Import IDEMPOTENT de l'annuaire de DÉMONSTRATION (données FICTIVES de l'équipe Sira : 25 professionnels,
 * 14 structures, 8 campagnes), pour les tests et les démonstrations.
 *
 *   npm run demo:simuler                                   → simulation (lecture seule, base de .env)
 *   CONFIRMER_IMPORT_DEMO=oui npm run demo:importer        → écriture
 *   CONFIRMER_IMPORT_DEMO=oui npm run demo:retirer         → suppression de TOUTES les fiches de démonstration
 *
 * Garanties (doublées par des contraintes en base, migration 20261219000100) :
 * - origineProfil = demonstration : jamais « vérifiée », aucun membre, aucune source officielle invoquée ;
 * - campagnes fermées aux inscriptions ; aucun contact (ni téléphone, ni e-mail) n'est importé ;
 * - chaque nom porte « (démo) » et l'application affiche « Exemple fictif (démo) » ;
 * - jamais servies en production ; écriture refusée en production et sur une base non autorisée ;
 * - ne touche à AUCUNE fiche Studio ou référence publique (un slug déjà pris par une autre origine bloque l'import).
 */
import { Prisma, PrismaClient, TypeCampagne } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseAutoriseePourSeed } from '../../src/config/base-developpement';
import { DOMAINES_ANNUAIRE, DomaineAnnuaire, ThemeId } from '../../src/contrats/public.contrats';
import { avecDelaisDeConnexion } from '../../src/prisma/delais';

type Pro = {
  id: string; name: string; specialty: string; tags: string[]; city: string; district?: string; country: 'BJ' | 'TG';
  languages: string[]; hours?: string; teleconsultation?: boolean; description: string; demo: boolean;
};
type Structure = {
  id: string; name: string; type: string; specialty: string; tags: string[]; city: string; district?: string; country: 'BJ' | 'TG';
  hours?: string; services?: string; description: string; demo: boolean;
};
type Camp = { id: string; name: string; tags: string[]; city: string; country: 'BJ' | 'TG'; starts_at: string; ends_at: string; where: string; description: string; demo: boolean };
type Fichier = { professionals: Pro[]; facilities: Structure[]; campaigns: Camp[] };

const APPLIQUER = process.argv.includes('--appliquer');
const RETIRER = process.argv.includes('--retirer');
const PAYS = { BJ: 'Bénin', TG: 'Togo' } as const;
const AVERTISSEMENT = 'Exemple fictif de démonstration : cette fiche n’existe pas. Ne cherchez pas à la contacter.';
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Domaines de l'annuaire déduits des mots-clés (liste fermée de l'application). */
const REGLES_DOMAINES: [RegExp, DomaineAnnuaire][] = [
  [/paludisme|moustiquaire|tdr/, 'Paludisme'],
  [/vih|sida|ist\b/, 'VIH/sida et IST'],
  [/grossesse|cpn|maternite|accouchement|neonat|sage-femme|post-partum|allaitement|enfant|bebe|pediatr/, 'Santé maternelle et infantile'],
  [/vaccination/, 'Vaccination'],
  [/planification familiale|contraception/, 'Planification familiale'],
  [/hypertension|tension|diabete|glycemie|coeur|cœur|avc|drepanocytose|cardio/, 'Maladies non transmissibles'],
  [/sante mentale|depression|stress|anxiete|ecoute|deuil|addiction|psycho/, 'Soutien psychosocial'],
  [/urgences|hospitalisation|chirurgie|radiologie/, 'Soins hospitaliers'],
  [/diarrhee|sro/, 'Hygiène et assainissement'],
];
const domaines = (mots: string[]): DomaineAnnuaire[] => {
  const texte = norm(mots.join(' | '));
  const d = REGLES_DOMAINES.filter(([re]) => re.test(texte)).map(([, x]) => x);
  return [...new Set(d)].filter((x) => (DOMAINES_ANNUAIRE as readonly string[]).includes(x));
};
const theme = (c: Camp): ThemeId => {
  const t = norm(c.tags.join(' '));
  if (/paludisme|moustiquaire/.test(t)) return 'paludisme';
  if (/vih|ist|sida/.test(t)) return 'ist-vih';
  if (/planification|contraception/.test(t)) return 'sante-sexuelle';
  return 'prevention';
};
const typeCampagne = (c: Camp): TypeCampagne => (c.tags.some((t) => norm(t).includes('depistage')) ? 'depistage' : 'campagne');

type FicheDemo = {
  slug: string; nom: string; type: 'expert' | 'structure'; ville: string; pays: string; quartier?: string;
  specialite: string; domaines: string[]; services: string[]; description: string; accroche: string;
};

function versFiches(f: Fichier): FicheDemo[] {
  const pros = f.professionals.map((p): FicheDemo => ({
    slug: `demo-${p.id}`,
    nom: p.name,
    type: 'expert',
    ville: p.city,
    pays: PAYS[p.country],
    quartier: p.district,
    specialite: majuscule(p.specialty),
    domaines: domaines([p.specialty, ...p.tags]),
    services: p.tags.slice(0, 30),
    accroche: `${majuscule(p.specialty)} — exemple fictif (démo)`,
    description: [
      AVERTISSEMENT,
      p.description,
      p.hours ? `Horaires (fictifs) : ${p.hours}.` : '',
      p.languages.length ? `Langues : ${p.languages.join(', ')}.` : '',
      p.teleconsultation ? 'Téléconsultation proposée (fictif).' : '',
    ].filter(Boolean).join('\n\n'),
  }));
  const structures = f.facilities.map((s): FicheDemo => ({
    slug: `demo-${s.id}`,
    nom: s.name,
    type: 'structure',
    ville: s.city,
    pays: PAYS[s.country],
    quartier: s.district,
    specialite: majuscule(s.type),
    domaines: domaines([s.type, s.specialty, ...s.tags]),
    services: (s.services ? s.services.split(/,\s*/) : s.tags).map((x) => majuscule(x.trim())).filter(Boolean).slice(0, 30),
    accroche: `${majuscule(s.type)} — exemple fictif (démo)`,
    description: [AVERTISSEMENT, s.description, s.hours ? `Horaires (fictifs) : ${s.hours}.` : ''].filter(Boolean).join('\n\n'),
  }));
  return [...pros, ...structures];
}

const contenuPage = (f: FicheDemo) => ({
  identite: { nomPublic: f.nom, accroche: f.accroche },
  presentation: { description: f.description, mission: '', objectifs: '', domaines: f.domaines, services: f.services, specialite: f.specialite },
  localisation: { pays: f.pays, ville: f.ville, ...(f.quartier ? { adresse: `Quartier ${f.quartier} (fictif)` } : {}), zonesAction: [f.ville] },
  contacts: { reseaux: [] }, // aucun contact : la fiche n'existe pas
});

/** Organisateur d'une campagne : la structure fictive citée dans « where », sinon une structure fictive de la ville. */
function organisateur(c: Camp, f: Fichier): string | null {
  const citee = f.facilities.find((s) => norm(c.where).includes(norm(s.name.replace(/\s*\(démo\)\s*$/, ''))));
  const memeVille = f.facilities.find((s) => s.city === c.city && s.type !== 'pharmacie');
  const s = citee ?? memeVille;
  return s ? `demo-${s.id}` : null;
}

function valider(f: Fichier): string[] {
  const e: string[] = [];
  const ids = new Set<string>();
  for (const x of [...f.professionals, ...f.facilities, ...f.campaigns]) {
    if (!/^[a-z0-9-]{3,60}$/.test(x.id) || ids.has(x.id)) e.push(`identifiant invalide ou en double : ${x.id}`);
    ids.add(x.id);
    if (x.demo !== true) e.push(`${x.id} : « demo: true » obligatoire (ce script n'importe QUE des données fictives)`);
    if (!/\(démo\)/.test(x.name)) e.push(`${x.id} : le nom doit porter « (démo) »`);
    if (!PAYS[x.country]) e.push(`${x.id} : pays inconnu ${x.country}`);
  }
  for (const c of f.campaigns) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.starts_at) || !/^\d{4}-\d{2}-\d{2}$/.test(c.ends_at) || c.ends_at < c.starts_at) e.push(`${c.id} : dates invalides`);
    if (!organisateur(c, f)) e.push(`${c.id} : aucune structure de démonstration à ${c.city} pour l'organiser`);
  }
  return e;
}

async function main() {
  const fichier = JSON.parse(readFileSync(join(__dirname, 'annuaire-demonstration.json'), 'utf8')) as Fichier;
  const erreurs = valider(fichier);
  if (erreurs.length) throw new Error(`Fichier refusé :\n- ${erreurs.join('\n- ')}`);
  const fiches = versFiches(fichier);
  const prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  try {
    const slugs = [...fiches.map((f) => f.slug), ...fichier.campaigns.map((c) => `demo-${c.id}`)];
    const autres = await prisma.organisation.findMany({ where: { slug: { in: slugs }, origineProfil: { not: 'demonstration' } }, select: { slug: true } });
    if (autres.length) throw new Error(`Slugs déjà utilisés par de vraies fiches : ${autres.map((o) => o.slug).join(', ')}`);
    const existantes = new Set((await prisma.organisation.findMany({ where: { origineProfil: 'demonstration' }, select: { slug: true } })).map((o) => o.slug));

    if (RETIRER) {
      console.log(`${existantes.size} fiche(s) de démonstration en base (leurs campagnes sont supprimées avec elles).`);
    } else {
      for (const f of fiches) console.log(`${existantes.has(f.slug) ? 'METTRE_A_JOUR' : 'CREER'.padEnd(13)} ${f.type.padEnd(9)} ${f.nom} — ${f.ville}`);
      for (const c of fichier.campaigns) console.log(`CAMPAGNE      ${c.name} — ${c.city} (${c.starts_at} → ${c.ends_at}), organisée par ${organisateur(c, fichier)}`);
      console.log(`\nFiches : ${fiches.length} (${fichier.professionals.length} professionnels, ${fichier.facilities.length} structures). Campagnes : ${fichier.campaigns.length}.`);
    }
    if (!APPLIQUER && !RETIRER) return console.log('SIMULATION : aucune écriture effectuée.');

    if (process.env.NODE_ENV === 'production') throw new Error('Écriture refusée en production.');
    const refus = baseAutoriseePourSeed(process.env.DATABASE_URL, process.env.NODE_ENV ?? 'development');
    if (refus) throw new Error(`Écriture refusée : ${refus}`);
    if (process.env.CONFIRMER_IMPORT_DEMO !== 'oui') throw new Error('Écriture refusée : définir CONFIRMER_IMPORT_DEMO=oui.');

    if (RETIRER) {
      const r = await prisma.organisation.deleteMany({ where: { origineProfil: 'demonstration' } });
      return console.log(`${r.count} fiche(s) de démonstration supprimée(s).`);
    }

    await prisma.$transaction(
      async (tx) => {
        const ids = new Map<string, string>();
        for (const f of fiches) {
          const champs = { nom: f.nom, type: f.type, ville: f.ville, pays: f.pays, domaines: f.domaines, services: f.services, specialite: f.specialite };
          const org = await tx.organisation.upsert({
            where: { slug: f.slug },
            create: { slug: f.slug, ...champs, origineProfil: 'demonstration', statutVerification: 'brouillon', statutEditorial: 'publie' },
            update: champs,
          });
          ids.set(f.slug, org.id);
          const contenu = contenuPage(f) as Prisma.InputJsonValue;
          await tx.pageOrganisation.upsert({
            where: { organisationId: org.id },
            create: { organisationId: org.id, statut: 'publie', contenu, contenuPublie: contenu, publieLe: new Date() },
            update: { contenu, contenuPublie: contenu },
          });
        }
        for (const c of fichier.campaigns) {
          const data = {
            organisationId: ids.get(organisateur(c, fichier)!)!,
            titre: c.name,
            description: `${AVERTISSEMENT.replace('cette fiche', 'cette campagne')}\n\n${c.description}`,
            type: typeCampagne(c),
            theme: theme(c),
            debut: new Date(`${c.starts_at}T08:00:00+01:00`),
            fin: new Date(`${c.ends_at}T18:00:00+01:00`),
            pays: PAYS[c.country],
            ville: c.city,
            lieu: c.where,
            gratuit: true,
            statut: 'publie' as const,
            publieLe: new Date(),
            inscriptionsOuvertes: false,
          };
          await tx.campagne.upsert({ where: { slug: `demo-${c.id}` }, create: { slug: `demo-${c.id}`, ...data }, update: data });
        }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
    console.log('\nImport de démonstration terminé.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
