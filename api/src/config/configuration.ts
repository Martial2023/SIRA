/**
 * Configuration lue depuis l'environnement, validée au démarrage (l'API refuse de démarrer si elle est incohérente).
 */
export interface Configuration {
  environnement: 'development' | 'test' | 'production';
  port: number;
  originesAutorisees: string[];
  session: { dureeJours: number; inactiviteHeures: number; nomCookie: string; cookieSecurise: boolean };
  verificationEmailObligatoire: boolean;
  /** Adresse publique de l'application (liens envoyés par e-mail). */
  urlApplication: string;
  /**
   * Envoi d'e-mails (SMTP). Absent : aucun e-mail n'est envoyé et l'API le dit (jamais de faux « e-mail envoyé »).
   * `smtpUrl` = « journal » (développement et tests uniquement) : messages gardés en mémoire et résumés dans le journal.
   */
  email?: { smtpUrl: string; expediteur: string };
}

export function chargerConfiguration(env: NodeJS.ProcessEnv = process.env): Configuration {
  const environnement = (env.NODE_ENV ?? 'development') as Configuration['environnement'];
  if (!['development', 'test', 'production'].includes(environnement)) throw new Error(`NODE_ENV invalide : ${environnement}`);
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL manquante (voir api/.env.example)');
  const production = environnement === 'production';
  const originesAutorisees = (env.ORIGINES_AUTORISEES ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (production && originesAutorisees.some((o) => o.startsWith('http://'))) throw new Error('En production, les origines doivent être en HTTPS');
  const entier = (v: string | undefined, defaut: number) => {
    const n = v ? Number(v) : defaut;
    if (!Number.isFinite(n) || n <= 0) throw new Error(`Valeur numérique invalide : ${v}`);
    return n;
  };
  return {
    environnement,
    port: entier(env.PORT, 3000),
    originesAutorisees,
    session: {
      dureeJours: entier(env.SESSION_DUREE_JOURS, 7),
      inactiviteHeures: entier(env.SESSION_INACTIVITE_HEURES, 72),
      // En production (HTTPS) : préfixe __Host- (cookie lié à l'hôte, Secure, Path=/)
      nomCookie: production ? '__Host-c4a_session' : 'c4a_session',
      cookieSecurise: production,
    },
    verificationEmailObligatoire: env.VERIFICATION_EMAIL_OBLIGATOIRE === 'true' || production,
    urlApplication: urlApplication(env.URL_APPLICATION ?? originesAutorisees[0], production),
    email: configurationEmail(env, production),
  };
}

function urlApplication(valeur: string | undefined, production: boolean): string {
  if (!valeur) throw new Error('URL_APPLICATION manquante');
  const u = new URL(valeur);
  if (production && u.protocol !== 'https:') throw new Error('En production, URL_APPLICATION doit être en HTTPS');
  return u.origin;
}

function configurationEmail(env: NodeJS.ProcessEnv, production: boolean): Configuration['email'] {
  const smtpUrl = env.SMTP_URL?.trim();
  const expediteur = env.EMAIL_EXPEDITEUR?.trim();
  if (!smtpUrl) {
    // Sans envoi d'e-mails, personne ne pourrait confirmer son adresse ni réinitialiser son mot de passe.
    if (production) throw new Error('En production, SMTP_URL et EMAIL_EXPEDITEUR sont obligatoires (envoi des e-mails)');
    return undefined;
  }
  if (smtpUrl === 'journal') {
    if (production) throw new Error('SMTP_URL=journal est interdit en production');
    return { smtpUrl, expediteur: expediteur || 'Care4All <ne-pas-repondre@care4all.test>' };
  }
  if (!/^smtps?:\/\//.test(smtpUrl)) throw new Error('SMTP_URL doit commencer par smtp:// ou smtps://');
  if (!expediteur) throw new Error('EMAIL_EXPEDITEUR manquant (ex. « Care4All <ne-pas-repondre@votre-domaine> »)');
  return { smtpUrl, expediteur };
}

export const CONFIGURATION = Symbol('CONFIGURATION');
