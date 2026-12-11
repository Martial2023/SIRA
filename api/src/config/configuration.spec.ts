import { chargerConfiguration } from './configuration';

describe('chargerConfiguration', () => {
  const base = { DATABASE_URL: 'postgresql://x@localhost/y' };
  const SMTP = { SMTP_URL: 'smtps://utilisateur:secret@smtp.example.org:465', EMAIL_EXPEDITEUR: 'Care4All <ne-pas-repondre@example.org>' };
  it('exige DATABASE_URL', () => {
    expect(() => chargerConfiguration({})).toThrow(/DATABASE_URL/);
  });
  it('cookie non sécurisé en développement, __Host- et Secure en production', () => {
    expect(chargerConfiguration({ ...base, NODE_ENV: 'development' }).session).toMatchObject({ nomCookie: 'c4a_session', cookieSecurise: false });
    const prod = chargerConfiguration({ ...base, ...SMTP, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://care4all.example' });
    expect(prod.session).toMatchObject({ nomCookie: '__Host-c4a_session', cookieSecurise: true });
    expect(prod.verificationEmailObligatoire).toBe(true);
  });
  it('refuse une origine HTTP en production', () => {
    expect(() => chargerConfiguration({ ...base, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'http://x' })).toThrow(/HTTPS/);
  });

  it('e-mails : désactivés sans SMTP_URL en développement, obligatoires en production', () => {
    expect(chargerConfiguration({ ...base }).email).toBeUndefined();
    expect(() => chargerConfiguration({ ...base, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example' })).toThrow(/SMTP_URL/);
    expect(chargerConfiguration({ ...base, ...SMTP }).email).toEqual({ smtpUrl: SMTP.SMTP_URL, expediteur: SMTP.EMAIL_EXPEDITEUR });
  });
  it('e-mails : « journal » réservé au développement et aux tests ; SMTP_URL et expéditeur valides', () => {
    expect(chargerConfiguration({ ...base, SMTP_URL: 'journal' }).email?.smtpUrl).toBe('journal');
    expect(() => chargerConfiguration({ ...base, SMTP_URL: 'journal', NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example' })).toThrow(/interdit/);
    expect(() => chargerConfiguration({ ...base, SMTP_URL: 'http://smtp.example.org' })).toThrow(/smtp:\/\//);
    expect(() => chargerConfiguration({ ...base, SMTP_URL: 'smtp://smtp.example.org' })).toThrow(/EMAIL_EXPEDITEUR/);
  });
  it('URL_APPLICATION : origine des liens envoyés, HTTPS en production', () => {
    expect(chargerConfiguration({ ...base }).urlApplication).toBe('http://localhost:5173');
    expect(chargerConfiguration({ ...base, URL_APPLICATION: 'https://app.example.org/chemin' }).urlApplication).toBe('https://app.example.org');
    expect(() => chargerConfiguration({ ...base, ...SMTP, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example', URL_APPLICATION: 'http://a.example' })).toThrow(/HTTPS/);
  });
});
