import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { StatutVerification } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Roles } from '../auth/decorateurs';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';

const DECISIONS = ['approuve', 'refuse', 'complement_demande', 'suspendu'] as const;

class DecisionDto {
  @ApiProperty({ enum: DECISIONS }) @IsIn(DECISIONS) statut: (typeof DECISIONS)[number];
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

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
      where: statut ? { statutVerification: statut } : undefined,
      select: { id: true, nom: true, type: true, statutVerification: true, noteModeration: true, creeLe: true },
      orderBy: { creeLe: 'asc' },
    });
  }

  @Patch('organisations/:id')
  async decider(@Param('id', ParseUUIDPipe) id: string, @Body() d: DecisionDto) {
    const org = await this.prisma.organisation.findUnique({ where: { id } });
    if (!org) throw erreurApi(404, 'INTROUVABLE', 'Organisation introuvable.');
    return this.prisma.organisation.update({
      where: { id },
      data: { statutVerification: d.statut, noteModeration: d.note ?? null },
      select: { id: true, nom: true, type: true, statutVerification: true, noteModeration: true },
    });
  }
}
