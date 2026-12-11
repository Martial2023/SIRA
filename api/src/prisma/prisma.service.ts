import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { avecDelaisDeConnexion } from './delais';

export { avecDelaisDeConnexion };

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ datasourceUrl: avecDelaisDeConnexion(process.env.DATABASE_URL) });
  }
  /**
   * Une base momentanément injoignable ne doit pas empêcher le serveur de démarrer : Prisma se reconnecte
   * à la requête suivante, et GET /api/sante signale l'incident (503) au lieu d'un serveur arrêté.
   */
  async onModuleInit() {
    try {
      await this.$connect();
    } catch (e) {
      new Logger('Prisma').warn(`Base de données injoignable au démarrage (${e instanceof Error ? e.message.split('\n')[0] : e}). Nouvel essai à la prochaine requête.`);
    }
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
