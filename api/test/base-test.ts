import { readFileSync } from 'node:fs';

/**
 * Où les tests ont-ils le droit d'effacer des données ?
 * - soit une base dédiée `care4all_test` (PostgreSQL local) ;
 * - soit, avec une base UNIQUE (Neon `care4all_db`), le schéma dédié `care4all_test` : les données de
 *   développement restent dans le schéma `public`, que les tests ne touchent jamais.
 * Toute autre cible est refusée avant la moindre écriture.
 */
export function schemaDeTest(databaseUrl: string | undefined): string {
  let url: URL;
  try {
    url = new URL(databaseUrl ?? '');
  } catch {
    throw new Error('Tests : DATABASE_URL de test absente ou invalide (api/.env.test).');
  }
  const schema = url.searchParams.get('schema') ?? 'public';
  const base = url.pathname.replace(/^\//, '');
  if (schema === 'care4all_test' || base === 'care4all_test') return schema;
  throw new Error(
    `Tests refusés : la cible ${base} / schéma ${schema} n'est pas une cible de test. ` +
      'Utilisez ?schema=care4all_test (base unique) ou la base care4all_test.',
  );
}

const TABLES = ['SignalementCommunaute', 'ReponseCommunaute', 'QuestionCommunaute', 'InscriptionCampagne', 'Campagne', 'Contenu', 'Session', 'ReinitialisationMotDePasse', 'VerificationEmail', 'JustificatifCandidature', 'Adhesion', 'PageOrganisation', 'Organisation', 'Utilisateur'];

/** Nom de table qualifié par le schéma de test (le SQL brut n'utilise jamais le schéma par défaut). */
export const tableTest = (schema: string, table: string) => `"${schema}"."${table}"`;

export const sqlViderTest = (schema: string) => `TRUNCATE ${TABLES.map((t) => tableTest(schema, t)).join(', ')} CASCADE;`;

/** Lit DATABASE_URL dans un fichier .env (sans l'afficher). */
export function lireDatabaseUrl(fichier: string): string | undefined {
  const ligne = readFileSync(fichier, 'utf8')
    .split(/\r?\n/)
    .find((l) => /^\s*DATABASE_URL\s*=/.test(l));
  return ligne?.replace(/^\s*DATABASE_URL\s*=\s*/, '').replace(/^["']|["']$/g, '').trim();
}
