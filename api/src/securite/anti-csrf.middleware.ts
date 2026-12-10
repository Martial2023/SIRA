import { Inject, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { Configuration, CONFIGURATION } from '../config/configuration';

const SURES = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Protection CSRF (en plus du cookie SameSite=Lax) : toute requête qui modifie des données et qui vient
 * d'un navigateur doit provenir d'une origine autorisée. Les navigateurs envoient toujours `Origin`
 * sur une requête POST/PUT/PATCH/DELETE inter-sites : une origine inconnue est refusée.
 */
@Injectable()
export class AntiCsrfMiddleware implements NestMiddleware {
  constructor(@Inject(CONFIGURATION) private readonly config: Configuration) {}

  use(req: Request, res: Response, next: NextFunction) {
    if (SURES.has(req.method)) return next();
    const origine = req.headers.origin ?? origineDe(req.headers.referer);
    if (origine && !this.config.originesAutorisees.includes(origine)) {
      res.status(403).json({ statusCode: 403, code: 'ORIGINE_REFUSEE', message: 'Origine de la requête non autorisée.' });
      return;
    }
    next();
  }
}

function origineDe(referer: string | undefined): string | undefined {
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return 'invalide';
  }
}
