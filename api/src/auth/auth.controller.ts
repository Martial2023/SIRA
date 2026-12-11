import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_AUTH } from '../securite/limites';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorateurs';
import { ConnexionDto, InscriptionDto, OubliDto, ReinitialisationDto } from './dto/auth.dto';
import { SessionsService } from './sessions.service';
import { UtilisateursService } from './utilisateurs.service';

@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly utilisateurs: UtilisateursService,
  ) {}

  /** 201 : compte créé. 409 EMAIL_DEJA_UTILISE. 400 VALIDATION. */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('inscription')
  inscription(@Body() d: InscriptionDto) {
    return this.auth.inscrire(d);
  }

  /** 200 : session ouverte (cookie HttpOnly) et utilisateur courant. 401 IDENTIFIANTS_INVALIDES. */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('connexion')
  @HttpCode(200)
  async connexion(@Body() d: ConnexionDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const utilisateurId = await this.auth.verifierIdentifiants(d);
    // Changement de compte : l'ancienne session du navigateur est révoquée avant d'en ouvrir une nouvelle.
    await this.sessions.revoquer(req.cookies?.[this.sessions.nomCookie]);
    await this.sessions.ouvrir(utilisateurId, req.headers['user-agent'], res);
    const contexte = await this.utilisateurs.chargerContexte(utilisateurId);
    return this.utilisateurs.vue(contexte!);
  }

  /** 204 : session révoquée côté serveur et cookie effacé (idempotent). */
  @Public()
  @Post('deconnexion')
  @HttpCode(204)
  async deconnexion(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.revoquer(req.cookies?.[this.sessions.nomCookie]);
    this.sessions.effacerCookie(res);
  }

  /** Toujours 202, que l'adresse existe ou non. */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('mot-de-passe/oubli')
  @HttpCode(202)
  async oubli(@Body() d: OubliDto): Promise<{ emailEnvoye: boolean }> {
    await this.auth.demanderReinitialisation(d.email);
    // Même réponse que l'adresse existe ou non (aucune divulgation). Aucun service d'envoi n'est configuré :
    // on ne prétend pas avoir envoyé d'e-mail.
    return { emailEnvoye: false };
  }

  /** 204 : mot de passe changé et toutes les sessions fermées. 400 JETON_INVALIDE. */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('mot-de-passe/reinitialisation')
  @HttpCode(204)
  async reinitialisation(@Body() d: ReinitialisationDto) {
    await this.auth.reinitialiser(d.jeton, d.motDePasse);
  }
}
