import { baseAutoriseePourSeed } from './base-developpement';

/**
 * Configuration lue depuis l'environnement, validée au démarrage (l'API refuse de démarrer si elle est incohérente).
 */
export interface Configuration {
  environnement: 'development' | 'test' | 'production';
  port: number;
  /** Adresse d'écoute : 127.0.0.1 par défaut ; « :: » (IPv4 et IPv6) dans l'image Docker. */
  hote: string;
  /** Proxys de confiance devant l'API (adresse IP réelle des visiteurs) : machine locale, ou nombre de proxys de l'hébergeur. */
  proxyDeConfiance: 'loopback' | number;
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
  /**
   * Confirmation automatique des comptes de TEST (développement uniquement, en attendant un fournisseur d'e-mails).
   * Activée seulement par CONFIRMATION_TEST_AUTO_SECONDES, jamais en production, jamais sur une base autre que
   * locale ou Neon de développement/test, et seulement pour des adresses réservées aux tests.
   */
  confirmationTest?: { delaiSecondes: number; domaines: readonly string[] };
  /**
   * PHASE DE TEST : une candidature Studio est approuvée automatiquement après ce délai (pas encore d'équipe de
   * vérification). Activée seulement par APPROBATION_STUDIO_AUTO_SECONDES, jamais en production. Seules les
   * candidatures déposées pendant que le réglage est actif sont concernées (date enregistrée dans le dossier).
   */
  approbationTest?: { delaiSecondes: number };
  /**
   * Passerelle vers l'agent Sira (API de l'équipe IA). Absente : Sira est annoncée « non connectée », rien n'est simulé.
   * La clé de service ne quitte jamais le serveur Care4All.
   */
  sira?: { url: string; cle: string };
}

/**
 * Seuls domaines éligibles à la confirmation automatique (liste FERMÉE, correspondance exacte, sans sous-domaine) :
 * `care4all.test` (TLD .test réservé, RFC 6761) et les domaines de documentation réservés (RFC 2606).
 */
export const DOMAINES_RESERVES = ['care4all.test', 'example.com', 'example.net', 'example.org'] as const;

/** L'adresse appartient-elle exactement à l'un des domaines réservés aux tests ? */
export function adresseDeTest(email: string, domaines: readonly string[] = DOMAINES_RESERVES): boolean {
  const morceaux = email.trim().toLowerCase().split('@');
  if (morceaux.length !== 2 || !morceaux[0]) return false;
  return domaines.includes(morceaux[1]);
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
    hote: env.HOTE?.trim() || '127.0.0.1',
    proxyDeConfiance: proxyDeConfiance(env.PROXYS_DE_CONFIANCE?.trim()),
    originesAutorisees,
    session: {
      dureeJours: entier(env.SESSION_DUREE_JOURS, 7),
      inactiviteHeures: entier(env.SESSION_INACTIVITE_HEURES, 72),
      // En production (HTTPS) : préfixe __Host- (cookie lié à l'hôte, Secure, Path=/)
      nomCookie: production ? '__Host-c4a_session' : 'c4a_session',
      cookieSecurise: production,
    },
    verificationEmailObligatoire: env.VERIFICATION_EMAIL_OBLIGATOIRE === 'true' || production,
    // Variable vide = non définie (les tests e2e neutralisent ainsi les réglages de développement de api/.env)
    urlApplication: urlApplication(env.URL_APPLICATION?.trim() || originesAutorisees[0], production),
    email: configurationEmail(env, production),
    confirmationTest: configurationConfirmationTest(env, environnement),
    approbationTest: configurationApprobationTest(env, environnement),
    sira: configurationSira(env, production),
  };
}

function proxyDeConfiance(valeur: string | undefined): Configuration['proxyDeConfiance'] {
  if (!valeur) return 'loopback';
  if (!/^[1-5]$/.test(valeur)) throw new Error('PROXYS_DE_CONFIANCE : entier de 1 à 5 attendu (nombre de proxys devant l’API)');
  return Number(valeur);
}

function configurationSira(env: NodeJS.ProcessEnv, production: boolean): Configuration['sira'] {
  const url = env.SIRA_API_URL?.trim();
  const cle = env.SIRA_API_KEY?.trim();
  if (!url && !cle) return undefined;
  if (!url || !cle) throw new Error('SIRA_API_URL et SIRA_API_KEY vont ensemble : renseigner les deux, ou aucune');
  const u = new URL(url);
  if ((production || !['localhost', '127.0.0.1'].includes(u.hostname)) && u.protocol !== 'https:') throw new Error('SIRA_API_URL doit être en HTTPS');
  return { url: u.origin, cle };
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

function configurationConfirmationTest(env: NodeJS.ProcessEnv, environnement: Configuration['environnement']): Configuration['confirmationTest'] {
  const valeur = env.CONFIRMATION_TEST_AUTO_SECONDES?.trim();
  if (!valeur) return undefined;
  if (environnement === 'production') throw new Error('CONFIRMATION_TEST_AUTO_SECONDES est interdit en production');
  const refus = baseAutoriseePourSeed(env.DATABASE_URL, environnement);
  if (refus) throw new Error(`CONFIRMATION_TEST_AUTO_SECONDES refusé : ${refus}`);
  const delaiSecondes = Number(valeur);
  if (!Number.isInteger(delaiSecondes) || delaiSecondes < 1 || delaiSecondes > 300) throw new Error('CONFIRMATION_TEST_AUTO_SECONDES : entier de 1 à 300 attendu');
  // Liste fermée : aucune variable ne permet d'ajouter un domaine (pas d'adresse réelle confirmée automatiquement).
  if (env.CONFIRMATION_TEST_DOMAINES) throw new Error('CONFIRMATION_TEST_DOMAINES n’est plus accepté : seuls care4all.test, example.com, example.net et example.org sont éligibles');
  return { delaiSecondes, domaines: DOMAINES_RESERVES };
}

function configurationApprobationTest(env: NodeJS.ProcessEnv, environnement: Configuration['environnement']): Configuration['approbationTest'] {
  const valeur = env.APPROBATION_STUDIO_AUTO_SECONDES?.trim();
  if (!valeur) return undefined;
  if (environnement === 'production') throw new Error('APPROBATION_STUDIO_AUTO_SECONDES est interdit en production');
  const delaiSecondes = Number(valeur);
  if (!Number.isInteger(delaiSecondes) || delaiSecondes < 1 || delaiSecondes > 600) throw new Error('APPROBATION_STUDIO_AUTO_SECONDES : entier de 1 à 600 attendu');
  return { delaiSecondes };
}

export const CONFIGURATION = Symbol('CONFIGURATION');
