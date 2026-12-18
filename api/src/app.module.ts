import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { InscriptionsController } from './campagnes/inscriptions.controller';
import { RolesGuard } from './auth/roles.guard';
import { SessionGuard } from './auth/session.guard';
import { SessionsService } from './auth/sessions.service';
import { UtilisateursService } from './auth/utilisateurs.service';
import { chargerConfiguration, CONFIGURATION } from './config/configuration';
import { EmailService } from './email/email.service';
import { MoiController } from './moi/moi.controller';
import { ModerationController } from './moderation/moderation.controller';
import { PrismaModule } from './prisma/prisma.module';
import { PublicController } from './public/public.controller';
import { PublicService } from './public/public.service';
import { RedactionController } from './redaction/redaction.controller';
import { SanteController } from './sante/sante.controller';
import { AntiCsrfMiddleware } from './securite/anti-csrf.middleware';
import { SiraController } from './sira/sira.controller';
import { SiraService } from './sira/sira.service';
import { AccesOrganisationService } from './studio/acces-organisation.service';
import { CampagnesStudioController } from './studio/campagnes-studio.controller';
import { CandidaturesController } from './studio/candidatures.controller';
import { CommunauteController } from './communaute/communaute.controller';
import { ModerationCommunauteController } from './communaute/moderation-communaute.controller';
import { StudioController } from './studio/studio.controller';

@Module({
  imports: [PrismaModule, ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }])],
  controllers: [
    AuthController,
    MoiController,
    StudioController,
    CampagnesStudioController,
    CandidaturesController,
    ModerationController,
    RedactionController,
    PublicController,
    InscriptionsController,
    SiraController,
    SanteController,
    CommunauteController,
    ModerationCommunauteController,
  ],
  providers: [
    { provide: CONFIGURATION, useFactory: () => chargerConfiguration() },
    SessionsService,
    UtilisateursService,
    AuthService,
    EmailService,
    AccesOrganisationService,
    PublicService,
    SiraService,
    // Ordre : limitation de débit → session (identité) → rôles globaux
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(AntiCsrfMiddleware).forRoutes('*path');
  }
}
