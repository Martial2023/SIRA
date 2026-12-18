import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Configuration, CONFIGURATION } from './config/configuration';

/** Configuration HTTP commune au serveur et aux tests e2e. */
export function configurerApp(app: INestApplication) {
  const config = app.get<Configuration>(CONFIGURATION);
  const express = app as NestExpressApplication;
  express.set('trust proxy', config.proxyDeConfiance);
  express.useBodyParser('json', { limit: '200kb' });
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: config.originesAutorisees, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (erreurs) => {
        const messages = erreurs.flatMap(function aplatir(e): string[] {
          return [...Object.values(e.constraints ?? {}), ...(e.children ?? []).flatMap(aplatir)];
        });
        return new BadRequestException({ statusCode: 400, code: 'VALIDATION', message: messages[0] ?? 'Données invalides.', erreurs: messages });
      },
    }),
  );
  return config;
}
