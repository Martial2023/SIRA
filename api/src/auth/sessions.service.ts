import { Inject, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { Configuration, CONFIGURATION } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { empreinte, nouveauJeton } from '../securite/jetons';

export type ResultatSession =
  | { etat: 'valide'; sessionId: string; utilisateurId: string }
  | { etat: 'expiree' }
  | { etat: 'absente' };

const MAJ_ACTIVITE_MS = 5 * 60 * 1000;

/**
 * Sessions serveur stockées dans PostgreSQL. Le cookie ne contient qu'un jeton opaque :
 * aucune donnée d'identité ni de rôle n'est lisible ou modifiable côté navigateur.
 */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  get nomCookie() {
    return this.config.session.nomCookie;
  }

  async ouvrir(utilisateurId: string, agentUtilisateur: string | undefined, res: Response) {
    const jeton = nouveauJeton();
    const expireLe = new Date(Date.now() + this.config.session.dureeJours * 86_400_000);
    await this.prisma.session.create({
      data: { jetonEmpreinte: empreinte(jeton), utilisateurId, expireLe, agentUtilisateur: agentUtilisateur?.slice(0, 300) },
    });
    res.cookie(this.nomCookie, jeton, {
      httpOnly: true,
      secure: this.config.session.cookieSecurise,
      sameSite: 'lax',
      path: '/',
      expires: expireLe,
    });
  }

  async verifier(jeton: string | undefined): Promise<ResultatSession> {
    if (!jeton) return { etat: 'absente' };
    const session = await this.prisma.session.findUnique({ where: { jetonEmpreinte: empreinte(jeton) } });
    if (!session || session.revoqueeLe) return { etat: 'absente' };
    const maintenant = Date.now();
    const inactiviteMax = this.config.session.inactiviteHeures * 3_600_000;
    if (session.expireLe.getTime() <= maintenant || session.derniereActiviteLe.getTime() + inactiviteMax <= maintenant) {
      return { etat: 'expiree' };
    }
    if (maintenant - session.derniereActiviteLe.getTime() > MAJ_ACTIVITE_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { derniereActiviteLe: new Date() } });
    }
    return { etat: 'valide', sessionId: session.id, utilisateurId: session.utilisateurId };
  }

  /** Révoque la session correspondant au jeton (sans effet si elle n'existe pas). */
  async revoquer(jeton: string | undefined) {
    if (!jeton) return;
    await this.prisma.session.updateMany({ where: { jetonEmpreinte: empreinte(jeton), revoqueeLe: null }, data: { revoqueeLe: new Date() } });
  }

  async revoquerToutes(utilisateurId: string) {
    await this.prisma.session.updateMany({ where: { utilisateurId, revoqueeLe: null }, data: { revoqueeLe: new Date() } });
  }

  effacerCookie(res: Response) {
    res.clearCookie(this.nomCookie, { httpOnly: true, secure: this.config.session.cookieSecurise, sameSite: 'lax', path: '/' });
  }
}
