/**
 * Délais de connexion adaptés à une base distante (Neon peut mettre quelques secondes à se réveiller).
 * N'ajoute que les paramètres absents : une valeur fixée dans DATABASE_URL reste prioritaire.
 */
export function avecDelaisDeConnexion(url: string | undefined): string | undefined {
  if (!url) return url;
  const ajouts = ['pool_timeout=30', 'connect_timeout=30'].filter((p) => !new RegExp(`[?&]${p.split('=')[0]}=`).test(url));
  if (!ajouts.length) return url;
  return url + (url.includes('?') ? '&' : '?') + ajouts.join('&');
}
