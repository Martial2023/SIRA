import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Prisma, StatutContenu, StatutVerification } from '@prisma/client';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { projectionAnnuaire } from '../public/vues';
import { Roles } from '../auth/decorateurs';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';

const DECISIONS = ['approuve', 'refuse', 'complement_demande', 'suspendu'] as const;

class DecisionDto {
  @ApiProperty({ enum: DECISIONS }) @IsIn(DECISIONS) statut: (typeof DECISIONS)[number];
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

const DECISIONS_CONTENU = ['publie', 'refuse', 'archive'] as const;

class DecisionContenuDto {
  @ApiProperty({ enum: DECISIONS_CONTENU }) @IsIn(DECISIONS_CONTENU) statut: (typeof DECISIONS_CONTENU)[number];
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

class MiseEnAvantDto {
  @ApiProperty() @IsBoolean() enAvant: boolean;
}

const STATUTS_EDITORIAUX = ['a_verifier', 'verifie', 'publie', 'retire'] as const;

class StatutEditorialDto {
  @ApiProperty({ enum: STATUTS_EDITORIAUX, description: 'Seul « publie » rend la fiche visible dans l’annuaire' })
  @IsIn(STATUTS_EDITORIAUX)
  statutEditorial: (typeof STATUTS_EDITORIAUX)[number];
}

const statutContenu = (s?: string) => {
  if (s && !Object.values(StatutContenu).includes(s as StatutContenu)) throw erreurApi(400, 'VALIDATION', 'Statut inconnu.');
  return s as StatutContenu | undefined;
};

/** Outils de vérification : réservés aux rôles globaux `moderateur` et `administrateur`. */
@ApiTags('Modération')
@Roles('moderateur', 'administrateur')
@Controller('moderation')
export class ModerationController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('organisations')
  liste(@Query('statut') statut?: StatutVerification) {
    if (statut && !Object.values(StatutVerification).includes(statut)) throw erreurApi(400, 'VALIDATION', 'Statut inconnu.');
    return this.prisma.organisation.findMany({
      // Candidatures Studio uniquement : références publiques et fiches de démonstration ont leurs propres circuits.
      where: { origineProfil: 'studio', ...(statut ? { statutVerification: statut } : {}) },
      select: {
        id: true,
        nom: true,
        type: true,
        statutVerification: true,
        noteModeration: true,
        creeLe: true,
        // Dossier de candidature et liste des justificatifs (sans leur contenu) : réservés à la modération.
        dossierCandidature: true,
        justificatifs: { select: { id: true, nomFichier: true, typeMime: true, taille: true, empreinteSha256: true, creeLe: true }, orderBy: { creeLe: 'asc' } },
        adhesions: { where: { role: 'proprietaire' }, select: { utilisateur: { select: { prenom: true, nom: true, email: true, emailVerifie: true } } } },
      },
      orderBy: { creeLe: 'asc' },
    });
  }

