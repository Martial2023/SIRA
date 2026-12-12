import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Prisma, StatutContenu } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Roles, UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { creerSlug } from '../commun/slug';
import { THEMES_IDS } from '../contrats/public.contrats';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';

const TYPES = ['capsule', 'article', 'video'] as const;
const nettoyer = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

class SourceDto {
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(3) @MaxLength(300) titre: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(2) @MaxLength(160) editeur: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1900) @Max(2100) annee?: number;
  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['https', 'http'], require_protocol: true }) url?: string;
}
class DiapositiveDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(160) titre: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(1500) texte: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(400) aRetenir?: string;
}
class SectionDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(160) titre: string;
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) @MaxLength(4000, { each: true }) paragraphes: string[];
}

export class ContenuDto {
  @ApiProperty({ enum: TYPES }) @IsIn(TYPES) type: (typeof TYPES)[number];
  @ApiProperty({ enum: THEMES_IDS }) @IsIn(THEMES_IDS) theme: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(5) @MaxLength(160) titre: string;
  @ApiProperty() @Transform(nettoyer) @IsString() @MinLength(10) @MaxLength(400) resume: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) @Max(240) dureeMinutes: number;
  @ApiProperty({ type: [SourceDto] }) @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => SourceDto) sources: SourceDto[];
  @ApiPropertyOptional({ type: [DiapositiveDto] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => DiapositiveDto) diapositives?: DiapositiveDto[];
  @ApiPropertyOptional({ type: [SectionDto] }) @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => SectionDto) sections?: SectionDto[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(40, { each: true }) motsCles?: string[];
  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['https'], require_protocol: true }) illustration?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enUne?: boolean;
}

class RelectureDto {
  @ApiProperty({ example: 'Sage-femme, CHU de Cotonou' }) @Transform(nettoyer) @IsString() @MinLength(3) @MaxLength(160) fonction: string;
  @ApiProperty({ enum: ['valide', 'corrections'] }) @IsIn(['valide', 'corrections']) avis: 'valide' | 'corrections';
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) note?: string;
}

class PublicationDto {
  @ApiProperty({ enum: ['publie', 'archive'] }) @IsIn(['publie', 'archive']) statut: 'publie' | 'archive';
}

/**
 * Santé & Conseils — chaîne éditoriale :
 * rédaction (moderateur/administrateur) → relecture médicale (relecteur_sante, différent de l'auteur)
 * → publication (moderateur/administrateur). Toute modification d'un contenu annule sa relecture et le retire
 * de la publication : un texte publié est toujours exactement celui qui a été relu.
 */
