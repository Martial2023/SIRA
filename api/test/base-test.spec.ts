import { schemaDeTest, sqlViderTest } from './base-test';

describe('schemaDeTest (garde des tests destructifs)', () => {
  it('base unique : accepte le schéma care4all_test', () => {
    expect(schemaDeTest('postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/care4all_db?sslmode=require&schema=care4all_test')).toBe('care4all_test');
  });
  it('base unique : refuse le schéma public (données de développement)', () => {
    expect(() => schemaDeTest('postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/care4all_db?sslmode=require')).toThrow(/refusés/);
    expect(() => schemaDeTest('postgresql://u:p@ep-x.neon.tech/care4all_db?schema=public')).toThrow(/refusés/);
  });
  it('local : accepte la base dédiée care4all_test', () => {
    expect(schemaDeTest('postgresql://u:p@localhost:5432/care4all_test?schema=public')).toBe('public');
  });
  it('refuse une URL absente', () => {
    expect(() => schemaDeTest(undefined)).toThrow(/absente/);
  });
  it('le vidage ne vise que le schéma de test', () => {
    const sql = sqlViderTest('care4all_test');
    expect(sql).toMatch(/^TRUNCATE ("care4all_test"\."\w+", )+"care4all_test"\."Utilisateur" CASCADE;$/);
    for (const table of ['InscriptionCampagne', 'Session', 'QuestionCommunaute']) expect(sql).toContain(`"care4all_test"."${table}"`);
  });
});
