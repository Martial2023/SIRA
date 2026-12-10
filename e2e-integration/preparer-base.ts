import { execSync } from 'node:child_process';

/** Remet la base de TEST dans un état connu : migrations appliquées, tables vidées, comptes de test recréés. */
export const MOT_DE_PASSE_TEST = 'Motdepasse-e2e-1';

export default function preparerBase() {
  const options = { cwd: 'api', stdio: 'inherit' as const, env: { ...process.env, SEED_MOT_DE_PASSE: MOT_DE_PASSE_TEST } };
  execSync('npx dotenv -e .env.test -- prisma migrate deploy', options);
  execSync(
    'npx dotenv -e .env.test -- prisma db execute --stdin',
    { ...options, stdio: ['pipe', 'inherit', 'inherit'], input: 'TRUNCATE "Session", "ReinitialisationMotDePasse", "Adhesion", "PageOrganisation", "Organisation", "Utilisateur" CASCADE;' },
  );
  execSync('npx dotenv -e .env.test -- ts-node --transpile-only prisma/seed.ts', options);
}
