import { execSync } from 'node:child_process';
import { lireDatabaseUrl, schemaDeTest, sqlViderTest, tableTest } from '../api/test/base-test';

/** Mot de passe des comptes de test recréés pour ces tests (base ou schéma de TEST uniquement). */
export const MOT_DE_PASSE_TEST = 'Motdepasse-e2e-1';

/** Schéma de test lu dans api/.env.test ; lève une erreur si la cible n'est pas dédiée aux tests. */
export const SCHEMA_TEST = () => schemaDeTest(lireDatabaseUrl('api/.env.test'));
export const table = (nom: string) => tableTest(SCHEMA_TEST(), nom);

/** Exécute du SQL sur la cible de test (api/.env.test). */
export function sqlTest(requete: string) {
  execSync('npx dotenv -e .env.test -- prisma db execute --stdin --schema prisma/schema.prisma', { cwd: 'api', input: requete, stdio: ['pipe', 'ignore', 'inherit'] });
}

/** Remet la cible de TEST dans un état connu : migrations appliquées, tables vidées, comptes de test recréés. */
export default function preparerBase() {
  const schema = SCHEMA_TEST(); // vérifié AVANT toute écriture
  const options = { cwd: 'api', stdio: 'inherit' as const, env: { ...process.env, SEED_MOT_DE_PASSE: MOT_DE_PASSE_TEST } };
  execSync('npx dotenv -e .env.test -- prisma migrate deploy', options);
  sqlTest(sqlViderTest(schema));
  execSync('npx dotenv -e .env.test -- ts-node --transpile-only prisma/seed.ts', options);
}
