import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';
import { AccesOrganisationService } from './acces-organisation.service';
import { contenuVide, validerContenuPage } from './contenu-page';

@ApiTags('Studio')
@Controller('studio')
export class StudioController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acces: AccesOrganisationService,
  ) {}

  /**
   * Contexte Studio du membre connecté (contrat `SessionStudio`).
   * 403 AUCUNE_ORGANISATION : compte sans organisation (citoyen). Le statut de vérification est renvoyé :
   * le frontend oriente vers le suivi tant qu'il n'est pas « approuve ».
   */
  @Get('moi')
  moi(@UtilisateurCourant() u: ContexteUtilisateur, @Query('organisation') organisationId?: string) {
    if (!u.affiliations.length) throw erreurApi(403, 'AUCUNE_ORGANISATION', 'Ce compte n’est rattaché à aucune organisation.');
    const a = organisationId
      ? this.acces.affiliation(u, organisationId)
      : (u.affiliations.find((x) => x.statutVerification === 'approuve') ?? u.affiliations[0]);
    return {
      membre: { id: u.id, nom: `${u.prenom} ${u.nom}`.trim(), role: a.role },
      organisation: { id: a.id, nom: a.nom, type: a.type, statutVerification: a.statutVerification },
      notificationsNonLues: 0,
    };
  }

  @Get('organisations/:id/page')
  async lirePage(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string) {
    this.acces.exigerEspace(u, id);
    const page = await this.prisma.pageOrganisation.findUnique({ where: { organisationId: id } });
    return this.vuePage(id, page);
  }

  @Put('organisations/:id/page')
  async enregistrerPage(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Body() corps: unknown) {
    this.acces.exigerEspace(u, id, ['proprietaire', 'editeur']);
    const contenu = validerContenuPage(corps);
    const page = await this.prisma.pageOrganisation.upsert({
      where: { organisationId: id },
      create: { organisationId: id, contenu: contenu as unknown as Prisma.InputJsonValue },
      update: { contenu: contenu as unknown as Prisma.InputJsonValue, statut: 'brouillon' },
    });
    return this.vuePage(id, page);
  }

  @Post('organisations/:id/page/soumission')
  @HttpCode(200)
  async soumettrePage(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string) {
    this.acces.exigerEspace(u, id, ['proprietaire']);
    const existante = await this.prisma.pageOrganisation.findUnique({ where: { organisationId: id } });
    if (!existante) throw erreurApi(409, 'PAGE_VIDE', 'Enregistrez la page avant de la soumettre.');
    const page = await this.prisma.pageOrganisation.update({ where: { organisationId: id }, data: { statut: 'soumis' } });
    return this.vuePage(id, page);
  }

  private vuePage(organisationId: string, page: { statut: string; contenu: unknown; misAJourLe: Date; noteModeration: string | null } | null) {
    return {
      organisationId,
      statut: page?.statut ?? 'brouillon',
      contenu: page?.contenu ?? contenuVide(),
      misAJourLe: (page?.misAJourLe ?? new Date()).toISOString(),
      ...(page?.noteModeration ? { noteModeration: page.noteModeration } : {}),
    };
  }
}
