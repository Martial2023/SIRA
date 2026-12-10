import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { RolesGuard } from './auth/roles.guard';
import { SessionGuard } from './auth/session.guard';
import { SessionsService } from './auth/sessions.service';
import { UtilisateursService } from './auth/utilisateurs.service';
import { chargerConfiguration, CONFIGURATION } from './config/configuration';
import { MoiController } from './moi/moi.controller';
import { ModerationController } from './moderation/moderation.controller';
import { PrismaModule } from './prisma/prisma.module';
import { PublicController } from './public/public.controller';
import { SanteController } from './sante/sante.controller';
import { AntiCsrfMiddleware } from './securite/anti-csrf.middleware';
import { SiraController } from './sira/sira.controller';
import { AccesOrganisationService } from './studio/acces-organisation.service';
import { StudioController } from './studio/studio.controller';

@Module({
  imports: [PrismaModule, ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }])],
  controllers: [AuthController, MoiController, StudioController, ModerationController, PublicController, SiraController, SanteController],
  providers: [
    { provide: CONFIGURATION, useFactory: () => chargerConfiguration() },
    SessionsService,
    UtilisateursService,
    AuthService,
    AccesOrganisationService,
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
