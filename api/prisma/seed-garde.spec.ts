import { baseAutoriseePourSeed } from './seed';

describe('baseAutoriseePourSeed', () => {
  it('accepte une base locale', () => {
    expect(baseAutoriseePourSeed('postgresql://u:p@localhost:5432/care4all_dev', 'development')).toBeNull();
  });
  it('accepte Neon pour care4all_dev, care4all_db et care4all_test', () => {
    expect(baseAutoriseePourSeed('postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/care4all_dev?sslmode=require', 'development')).toBeNull();
    expect(baseAutoriseePourSeed('postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/care4all_test?sslmode=require', 'test')).toBeNull();
    expect(baseAutoriseePourSeed('postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/care4all_db?sslmode=require', 'development')).toBeNull();
  });
  it('refuse une autre base Neon (ex. neondb, future production)', () => {
    expect(baseAutoriseePourSeed('postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb', 'development')).toMatch(/refusé/);
  });
  it('refuse un hôte distant quelconque, même nommé care4all_dev', () => {
    expect(baseAutoriseePourSeed('postgresql://u:p@db.exemple.com/care4all_dev', 'development')).toMatch(/refusé/);
    expect(baseAutoriseePourSeed('postgresql://u:p@neon.tech.pirate.com/care4all_dev', 'development')).toMatch(/refusé/);
  });
  it('refuse toujours la production', () => {
    expect(baseAutoriseePourSeed('postgresql://u:p@localhost/care4all_dev', 'production')).toMatch(/production/);
  });
});
