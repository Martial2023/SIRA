/**
 * Comptes de TEST pour le développement local (idempotent : relançable sans doublon).
 *
 * Sécurité :
 * - refuse de s'exécuter hors développement ou sur une base qui n'est pas locale ;
 * - aucun mot de passe n'est écrit dans le code : il vient de SEED_MOT_DE_PASSE, sinon il est généré
 *   aléatoirement et écrit dans api/COMPTES-TEST.local.md (ignoré par Git) ;
 * - aucun compte administrateur n'est créé ;
 * - toutes les personnes et organisations sont fictives et marquées `compteDeTest`.
 */
import { PrismaClient, RoleGlobal, RoleMembre, StatutVerification, TypeOrganisation } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OPTIONS_ARGON2 } from '../src/auth/auth.service';
import { avecDelaisDeConnexion } from '../src/prisma/delais';

const FICHIER_COMPTES = join(__dirname, '..', 'COMPTES-TEST.local.md');

/**
 * Bases autorisées : PostgreSQL local, ou Neon (hébergement provisoire) UNIQUEMENT pour les bases
 * nommées care4all_dev / care4all_db (développement) / care4all_test (tests). Toute autre base distante est refusée.
 */
export function baseAutoriseePourSeed(databaseUrl: string | undefined, env = process.env.NODE_ENV ?? 'development'): string | null {
  if (env === 'production') return 'Seed interdit en production.';
  let url: URL;
  try {
    url = new URL(databaseUrl ?? '');
  } catch {
    return 'DATABASE_URL invalide.';
  }
  if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return null;
  const base = url.pathname.replace(/^\//, '');
  if (url.hostname.endsWith('.neon.tech') && /^care4all_(dev|db|test)$/.test(base)) return null;
  return `Seed refusé : base non autorisée (${url.hostname}/${base}). Seules les bases locales ou Neon care4all_dev / care4all_db / care4all_test sont acceptées.`;
}

function verifierEnvironnement() {
  const refus = baseAutoriseePourSeed(process.env.DATABASE_URL);
  if (refus) throw new Error(refus);
}

function motDePasseDeTest(): string {
  if (process.env.SEED_MOT_DE_PASSE) return process.env.SEED_MOT_DE_PASSE;
  if (existsSync(FICHIER_COMPTES)) {
    const existant = /Mot de passe commun : `([^`]+)`/.exec(readFileSync(FICHIER_COMPTES, 'utf8'))?.[1];
    if (existant) return existant;
  }
  return `Test-${randomBytes(9).toString('base64url')}-7`;
}

interface CompteTest {
  email: string;
  prenom: string;
  nom: string;
  roles: RoleGlobal[];
  profil: string;
  organisation?: { slug: string; nom: string; type: TypeOrganisation; statut: StatutVerification; role: RoleMembre };
}

export const COMPTES_TEST: CompteTest[] = [
  { email: 'citoyen@care4all.test', prenom: 'Aïcha', nom: 'Citoyenne (test)', roles: ['citoyen'], profil: 'Citoyen : PWA uniquement' },
  {
    email: 'ong.attente@care4all.test', prenom: 'Koffi', nom: 'Gestionnaire (test)', roles: ['citoyen'], profil: 'ONG en attente : suivi de candidature uniquement',
    organisation: { slug: 'test-association-horizon-sante', nom: 'Association Horizon Santé (fictive)', type: 'ong', statut: 'en_verification', role: 'proprietaire' },
  },
  {
    email: 'ong.approuvee@care4all.test', prenom: 'Mariam', nom: 'Gestionnaire (test)', roles: ['citoyen'], profil: 'Gestionnaire d’ONG approuvée : espace de son ONG',
    organisation: { slug: 'test-ong-lumiere-communautaire', nom: 'ONG Lumière Communautaire (fictive)', type: 'ong', statut: 'approuve', role: 'proprietaire' },
  },
  {
    email: 'ong.b@care4all.test', prenom: 'Bio', nom: 'Gestionnaire (test)', roles: ['citoyen'], profil: 'Gestionnaire d’une SECONDE ONG approuvée (test d’isolement A/B)',
    organisation: { slug: 'test-ong-riviere-solidaire', nom: 'ONG Rivière Solidaire (fictive)', type: 'ong', statut: 'approuve', role: 'proprietaire' },
  },
  {
    email: 'expert@care4all.test', prenom: 'Sénan', nom: 'Expert (test)', roles: ['citoyen'], profil: 'Expert de santé approuvé',
    organisation: { slug: 'test-dr-senan', nom: 'Dr Sénan — santé publique (fictif)', type: 'expert', statut: 'approuve', role: 'proprietaire' },
  },
  {
    email: 'structure@care4all.test', prenom: 'Rachidatou', nom: 'Responsable (test)', roles: ['citoyen'], profil: 'Responsable de structure sanitaire approuvée',
    organisation: { slug: 'test-centre-les-palmiers', nom: 'Centre de santé Les Palmiers (fictif)', type: 'structure', statut: 'approuve', role: 'proprietaire' },
  },
  { email: 'moderateur@care4all.test', prenom: 'Modérateur', nom: 'Test', roles: ['citoyen', 'moderateur'], profil: 'Modérateur de test : outils de vérification' },
  { email: 'relecteur@care4all.test', prenom: 'Relecteur', nom: 'Santé (test)', roles: ['citoyen', 'relecteur_sante'], profil: 'Relecteur santé de test : relecture des contenus Santé & Conseils (aucun contenu réel)' },
];

export async function semer(prisma: PrismaClient, motDePasse: string) {
  const hash = await argon2.hash(motDePasse, OPTIONS_ARGON2);
  const maintenant = new Date();
  for (const c of COMPTES_TEST) {
    const u = await prisma.utilisateur.upsert({
      where: { email: c.email },
      create: {
        email: c.email, prenom: c.prenom, nom: c.nom, roles: c.roles, motDePasseHash: hash, emailVerifie: true, compteDeTest: true,
        conditionsAccepteesLe: maintenant, confidentialiteAccepteeLe: maintenant,
      },
      update: { prenom: c.prenom, nom: c.nom, roles: c.roles, motDePasseHash: hash, emailVerifie: true, compteDeTest: true },
    });
    if (c.organisation) {
      const o = c.organisation;
      const org = await prisma.organisation.upsert({
        where: { slug: o.slug },
        create: { slug: o.slug, nom: o.nom, type: o.type, statutVerification: o.statut },
        update: { nom: o.nom, type: o.type, statutVerification: o.statut },
      });
      await prisma.adhesion.upsert({
        where: { utilisateurId_organisationId: { utilisateurId: u.id, organisationId: org.id } },
        create: { utilisateurId: u.id, organisationId: org.id, role: o.role },
        update: { role: o.role },
      });
    }
  }
}

async function principal() {
  verifierEnvironnement();
  const prisma = new PrismaClient({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  const motDePasse = motDePasseDeTest();
  try {
    await semer(prisma, motDePasse);
  } finally {
    await prisma.$disconnect();
  }
  // Seul l'environnement de développement documente ses identifiants (les tests utilisent leur propre mot de passe).
  if ((process.env.NODE_ENV ?? 'development') !== 'development') {
    console.log(`${COMPTES_TEST.length} comptes de test prêts (${process.env.NODE_ENV}).`);
    return;
  }
  const lignes = COMPTES_TEST.map((c) => `| \`${c.email}\` | ${c.profil} | ${c.organisation ? `${c.organisation.nom} — ${c.organisation.statut}` : '—'} |`);
  writeFileSync(
    FICHIER_COMPTES,
    [
      '# Comptes de test Care4All (DÉVELOPPEMENT LOCAL UNIQUEMENT)',
      '',
      '> Fichier généré par `npm run db:seed`, ignoré par Git. Ne pas partager. Données entièrement fictives.',
      '',
      `Mot de passe commun : \`${motDePasse}\``,
      '',
      '| E-mail | Profil | Organisation |',
      '|---|---|---|',
      ...lignes,
      '',
    ].join('\n'),
    'utf8',
  );
  console.log(`${COMPTES_TEST.length} comptes de test prêts. Identifiants : api/COMPTES-TEST.local.md`);
}

if (require.main === module) {
  principal().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
