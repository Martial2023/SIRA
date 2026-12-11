/**
 * Bases autorisées : PostgreSQL local, ou Neon (hébergement provisoire) UNIQUEMENT pour les bases
 * nommées care4all_dev / care4all_db (développement) / care4all_test (tests). Toute autre base distante est refusée.
 */
export function baseAutoriseePourSeed(databaseUrl: string | undefined, env = process.env.NODE_ENV ?? 'development'): string | null {
  if (env === 'production') return 'Seed interdit en production.';
  let url: URL;
  try {
    url = new URL(databaseUrl ?? '');
  } catch {
    return 'DATABASE_URL invalide.';
  }
  if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return null;
  const base = url.pathname.replace(/^\//, '');
  if (url.hostname.endsWith('.neon.tech') && /^care4all_(dev|db|test)$/.test(base)) return null;
  return `Seed refusé : base non autorisée (${url.hostname}/${base}). Seules les bases locales ou Neon care4all_dev / care4all_db / care4all_test sont acceptées.`;
}
