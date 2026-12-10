import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { RoleGlobal } from '@prisma/client';
import { erreurApi } from '../securite/erreurs';
import { ROLES } from './decorateurs';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const exiges = this.reflector.getAllAndOverride<RoleGlobal[] | undefined>(ROLES, [contexte.getHandler(), contexte.getClass()]);
    if (!exiges?.length) return true;
    const utilisateur = contexte.switchToHttp().getRequest<Request>().utilisateur;
    if (utilisateur && exiges.some((r) => utilisateur.roles.includes(r))) return true;
    throw erreurApi(403, 'ACCES_REFUSE', 'Vous n’avez pas les droits nécessaires.');
  }
}
