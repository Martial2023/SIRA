/** Deux projets : tests unitaires (sans base) et tests e2e (base PostgreSQL de test, .env.test).
 * Le délai des tests e2e (base distante possible) est fixé dans test/auth.e2e-spec.ts. */
const commun = { moduleFileExtensions: ['js', 'json', 'ts'], transform: { '^.+\\.ts$': 'ts-jest' }, testEnvironment: 'node' };
module.exports = {
  projects: [
    { ...commun, displayName: 'unit', rootDir: '.', roots: ['<rootDir>/src', '<rootDir>/prisma', '<rootDir>/test'], testRegex: '.*\\.spec\\.ts$' },
    { ...commun, displayName: 'e2e', rootDir: 'test', testRegex: '.*\\.e2e-spec\\.ts$', setupFiles: ['<rootDir>/environnement-isole.ts'] },
  ],
};
