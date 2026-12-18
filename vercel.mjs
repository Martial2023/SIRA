/**
 * Configuration Vercel de l'application web (dossier racine du dépôt).
 * `/api/*` est relayé vers l'API NestJS : le navigateur ne voit qu'une origine, donc le cookie de session
 * HttpOnly + SameSite=Lax fonctionne sans changement.
 * Variable à définir dans Vercel : API_ORIGINE (ex. https://mon-api.up.railway.app). Ce n'est pas un secret.
 */
const origine = process.env.API_ORIGINE?.trim();
if (!origine) throw new Error('API_ORIGINE manquante : adresse HTTPS de l’API NestJS (Vercel > Settings > Environment Variables)');
const url = new URL(origine);
if (url.protocol !== 'https:') throw new Error('API_ORIGINE doit être en HTTPS');

export const config = {
  framework: 'vite',
  buildCommand: 'VITE_API_URL=/api npm run build && npm run verifier:public',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:chemin*', destination: `${url.origin}/api/:chemin*` },
    // Adresses de l'application (React Router) ; les fichiers existants sont servis avant cette règle.
    { source: '/(.*)', destination: '/index.html' },
  ],
  // Les réponses de l'API dépendent de la session : jamais de copie dans le cache de Vercel.
  headers: [{ source: '/api/:chemin*', headers: [{ key: 'Vercel-CDN-Cache-Control', value: 'no-store' }] }],
};
