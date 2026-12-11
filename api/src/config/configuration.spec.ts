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
    it('délai et domaines contrôlés validés', () => {
      expect(() => chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '0' })).toThrow(/entier/);
      expect(() => chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '10', CONFIRMATION_TEST_DOMAINES: 'pas un domaine' })).toThrow(/invalide/);
      expect(chargerConfiguration({ ...dev, CONFIRMATION_TEST_AUTO_SECONDES: '10', CONFIRMATION_TEST_DOMAINES: '@essais.care4all.org' }).confirmationTest?.domaines).toContain('essais.care4all.org');
    });
    it('seules les adresses réservées aux tests (ou contrôlées) sont éligibles', () => {
      expect(adresseDeTest('aicha@care4all.test', DOMAINES_RESERVES)).toBe(true);
      expect(adresseDeTest('ong@exemple.example.org', DOMAINES_RESERVES)).toBe(true);
      expect(adresseDeTest('x@example.com', DOMAINES_RESERVES)).toBe(true);
      expect(adresseDeTest('quelquun@gmail.com', DOMAINES_RESERVES)).toBe(false);
      expect(adresseDeTest('pirate@nottest', DOMAINES_RESERVES)).toBe(false);
      expect(adresseDeTest('pirate@example.com.evil.org', DOMAINES_RESERVES)).toBe(false);
      expect(adresseDeTest('sans-arobase', DOMAINES_RESERVES)).toBe(false);
    });
  });
});
