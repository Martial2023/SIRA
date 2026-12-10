import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorateurs';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';

/** Données publiques : uniquement des organisations approuvées et des pages publiées. */
@ApiTags('Public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('organisations/:slug')
  async organisation(@Param('slug') slug: string) {
    const org = await this.prisma.organisation.findUnique({ where: { slug }, include: { page: true } });
    if (!org || org.statutVerification !== 'approuve' || org.page?.statut !== 'publie') {
      throw erreurApi(404, 'INTROUVABLE', 'Page introuvable.');
    }
    return { id: org.id, slug: org.slug, type: org.type, contenu: org.page.contenu, verifiee: true, campagnes: [], publications: [], lives: [] };
  }
}
