import { randomBytes } from 'node:crypto';

/** Slug lisible et stable : « Dépistage VIH – Cotonou » → « depistage-vih-cotonou-k3f9q2 ». Jamais modifié ensuite. */
export function creerSlug(texte: string): string {
  const base = texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  const suffixe = randomBytes(4).readUInt32BE(0).toString(36).padStart(6, '0').slice(-6);
  return `${base || 'element'}-${suffixe}`;
}
