import { createHash, randomBytes } from 'node:crypto';

/** Jeton opaque aléatoire (256 bits) remis au navigateur ; seule son empreinte est stockée. */
export const nouveauJeton = () => randomBytes(32).toString('base64url');
export const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest('hex');
