import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_AUTH } from '../securite/limites';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public } from './decorateurs';
import { ConnexionDto, InscriptionDto, OubliDto, ReinitialisationDto, VerificationEmailDto } from './dto/auth.dto';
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
    // Même réponse que l'adresse existe ou non (aucune divulgation) ; jamais de faux « e-mail envoyé ».
    return this.auth.demanderReinitialisation(d.email);
  }

  /** 204 : adresse confirmée. 400 JETON_INVALIDE : lien invalide, expiré ou déjà utilisé. */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('email/verification')
  @HttpCode(204)
  async verifierEmail(@Body() d: VerificationEmailDto) {
    await this.auth.verifierEmail(d.jeton);
  }

  /**
   * DÉVELOPPEMENT UNIQUEMENT (CONFIRMATION_TEST_AUTO_SECONDES) : confirme l'adresse d'un compte de test après le délai.
   * 204 confirmé ; 409 CONFIRMATION_EN_ATTENTE (resteSecondes) ; 403 non éligible ; 401 identifiants ; 404 désactivé.
   */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('confirmation-test')
  @HttpCode(204)
  async confirmationTest(@Body() d: ConnexionDto) {
    await this.auth.confirmerCompteTest(d.email, d.motDePasse);
  }

  /** Toujours 202 (aucune divulgation des comptes existants). */
  @Public()
  @Throttle(LIMITE_AUTH)
  @Post('email/verification/renvoi')
  @HttpCode(202)
  renvoyerVerification(@Body() d: OubliDto) {
    return this.auth.renvoyerVerification(d.email);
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
