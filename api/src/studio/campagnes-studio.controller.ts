import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { creerSlug } from '../commun/slug';
import { THEMES_IDS } from '../contrats/public.contrats';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';
import { AccesOrganisationService } from './acces-organisation.service';

const TYPES = ['campagne', 'depistage', 'collecte_sang', 'sensibilisation'] as const;
const nettoyer = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CampagneDto {
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(5) @MaxLength(140) titre: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(20) @MaxLength(5000) description: string;
  @ApiProperty({ enum: TYPES }) @IsIn(TYPES) type: (typeof TYPES)[number];
  @ApiProperty({ enum: THEMES_IDS }) @IsIn(THEMES_IDS) theme: string;
  @ApiProperty() @IsDateString() debut: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() fin?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(120) horaires?: string;
  @ApiPropertyOptional({ default: 'Bénin' }) @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(80) pays?: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(2) @MaxLength(80) ville: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(2) @MaxLength(160) lieu: string;
  @ApiPropertyOptional() @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(240) adresse?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(2000) conditions?: string;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() gratuit?: boolean;
  @ApiPropertyOptional() @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(120) tarif?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) places?: number;
}

/**
 * Campagnes d'une organisation, côté Studio (API seulement : l'interface Studio n'est pas modifiée dans ce lot).
 * Cycle : brouillon → soumis (propriétaire) → publiée ou refusée par la modération.
 * Une campagne publiée n'est plus modifiable ici (les inscriptions en dépendent).
 */
@ApiTags('Studio')
@Controller('studio/organisations/:org/campagnes')
export class CampagnesStudioController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acces: AccesOrganisationService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Campagnes de mon organisation (tous statuts) avec le nombre d’inscrits' })
  async liste(@UtilisateurCourant() u: ContexteUtilisateur, @Param('org', ParseUUIDPipe) org: string) {
    this.acces.exigerEspace(u, org);
    const liste = await this.prisma.campagne.findMany({
      where: { organisationId: org },
      include: { _count: { select: { inscriptions: { where: { statut: { in: ['confirmee', 'presente'] } } } } } },
      orderBy: { debut: 'desc' },
    });
    // Le nombre d'inscrits est donné, jamais leur identité.
    return liste.map(({ _count, ...c }) => ({ ...c, inscrits: _count.inscriptions }));
  }

  @Post()
  @ApiOperation({ summary: 'Créer un brouillon de campagne' })
  creer(@UtilisateurCourant() u: ContexteUtilisateur, @Param('org', ParseUUIDPipe) org: string, @Body() d: CampagneDto) {
    this.acces.exigerEspace(u, org, ['proprietaire', 'editeur']);
    return this.prisma.campagne.create({ data: { ...this.donnees(d), slug: creerSlug(d.titre), organisationId: org } });
  }

  @Put(':id')
  @ApiOperation({ summary: 'Modifier une campagne non publiée (repasse en brouillon)' })
  async modifier(@UtilisateurCourant() u: ContexteUtilisateur, @Param('org', ParseUUIDPipe) org: string, @Param('id', ParseUUIDPipe) id: string, @Body() d: CampagneDto) {
    this.acces.exigerEspace(u, org, ['proprietaire', 'editeur']);
    const c = await this.trouver(org, id);
    if (c.statut === 'publie') throw erreurApi(409, 'CAMPAGNE_PUBLIEE', 'Une campagne publiée ne peut plus être modifiée.');
    return this.prisma.campagne.update({ where: { id }, data: { ...this.donnees(d), statut: 'brouillon' } });
  }

  @Post(':id/soumission')
  @HttpCode(200)
  @ApiOperation({ summary: 'Soumettre la campagne à la modération' })
  async soumettre(@UtilisateurCourant() u: ContexteUtilisateur, @Param('org', ParseUUIDPipe) org: string, @Param('id', ParseUUIDPipe) id: string) {
    this.acces.exigerEspace(u, org, ['proprietaire']);
    const c = await this.trouver(org, id);
    if (c.statut !== 'brouillon' && c.statut !== 'refuse') throw erreurApi(409, 'STATUT_INCOMPATIBLE', 'Seul un brouillon peut être soumis.');
    return this.prisma.campagne.update({ where: { id }, data: { statut: 'soumis' } });
  }

  private async trouver(org: string, id: string) {
    const c = await this.prisma.campagne.findFirst({ where: { id, organisationId: org } });
    if (!c) throw erreurApi(404, 'INTROUVABLE', 'Campagne introuvable.');
    return c;
  }

  private donnees(d: CampagneDto) {
    const debut = new Date(d.debut);
    const fin = d.fin ? new Date(d.fin) : null;
    if (fin && fin < debut) throw erreurApi(400, 'VALIDATION', 'La fin doit suivre le début.');
    const gratuit = d.gratuit ?? true;
    if (!gratuit && !d.tarif) throw erreurApi(400, 'VALIDATION', 'Indiquez le tarif d’une campagne payante.');
    return {
      titre: d.titre,
      description: d.description,
      type: d.type,
      theme: d.theme,
      debut,
      fin,
      horaires: d.horaires ?? null,
      pays: d.pays ?? 'Bénin',
      ville: d.ville,
      lieu: d.lieu,
      adresse: d.adresse ?? null,
      conditions: d.conditions ?? null,
      gratuit,
      tarif: gratuit ? null : (d.tarif ?? null),
      places: d.places ?? null,
    };
  }
}
