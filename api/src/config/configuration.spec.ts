import { adresseDeTest, chargerConfiguration, DOMAINES_RESERVES } from './configuration';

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
  it('hébergement : écoute locale et proxy local par défaut, réglables', () => {
    expect(chargerConfiguration(base)).toMatchObject({ hote: '127.0.0.1', proxyDeConfiance: 'loopback' });
    expect(chargerConfiguration({ ...base, HOTE: '::', PROXYS_DE_CONFIANCE: '2' })).toMatchObject({ hote: '::', proxyDeConfiance: 2 });
    expect(chargerConfiguration({ ...base, HOTE: '', PROXYS_DE_CONFIANCE: '' })).toMatchObject({ hote: '127.0.0.1', proxyDeConfiance: 'loopback' });
    for (const v of ['true', '0', '1.5', '9']) expect(() => chargerConfiguration({ ...base, PROXYS_DE_CONFIANCE: v })).toThrow(/PROXYS_DE_CONFIANCE/);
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
    expect(chargerConfiguration({ ...base, URL_APPLICATION: '', SMTP_URL: '', CONFIRMATION_TEST_AUTO_SECONDES: '' })).toMatchObject({ urlApplication: 'http://localhost:5173', email: undefined, confirmationTest: undefined });
    expect(chargerConfiguration({ ...base, URL_APPLICATION: 'https://app.example.org/chemin' }).urlApplication).toBe('https://app.example.org');
    expect(() => chargerConfiguration({ ...base, ...SMTP, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example', URL_APPLICATION: 'http://a.example' })).toThrow(/HTTPS/);
  });

  describe('approbation automatique des candidatures Studio (phase de test)', () => {
    const dev = { DATABASE_URL: 'postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb', NODE_ENV: 'development' };
    it('désactivée par défaut, activée explicitement hors production', () => {
      expect(chargerConfiguration(dev).approbationTest).toBeUndefined();
      expect(chargerConfiguration({ ...dev, APPROBATION_STUDIO_AUTO_SECONDES: '60' }).approbationTest).toEqual({ delaiSecondes: 60 });
    });
    it('interdite en production ; délai validé', () => {
      expect(() => chargerConfiguration({ ...dev, ...SMTP, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example', APPROBATION_STUDIO_AUTO_SECONDES: '60' })).toThrow(/interdit en production/);
      expect(() => chargerConfiguration({ ...dev, APPROBATION_STUDIO_AUTO_SECONDES: '0' })).toThrow(/entier/);
    });
  });

  describe('confirmation automatique des comptes de test', () => {
    const dev = { DATABASE_URL: 'postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/care4all_db?sslmode=require', NODE_ENV: 'development' };
    it('désactivée par défaut', () => {
      expect(chargerConfiguration(dev).confirmationTest).toBeUndefined();
    });
    it('activée explicitement en développement, sur une base de développement', () => {
      expect(chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '10' }).confirmationTest).toEqual({ delaiSecondes: 10, domaines: DOMAINES_RESERVES });
    });
    it('interdite en production, même si la variable est présente', () => {
      expect(() => chargerConfiguration({ ...dev, ...SMTP, NODE_ENV: 'production', ORIGINES_AUTORISEES: 'https://a.example', CONFIRMATION_TEST_AUTO_SECONDES: '10' })).toThrow(/interdit en production/);
    });
    it('refusée sur une base qui n’est pas une base de développement', () => {
      expect(() => chargerConfiguration({ ...dev, DATABASE_URL: 'postgresql://u:p@db.hebergeur.com/care4all_prod', CONFIRMATION_TEST_AUTO_SECONDES: '10' })).toThrow(/refusé/);
      expect(() => chargerConfiguration({ ...dev, DATABASE_URL: 'postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb', CONFIRMATION_TEST_AUTO_SECONDES: '10' })).toThrow(/refusé/);
    });
    it('délai validé ; aucune extension de la liste des domaines', () => {
      expect(() => chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '0' })).toThrow(/entier/);
      expect(() => chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '10', CONFIRMATION_TEST_DOMAINES: 'gmail.com' })).toThrow(/n’est plus accepté/);
    });
    it('seules care4all.test, example.com, example.net et example.org sont éligibles (correspondance exacte)', () => {
      expect(DOMAINES_RESERVES).toEqual(['care4all.test', 'example.com', 'example.net', 'example.org']);
      for (const ok of ['aicha@care4all.test', 'x@example.com', 'x@example.net', 'X@Example.ORG']) expect(adresseDeTest(ok)).toBe(true);
      for (const non of [
        'quelquun@gmail.com', 'a@yahoo.fr', 'a@entreprise.net', 'a@autre.test', 'a@sous.care4all.test', 'a@sous.example.org',
        'a@example.com.evil.org', 'a@care4all.test.evil.com', 'a@x.example', 'a@localhost', 'sans-arobase', '@care4all.test', 'a@b@care4all.test',
      ]) expect(adresseDeTest(non)).toBe(false);
    });
  });
});
