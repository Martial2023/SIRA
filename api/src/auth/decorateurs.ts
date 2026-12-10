import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { RoleGlobal } from '@prisma/client';

export const PUBLIC = 'c4a:public';
/** Route accessible sans session (la session est tout de même lue si elle existe). */
export const Public = () => SetMetadata(PUBLIC, true);

export const ROLES = 'c4a:roles';
/** Rôles globaux exigés (au moins un). */
export const Roles = (...roles: RoleGlobal[]) => SetMetadata(ROLES, roles);

export const UtilisateurCourant = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request>().utilisateur);