@ApiTags('Rédaction')
@Controller('redaction/contenus')
export class RedactionController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles('moderateur', 'administrateur', 'relecteur_sante')
  @ApiOperation({ summary: 'Contenus (tous statuts), filtrables par statut' })
  liste(@Query('statut') statut?: string) {
    if (statut && !Object.values(StatutContenu).includes(statut as StatutContenu)) throw erreurApi(400, 'VALIDATION', 'Statut inconnu.');
    return this.prisma.contenu.findMany({ where: statut ? { statut: statut as StatutContenu } : undefined, orderBy: { misAJourLe: 'desc' } });
  }

  @Post()
  @Roles('moderateur', 'administrateur')
  @ApiOperation({ summary: 'Créer un brouillon' })
  creer(@UtilisateurCourant() u: ContexteUtilisateur, @Body() d: ContenuDto) {
    return this.prisma.contenu.create({ data: { ...this.donnees(d), slug: creerSlug(d.titre), auteurId: u.id } });
  }

  @Put(':id')
  @Roles('moderateur', 'administrateur')
  @ApiOperation({ summary: 'Modifier un contenu (annule la relecture et retire la publication)' })
  async modifier(@Param('id', ParseUUIDPipe) id: string, @Body() d: ContenuDto) {
    await this.trouver(id);
    return this.prisma.contenu.update({
      where: { id },
      data: { ...this.donnees(d), statut: 'brouillon', phaseTest: false, relecteurId: null, relecteurNom: null, relecteurFonction: null, reluLe: null, publieLe: null },
    });
  }

  @Post(':id/soumission')
  @HttpCode(200)
  @Roles('moderateur', 'administrateur')
  @ApiOperation({ summary: 'Envoyer en relecture médicale' })
  async soumettre(@Param('id', ParseUUIDPipe) id: string) {
    const c = await this.trouver(id);
    if (c.statut !== 'brouillon' && c.statut !== 'refuse') throw erreurApi(409, 'STATUT_INCOMPATIBLE', 'Seul un brouillon peut être envoyé en relecture.');
    if (!Array.isArray(c.sources) || c.sources.length === 0) throw erreurApi(409, 'SOURCES_REQUISES', 'Ajoutez au moins une source avant la relecture.');
    return this.prisma.contenu.update({ where: { id }, data: { statut: 'soumis' } });
  }

  @Post(':id/relecture')
  @HttpCode(200)
  @Roles('relecteur_sante')
  @ApiOperation({ summary: 'Relecture médicale : valider ou demander des corrections (y compris un contenu « phase de test »)' })
  async relire(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Body() d: RelectureDto) {
    const c = await this.trouver(id);
    // Contenu publié en phase de test, pas encore relu : la validation le rend « relu » sans le dépublier ;
    // une demande de corrections le retire immédiatement du public.
    if (c.phaseTest && c.statut === 'publie' && !c.reluLe) {
      if (c.auteurId === u.id) throw erreurApi(403, 'RELECTURE_PAR_AUTEUR', 'L’auteur d’un contenu ne peut pas le relire.');
      if (d.avis === 'corrections') {
        return this.prisma.contenu.update({ where: { id }, data: { statut: 'refuse', publieLe: null, noteModeration: d.note ?? null } });
      }
      return this.prisma.contenu.update({
        where: { id },
        data: { phaseTest: false, relecteurId: u.id, relecteurNom: `${u.prenom} ${u.nom}`.trim(), relecteurFonction: d.fonction, reluLe: new Date(), noteModeration: d.note ?? null },
      });
    }
    if (c.statut !== 'soumis') throw erreurApi(409, 'STATUT_INCOMPATIBLE', 'Ce contenu n’est pas en attente de relecture.');
    if (c.auteurId === u.id) throw erreurApi(403, 'RELECTURE_PAR_AUTEUR', 'L’auteur d’un contenu ne peut pas le relire.');
    if (d.avis === 'corrections') {
      return this.prisma.contenu.update({ where: { id }, data: { statut: 'refuse', noteModeration: d.note ?? null } });
    }
    return this.prisma.contenu.update({
      where: { id },
      data: { statut: 'approuve', relecteurId: u.id, relecteurNom: `${u.prenom} ${u.nom}`.trim(), relecteurFonction: d.fonction, reluLe: new Date(), noteModeration: d.note ?? null },
    });
  }

  @Patch(':id/publication')
  @Roles('moderateur', 'administrateur')
  @ApiOperation({ summary: 'Publier un contenu relu, ou l’archiver' })
  async publier(@Param('id', ParseUUIDPipe) id: string, @Body() d: PublicationDto) {
    const c = await this.trouver(id);
    if (d.statut === 'publie' && (c.statut !== 'approuve' || !c.reluLe)) {
      throw erreurApi(409, 'RELECTURE_REQUISE', 'Un contenu doit être relu et validé par un professionnel de santé avant publication.');
    }
    return this.prisma.contenu.update({ where: { id }, data: d.statut === 'publie' ? { statut: 'publie', publieLe: new Date() } : { statut: 'archive' } });
  }

  private async trouver(id: string) {
    const c = await this.prisma.contenu.findUnique({ where: { id } });
    if (!c) throw erreurApi(404, 'INTROUVABLE', 'Contenu introuvable.');
    return c;
  }

  private donnees(d: ContenuDto) {
    if (d.type === 'capsule' && !d.diapositives?.length) throw erreurApi(400, 'VALIDATION', 'Une capsule contient au moins une diapositive.');
    if (d.type === 'article' && !d.sections?.length) throw erreurApi(400, 'VALIDATION', 'Un article contient au moins une section.');
    return {
      type: d.type,
      theme: d.theme,
      titre: d.titre,
      resume: d.resume,
      dureeMinutes: d.dureeMinutes,
      sources: d.sources as unknown as Prisma.InputJsonValue,
      corps: { diapositives: d.diapositives ?? [], sections: d.sections ?? [] } as unknown as Prisma.InputJsonValue,
      motsCles: (d.motsCles ?? []).map((m) => m.trim().toLowerCase()).filter(Boolean),
      illustration: d.illustration ?? null,
      enUne: d.enUne ?? false,
    };
  }
}
