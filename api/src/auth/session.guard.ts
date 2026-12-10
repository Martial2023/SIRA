import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { erreurApi } from '../securite/erreurs';
import { SessionsService } from './sessions.service';
import { PUBLIC } from './decorateurs';
import { UtilisateursService } from './utilisateurs.service';

/**
 * Garde globale : toute route exige une session valide, sauf celles marquées `@Public()`.
 * L'utilisateur et ses rôles sont relus en base à chaque requête (aucune confiance dans le client).
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly utilisateurs: UtilisateursService,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const req = contexte.switchToHttp().getRequest<Request>();
    const res = contexte.switchToHttp().getResponse<Response>();
    const estPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC, [contexte.getHandler(), contexte.getClass()]);
    const jeton = req.cookies?.[this.sessions.nomCookie] as string | undefined;
    const resultat = await this.sessions.verifier(jeton);

    if (resultat.etat === 'valide') {
      const utilisateur = await this.utilisateurs.chargerContexte(resultat.utilisateurId);
      if (utilisateur) {
        req.utilisateur = utilisateur;
        req.sessionId = resultat.sessionId;
        return true;
      }
    }
    if (estPublic) return true;
    if (jeton) this.sessions.effacerCookie(res);
    if (resultat.etat === 'expiree') throw erreurApi(401, 'SESSION_EXPIREE', 'Votre session a expiré. Reconnectez-vous.');
    throw erreurApi(401, 'NON_AUTHENTIFIE', 'Connexion requise.');
  }
}
