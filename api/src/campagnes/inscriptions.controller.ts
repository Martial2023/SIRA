import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { InscriptionVue } from '../contrats/public.contrats';
import { PrismaService } from '../prisma/prisma.service';
import { CAMPAGNE_VISIBLE, INCLURE_CAMPAGNE, nonTerminee } from '../public/public.service';
import { vueCampagne } from '../public/vues';
import { erreurApi } from '../securite/erreurs';

/**
 * Inscriptions aux campagnes — session obligatoire (garde globale), protection CSRF par origine.
 * Idempotent : une seule ligne par personne et par campagne ; répéter la demande ne crée rien de plus.
 * Le frontend n'annonce une inscription qu'après la réponse de ce contrôleur.
 */
@ApiTags('Inscriptions')
@Controller()
export class InscriptionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('moi/inscriptions')
  @ApiOperation({ summary: 'Mes inscriptions (campagnes publiées uniquement)' })
  async mesInscriptions(@UtilisateurCourant() u: ContexteUtilisateur): Promise<InscriptionVue[]> {
    const lignes = await this.prisma.inscriptionCampagne.findMany({
      where: { utilisateurId: u.id, campagne: CAMPAGNE_VISIBLE },
      include: { campagne: { include: INCLURE_CAMPAGNE } },
      orderBy: { campagne: { debut: 'asc' } },
    });
    return lignes.map((l) => ({ campagneId: l.campagneId, statut: l.statut, inscritLe: l.creeLe.toISOString(), campagne: vueCampagne(l.campagne) }));
  }

  @Post('campagnes/:id/inscription')
  @ApiOperation({ summary: 'S’inscrire à une campagne publiée (201 créée, 200 déjà inscrit)' })
  async inscrire(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response): Promise<InscriptionVue> {
    const { ligne, creee } = await this.prisma.$transaction(
      async (tx) => {
        // Verrou transactionnel propre à cette campagne : deux inscriptions simultanées ne peuvent pas dépasser
        // le nombre de places. (Verrou « consultatif » : indépendant du schéma PostgreSQL utilisé.)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'inscription:' + id}))`;
        const campagne = await tx.campagne.findFirst({ where: { AND: [CAMPAGNE_VISIBLE, nonTerminee(new Date()), { id }] } });
        if (!campagne) throw erreurApi(404, 'INTROUVABLE', 'Campagne introuvable ou terminée.');
        if (!campagne.inscriptionsOuvertes) {
          throw erreurApi(409, 'INSCRIPTIONS_FERMEES', 'Cette campagne est organisée hors de Care4All : renseignez-vous auprès de l’organisateur.');
        }
        const existante = await tx.inscriptionCampagne.findUnique({ where: { campagneId_utilisateurId: { campagneId: id, utilisateurId: u.id } } });
        if (existante?.statut === 'confirmee' || existante?.statut === 'presente') return { ligne: existante, creee: false };
        if (campagne.places != null) {
          const occupees = await tx.inscriptionCampagne.count({ where: { campagneId: id, statut: { in: ['confirmee', 'presente'] } } });
          if (occupees >= campagne.places) throw erreurApi(409, 'COMPLET', 'Il n’y a plus de place pour cette campagne.');
        }
        const ligne = existante
          ? await tx.inscriptionCampagne.update({ where: { id: existante.id }, data: { statut: 'confirmee' } })
          : await tx.inscriptionCampagne.create({ data: { campagneId: id, utilisateurId: u.id } });
        return { ligne, creee: true };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20_000, maxWait: 20_000 },
    );
    res.status(creee ? 201 : 200);
    return this.vue(ligne.campagneId, ligne.statut, ligne.creeLe);
  }

  @Delete('campagnes/:id/inscription')
  @HttpCode(200)
  @ApiOperation({ summary: 'Annuler mon inscription' })
  async annuler(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string): Promise<InscriptionVue> {
    const existante = await this.prisma.inscriptionCampagne.findUnique({ where: { campagneId_utilisateurId: { campagneId: id, utilisateurId: u.id } } });
    if (!existante) throw erreurApi(404, 'INTROUVABLE', 'Aucune inscription à cette campagne.');
    const ligne = existante.statut === 'annulee' ? existante : await this.prisma.inscriptionCampagne.update({ where: { id: existante.id }, data: { statut: 'annulee' } });
    return this.vue(id, ligne.statut, ligne.creeLe);
  }

  private async vue(campagneId: string, statut: InscriptionVue['statut'], creeLe: Date): Promise<InscriptionVue> {
    const c = await this.prisma.campagne.findUniqueOrThrow({ where: { id: campagneId }, include: INCLURE_CAMPAGNE });
    return { campagneId, statut, inscritLe: creeLe.toISOString(), campagne: vueCampagne(c) };
  }
}
