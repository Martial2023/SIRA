import type { ContexteUtilisateur } from './utilisateurs.service';

declare module 'express-serve-static-core' {
  interface Request {
    utilisateur?: ContexteUtilisateur;
    sessionId?: string;
  }
}
