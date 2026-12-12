/**
 * Vérifie que la version publiée (`dist/`, produite par `npm run build`) ne contient rien du mode aperçu, de la confirmation automatique
 * des comptes de test (développement) ni de la console d'administration (application séparée).
 * Usage : npm run build && npm run verifier:public
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARQUEURS = ['MODE APERÇU', 'Profil fictif', 'c4a.apercu.profil', 'ONG Lumière Communautaire', 'Association Horizon Santé', 'apercu/moderation', 'Simuler la connexion MFA', 'confirmation de test en cours', '/auth/confirmation-test', 'Console d’administration', '/moderation/communaute', '/redaction/contenus'];
const dossier = 'dist/assets';
const trouves = [];
for (const f of readdirSync(dossier).filter((x) => x.endsWith('.js'))) {
  const texte = readFileSync(join(dossier, f), 'utf8');
  for (const m of MARQUEURS) if (texte.includes(m)) trouves.push(`${f} contient « ${m} »`);
}
if (trouves.length) {
  console.error('ÉCHEC : la version publiée contient du code du mode aperçu :\n' + trouves.join('\n'));
  process.exit(1);
}
console.log(`OK : aucun marqueur du mode aperçu dans ${dossier} (${MARQUEURS.length} marqueurs vérifiés).`);
