import { chargerConfiguration } from './configuration';

describe('chargerConfiguration', () => {
  const base = { DATABASE_URL: 'postgresql://x@localhost/y' };
  it('exige DATABASE_URL', () => {
    expect(() => chargerConfiguration({})).toThrow(/DATABASE_URL/);
  });
  it('cookie non sécurisé en développement, __Host- et Secure en production', () => {
    expect(chargerConfiguration({ ...base, NODE_ENV: 'development' }).session).toMatchObject({ nomCookie: 'c4a_session', cookieSecurise: false });
    const prod = chargerConfiguration({ ...base, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://care4all.example' });
    expect(prod.session).toMatchObject({ nomCookie: '__Host-c4a_session', cookieSecurise: true });
    expect(prod.verificationEmailObligatoire).toBe(true);
  });
  it('refuse une origine HTTP en production', () => {
    expect(() => chargerConfiguration({ ...base, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'http://x' })).toThrow(/HTTPS/);
  });
});
