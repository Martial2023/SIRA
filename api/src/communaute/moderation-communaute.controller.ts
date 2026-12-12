import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Roles } from '../auth/decorateurs';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';

const DECISIONS = ['publie', 'masque'] as const;

class DecisionMessageDto {
  @ApiProperty({ enum: DECISIONS, description: '`publie` : rétablir ; `masque` : retirer du public' }) @IsIn(DECISIONS) statut: (typeof DECISIONS)[number];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

const FILTRES = ['a_traiter', 'masques', 'recents'] as const;

/**
 * Modération de la Communauté : messages signalés ou masqués, décision (rétablir / masquer).
 * Les modérateurs voient le pseudonyme de l'auteur, jamais son identité civile : la décision porte sur le contenu.
 */
@ApiTags('Modération')
@Roles('moderateur', 'administrateur')
@Controller('moderation/communaute')
export class ModerationCommunauteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Messages à examiner : signalés non traités (défaut), masqués, ou récents' })
  async liste(@Query('filtre') filtre: (typeof FILTRES)[number] = 'a_traiter') {
    if (!FILTRES.includes(filtre)) throw erreurApi(400, 'VALIDATION', 'Filtre inconnu.');
    const whereQ = filtre === 'a_traiter' ? { signalements: { some: { traite: false } } } : filtre === 'masques' ? { statut: 'masque' as const } : { statut: { not: 'supprime' as const } };
    const inclure = {
      auteur: { select: { pseudonyme: true } },
      signalements: { where: { traite: false }, select: { motif: true, detail: true, creeLe: true } },
    };
    const [questions, reponses] = await Promise.all([
      this.prisma.questionCommunaute.findMany({ where: whereQ, include: inclure, orderBy: { creeLe: 'desc' }, take: 100 }),
      this.prisma.reponseCommunaute.findMany({
        where: whereQ,
        include: { ...inclure, question: { select: { id: true, titre: true } } },
        orderBy: { creeLe: 'desc' },
        take: 100,
      }),
    ]);
    const vue = (m: { id: string; statut: string; masqueAutomatiquement: boolean; noteModeration: string | null; creeLe: Date; auteur: { pseudonyme: string | null }; signalements: { motif: string; detail: string | null; creeLe: Date }[] }) => ({
      id: m.id,
      statut: m.statut,
      masqueAutomatiquement: m.masqueAutomatiquement,
      noteModeration: m.noteModeration,
      creeLe: m.creeLe.toISOString(),
      pseudonyme: m.auteur.pseudonyme ?? 'Membre',
      signalements: m.signalements.map((s) => ({ motif: s.motif, detail: s.detail, creeLe: s.creeLe.toISOString() })),
    });
    return {
      questions: questions.map((q) => ({ ...vue(q), type: 'question' as const, theme: q.theme, titre: q.titre, corps: q.corps })),
      reponses: reponses.map((r) => ({ ...vue(r), type: 'reponse' as const, corps: r.corps, question: r.question })),
    };
  }

  @Patch('questions/:id')
  @ApiOperation({ summary: 'Rétablir ou masquer une question ; clôt ses signalements' })
  async question(@Param('id', ParseUUIDPipe) id: string, @Body() d: DecisionMessageDto) {
    const q = await this.prisma.questionCommunaute.findUnique({ where: { id } });
    if (!q || q.statut === 'supprime') throw erreurApi(404, 'INTROUVABLE', 'Question introuvable.');
    const [maj] = await this.prisma.$transaction([
      this.prisma.questionCommunaute.update({ where: { id }, data: { statut: d.statut, masqueAutomatiquement: false, noteModeration: d.note ?? null } }),
      this.prisma.signalementCommunaute.updateMany({ where: { questionId: id, traite: false }, data: { traite: true } }),
    ]);
    return { id, statut: maj.statut };
  }

  @Patch('reponses/:id')
  @ApiOperation({ summary: 'Rétablir ou masquer une réponse ; clôt ses signalements' })
  async reponse(@Param('id', ParseUUIDPipe) id: string, @Body() d: DecisionMessageDto) {
    const r = await this.prisma.reponseCommunaute.findUnique({ where: { id } });
    if (!r || r.statut === 'supprime') throw erreurApi(404, 'INTROUVABLE', 'Réponse introuvable.');
    const [maj] = await this.prisma.$transaction([
      this.prisma.reponseCommunaute.update({ where: { id }, data: { statut: d.statut, masqueAutomatiquement: false, noteModeration: d.note ?? null } }),
      this.prisma.signalementCommunaute.updateMany({ where: { reponseId: id, traite: false }, data: { traite: true } }),
    ]);
    return { id, statut: maj.statut };
  }
}
