import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configurerApp } from './configurer-app';

async function demarrer() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = configurerApp(app);
  if (config.environnement !== 'production') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('API Care4All').setVersion('0.1.0').addCookieAuth(config.session.nomCookie).build(),
    );
    SwaggerModule.setup('api/docs', app, doc, { jsonDocumentUrl: 'api/openapi.json' });
  }
  app.enableShutdownHooks();
  await app.listen(config.port, config.hote);
  new Logger('Care4All').log(`API prête sur http://localhost:${config.port}/api (documentation : /api/docs)`);
}
void demarrer();