  /** Téléchargement d'un justificatif : toujours en pièce jointe, type vérifié au dépôt, jamais mis en cache. */
  @Get('organisations/:id/justificatifs/:justificatifId')
  @ApiOperation({ summary: 'Télécharger un justificatif de candidature (modération uniquement)' })
  async justificatif(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('justificatifId', ParseUUIDPipe) justificatifId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const j = await this.prisma.justificatifCandidature.findFirst({ where: { id: justificatifId, organisationId: id } });
    if (!j) throw erreurApi(404, 'INTROUVABLE', 'Justificatif introuvable.');
    res.set({
      'Content-Type': j.typeMime,
      'Content-Disposition': `attachment; filename="justificatif${j.typeMime === 'application/pdf' ? '.pdf' : j.typeMime === 'image/png' ? '.png' : '.jpg'}"; filename*=UTF-8''${encodeURIComponent(j.nomFichier)}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    });
    return new StreamableFile(Buffer.from(j.contenu));
  }

  @Patch('organisations/:id')
  async decider(@Param('id', ParseUUIDPipe) id: string, @Body() d: DecisionDto) {
    const org = await this.prisma.organisation.findUnique({ where: { id } });
    if (!org || org.origineProfil !== 'studio') throw erreurApi(404, 'INTROUVABLE', 'Organisation introuvable.');
    return this.prisma.organisation.update({
      where: { id },
      data: { statutVerification: d.statut, noteModeration: d.note ?? null },
      select: { id: true, nom: true, type: true, statutVerification: true, noteModeration: true },
    });
  }

  @Patch('organisations/:id/mise-en-avant')
  @ApiOperation({ summary: 'Mettre en avant (ou non) un acteur dans l’annuaire' })
  async mettreEnAvant(@Param('id', ParseUUIDPipe) id: string, @Body() d: MiseEnAvantDto) {
    const org = await this.prisma.organisation.findUnique({ where: { id } });
    if (!org || org.origineProfil !== 'studio') throw erreurApi(404, 'INTROUVABLE', 'Organisation introuvable.');
    return this.prisma.organisation.update({ where: { id }, data: { enAvant: d.enAvant }, select: { id: true, nom: true, enAvant: true } });
  }

  /* ------------------------------------------------------------ Références publiques */

  @Get('references')
  @ApiOperation({ summary: 'Fiches de référence publique (non partenaires) et leur statut éditorial' })
  references() {
    return this.prisma.organisation.findMany({
      where: { origineProfil: 'reference_publique' },
      select: {
        id: true, slug: true, nom: true, type: true, pays: true, ville: true, statutEditorial: true, statutRevendication: true,
        sourceUrl: true, sourceVerifieeLe: true, sourcesConsultees: true, modifieLe: true,
      },
      orderBy: [{ pays: 'asc' }, { nom: 'asc' }],
    });
  }

  @Patch('references/:id')
  @ApiOperation({ summary: 'Publier, retirer ou remettre en vérification une fiche de référence publique' })
  async statutReference(@Param('id', ParseUUIDPipe) id: string, @Body() d: StatutEditorialDto) {
    const r = await this.prisma.organisation.updateMany({ where: { id, origineProfil: 'reference_publique' }, data: { statutEditorial: d.statutEditorial } });
    if (!r.count) throw erreurApi(404, 'INTROUVABLE', 'Fiche de référence introuvable.');
    return { id, statutEditorial: d.statutEditorial };
  }

  /* ------------------------------------------------------------ Pages publiques */

  @Get('pages')
  @ApiOperation({ summary: 'Pages d’organisation à examiner (par défaut : soumises)' })
  pages(@Query('statut') statut?: string) {
    return this.prisma.pageOrganisation.findMany({
      where: { statut: statutContenu(statut) ?? 'soumis' },
      include: { organisation: { select: { id: true, nom: true, slug: true, type: true, statutVerification: true } } },
      orderBy: { misAJourLe: 'asc' },
    });
  }

  /**
   * Publier une page : le brouillon soumis devient la version publique (`contenuPublie`), et la projection de
   * l'annuaire (ville, domaines, services…) est recopiée sur l'organisation. Exige une organisation approuvée.
   */
  @Patch('pages/:organisationId')
  @ApiOperation({ summary: 'Publier, refuser ou archiver la page d’une organisation' })
  async deciderPage(@Param('organisationId', ParseUUIDPipe) organisationId: string, @Body() d: DecisionContenuDto) {
    const page = await this.prisma.pageOrganisation.findUnique({ where: { organisationId }, include: { organisation: true } });
    if (!page) throw erreurApi(404, 'INTROUVABLE', 'Page introuvable.');
    if (d.statut === 'publie') {
      if (page.statut !== 'soumis') throw erreurApi(409, 'STATUT_INCOMPATIBLE', 'Seule une page soumise peut être publiée.');
      if (page.organisation.statutVerification !== 'approuve') throw erreurApi(409, 'ORGANISATION_NON_APPROUVEE', 'L’organisation doit d’abord être approuvée.');
      const [maj] = await this.prisma.$transaction([
        this.prisma.pageOrganisation.update({
          where: { organisationId },
          data: { statut: 'publie', contenuPublie: page.contenu as Prisma.InputJsonValue, publieLe: new Date(), noteModeration: d.note ?? null },
        }),
        this.prisma.organisation.update({ where: { id: organisationId }, data: projectionAnnuaire(page.contenu) }),
      ]);
      return { organisationId, statut: maj.statut, publieLe: maj.publieLe };
    }
    // Refus : le brouillon reste chez l'organisation, la version déjà publiée (s'il y en a une) reste en ligne.
    // Archivage : la fiche est retirée de l'annuaire.
    const maj = await this.prisma.pageOrganisation.update({
      where: { organisationId },
      data: { statut: d.statut, noteModeration: d.note ?? null, ...(d.statut === 'archive' ? { contenuPublie: Prisma.DbNull, publieLe: null } : {}) },
    });
    return { organisationId, statut: maj.statut, publieLe: maj.publieLe };
  }

  /* ------------------------------------------------------------ Campagnes */

  @Get('campagnes')
  @ApiOperation({ summary: 'Campagnes à examiner (par défaut : soumises)' })
  campagnes(@Query('statut') statut?: string) {
    return this.prisma.campagne.findMany({
      where: { statut: statutContenu(statut) ?? 'soumis' },
      include: { organisation: { select: { id: true, nom: true, slug: true, statutVerification: true } } },
      orderBy: { debut: 'asc' },
    });
  }

  @Patch('campagnes/:id')
  @ApiOperation({ summary: 'Publier, refuser ou archiver une campagne' })
  async deciderCampagne(@Param('id', ParseUUIDPipe) id: string, @Body() d: DecisionContenuDto) {
    const c = await this.prisma.campagne.findUnique({ where: { id }, include: { organisation: true } });
    if (!c) throw erreurApi(404, 'INTROUVABLE', 'Campagne introuvable.');
    if (d.statut === 'publie') {
      if (c.statut !== 'soumis') throw erreurApi(409, 'STATUT_INCOMPATIBLE', 'Seule une campagne soumise peut être publiée.');
      if (c.organisation.statutVerification !== 'approuve') throw erreurApi(409, 'ORGANISATION_NON_APPROUVEE', 'L’organisation doit d’abord être approuvée.');
    }
    return this.prisma.campagne.update({
      where: { id },
      data: { statut: d.statut, noteModeration: d.note ?? null, ...(d.statut === 'publie' ? { publieLe: new Date() } : {}) },
      select: { id: true, slug: true, titre: true, statut: true, publieLe: true, noteModeration: true },
    });
  }
}
