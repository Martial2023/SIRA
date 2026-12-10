/**
 * Configuration lue depuis l'environnement, validée au démarrage (l'API refuse de démarrer si elle est incohérente).
 */
export interface Configuration {
  environnement: 'development' | 'test' | 'production';
  port: number;
  originesAutorisees: string[];
  session: { dureeJours: number; inactiviteHeures: number; nomCookie: string; cookieSecurise: boolean };
  verificationEmailObligatoire: boolean;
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
  };
}

export const CONFIGURATION = Symbol('CONFIGURATION');
