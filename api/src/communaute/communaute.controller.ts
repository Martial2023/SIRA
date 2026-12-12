import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Public, UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import {
  AuteurVue,
  BadgeProfessionnel,
  MOTIFS_SIGNALEMENT,
  MotifSignalement,
  PseudonymeVue,
  QuestionDetail,
  QuestionResume,
  ReponseVue,
  SEUIL_MASQUAGE_AUTOMATIQUE,
} from '../contrats/communaute.contrats';
import { PageResultats, THEMES_IDS, ThemeId } from '../contrats/public.contrats';
import { PrismaService } from '../prisma/prisma.service';
import { page } from '../public/vues';
import { PaginationDto } from '../public/requetes.dto';
import { erreurApi } from '../securite/erreurs';
import { LIMITE_COMMUNAUTE } from '../securite/limites';

/* ------------------------------------------------------------------ Validation */

const texte = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\s+\n/g, '\n').trim() : value);
const PSEUDONYME = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9._-]{3,24}$/;

/**
 * Coordonnées interdites dans un message : numéro de téléphone (7 chiffres ou plus), adresse e-mail, lien.
 * Protège les membres (souvent jeunes) contre les prises de contact hors de la plateforme. Les numéros courts
 * d'aide (114, 1014, 1011…) restent autorisés.
 */
export function contientCoordonnees(t: string): boolean {
  const chiffres = t.match(/\+?\d[\d\s.\-()]{5,}\d/g) ?? [];
  if (chiffres.some((c) => c.replace(/\D/g, '').length >= 7)) return true;
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t)) return true;
  return /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|net|org|bj|tg|fr|io|me|info)\b/i.test(t);
}

class ListeQuestionsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: THEMES_IDS }) @IsOptional() @IsIn(THEMES_IDS) theme?: ThemeId;
  @ApiPropertyOptional() @IsOptional() @Transform(texte) @IsString() @MaxLength(100) q?: string;
}

class QuestionDto {
  @ApiProperty({ enum: THEMES_IDS }) @IsIn(THEMES_IDS) theme: ThemeId;
  @ApiProperty() @Transform(texte) @IsString() @Length(8, 140, { message: 'Le titre doit contenir entre 8 et 140 caractères.' }) titre: string;
  @ApiProperty() @Transform(texte) @IsString() @Length(10, 3000, { message: 'La question doit contenir entre 10 et 3000 caractères.' }) corps: string;
}

class ReponseDto {
  @ApiProperty() @Transform(texte) @IsString() @Length(2, 3000, { message: 'La réponse doit contenir entre 2 et 3000 caractères.' }) corps: string;
}

class SignalementDto {
  @ApiProperty({ enum: MOTIFS_SIGNALEMENT }) @IsIn(MOTIFS_SIGNALEMENT) motif: MotifSignalement;
  @ApiPropertyOptional() @IsOptional() @Transform(texte) @IsString() @MaxLength(500) detail?: string;
}

class PseudonymeDto {
  @ApiProperty({ description: '3 à 24 caractères : lettres, chiffres, point, tiret, tiret bas' })
  @Transform(texte)
  @IsString()
  @Matches(PSEUDONYME, { message: 'Le pseudonyme doit contenir 3 à 24 caractères : lettres, chiffres, point, tiret ou tiret bas.' })
  pseudonyme: string;
}

/* ------------------------------------------------------------------ Vues */

const AUTEUR = {
  select: {
    id: true,
    pseudonyme: true,
    adhesions: {
      where: { organisation: { statutVerification: 'approuve' as const, origineProfil: 'studio' as const } },
      select: { organisation: { select: { nom: true, type: true } } },
      take: 1,
    },
  },
} satisfies Prisma.UtilisateurDefaultArgs;
type AuteurBrut = Prisma.UtilisateurGetPayload<typeof AUTEUR>;

function vueAuteur(a: AuteurBrut): AuteurVue {
  const org = a.adhesions[0]?.organisation;
  const badge: BadgeProfessionnel | undefined = org ? { type: org.type, organisation: org.nom } : undefined;
  return { pseudonyme: a.pseudonyme ?? 'Membre', ...(badge ? { badge } : {}) };
}

const extrait = (t: string) => (t.length > 180 ? `${t.slice(0, 177).trimEnd()}…` : t);

/**
 * Communauté Care4All : questions / réponses par thème, sous pseudonyme.
 * Lecture sans session ; publication, réponse et signalement avec session et pseudonyme.
 */
@ApiTags('Communauté')
@Controller()
export class CommunauteController {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------------------------------------------------------------- Pseudonyme */

  @Get('moi/pseudonyme')
  async monPseudonyme(@UtilisateurCourant() u: ContexteUtilisateur): Promise<PseudonymeVue> {
    const r = await this.prisma.utilisateur.findUniqueOrThrow({ where: { id: u.id }, select: { pseudonyme: true } });
    return { pseudonyme: r.pseudonyme };
  }

  @Put('moi/pseudonyme')
  @ApiOperation({ summary: 'Choisir ou changer son pseudonyme (unique, sans tenir compte de la casse)' })
  async choisirPseudonyme(@UtilisateurCourant() u: ContexteUtilisateur, @Body() d: PseudonymeDto): Promise<PseudonymeVue> {
    const autre = await this.prisma.utilisateur.findFirst({ where: { pseudonyme: { equals: d.pseudonyme, mode: 'insensitive' }, NOT: { id: u.id } }, select: { id: true } });
    if (autre) throw erreurApi(409, 'PSEUDONYME_PRIS', 'Ce pseudonyme est déjà utilisé : choisissez-en un autre.');
    // Comparaison sans casse ni accents (« Aicha » reprend « Aïcha »), mot par mot pour les prénoms et noms composés
    const simplifier = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const pseudo = simplifier(d.pseudonyme);
    const identite = [u.prenom, u.nom].flatMap((t) => [simplifier(t), ...simplifier(t).split(/[\s'’-]+/).filter((m) => m.length >= 3)]);
    if (identite.includes(pseudo)) {
      throw erreurApi(400, 'PSEUDONYME_IDENTIFIANT', 'Pour votre protection, choisissez un pseudonyme différent de votre prénom et de votre nom.');
    }
    try {
      const r = await this.prisma.utilisateur.update({ where: { id: u.id }, data: { pseudonyme: d.pseudonyme }, select: { pseudonyme: true } });
      return { pseudonyme: r.pseudonyme };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw erreurApi(409, 'PSEUDONYME_PRIS', 'Ce pseudonyme est déjà utilisé : choisissez-en un autre.');
      throw e;
    }
  }

  /* ---------------------------------------------------------------- Lecture */

  @Public()
  @Get('public/communaute/questions')
  @ApiOperation({ summary: 'Questions publiées (les plus récentes d’abord), filtrables par thème' })
  async questions(@Query() f: ListeQuestionsDto, @UtilisateurCourant() u?: ContexteUtilisateur): Promise<PageResultats<QuestionResume>> {
    const where: Prisma.QuestionCommunauteWhereInput = {
      statut: 'publie',
      ...(f.theme ? { theme: f.theme } : {}),
      ...(f.q ? { OR: [{ titre: { contains: f.q, mode: 'insensitive' } }, { corps: { contains: f.q, mode: 'insensitive' } }] } : {}),
    };
    const [total, liste] = await this.prisma.$transaction([
      this.prisma.questionCommunaute.count({ where }),
      this.prisma.questionCommunaute.findMany({
        where,
        include: { auteur: AUTEUR, reponses: { where: { statut: 'publie' }, select: { auteur: AUTEUR } } },
        orderBy: { creeLe: 'desc' },
        skip: (f.page - 1) * f.limite,
        take: f.limite,
      }),
    ]);
    return page(
      liste.map((q) => ({
        id: q.id,
        themeId: q.theme as ThemeId,
        titre: q.titre,
        extrait: extrait(q.corps),
        auteur: vueAuteur(q.auteur),
        nbReponses: q.reponses.length,
        reponduParProfessionnel: q.reponses.some((r) => r.auteur.adhesions.length > 0),
        creeLe: q.creeLe.toISOString(),
        ...(u && q.auteurId === u.id ? { estAuteur: true as const } : {}),
      })),
      total,
      f.page,
      f.limite,
    );
  }

  @Public()
  @Get('public/communaute/questions/:id')
  async question(@Param('id', ParseUUIDPipe) id: string, @UtilisateurCourant() u?: ContexteUtilisateur): Promise<QuestionDetail> {
    const q = await this.prisma.questionCommunaute.findFirst({
      where: { id, statut: 'publie' },
      include: { auteur: AUTEUR, reponses: { where: { statut: 'publie' }, include: { auteur: AUTEUR }, orderBy: { creeLe: 'asc' } } },
    });
    if (!q) throw erreurApi(404, 'INTROUVABLE', 'Question introuvable.');
    const reponses: ReponseVue[] = q.reponses
      .map((r) => ({ id: r.id, corps: r.corps, auteur: vueAuteur(r.auteur), creeLe: r.creeLe.toISOString(), ...(u && r.auteurId === u.id ? { estAuteur: true as const } : {}) }))
      // Réponses de professionnels vérifiés en premier, puis ordre chronologique.
      .sort((a, b) => Number(!!b.auteur.badge) - Number(!!a.auteur.badge));
    return {
      id: q.id,
      themeId: q.theme as ThemeId,
      titre: q.titre,
      corps: q.corps,
      auteur: vueAuteur(q.auteur),
      nbReponses: reponses.length,
      reponduParProfessionnel: reponses.some((r) => !!r.auteur.badge),
      creeLe: q.creeLe.toISOString(),
      ...(u && q.auteurId === u.id ? { estAuteur: true as const } : {}),
      reponses,
    };
  }

  /* ---------------------------------------------------------------- Publication */

  @Post('communaute/questions')
  @Throttle(LIMITE_COMMUNAUTE)
  @ApiOperation({ summary: 'Poser une question (publication directe, sous pseudonyme)' })
  async poser(@UtilisateurCourant() u: ContexteUtilisateur, @Body() d: QuestionDto) {
    await this.exigerPseudonyme(u.id);
    this.refuserCoordonnees(`${d.titre}\n${d.corps}`);
    const q = await this.prisma.questionCommunaute.create({ data: { auteurId: u.id, theme: d.theme, titre: d.titre, corps: d.corps } });
    return { id: q.id };
  }

  @Post('communaute/questions/:id/reponses')
  @Throttle(LIMITE_COMMUNAUTE)
  @ApiOperation({ summary: 'Répondre à une question publiée' })
  async repondre(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Body() d: ReponseDto) {
    await this.exigerPseudonyme(u.id);
    this.refuserCoordonnees(d.corps);
    const q = await this.prisma.questionCommunaute.findFirst({ where: { id, statut: 'publie' }, select: { id: true } });
    if (!q) throw erreurApi(404, 'INTROUVABLE', 'Question introuvable.');
    const r = await this.prisma.reponseCommunaute.create({ data: { questionId: id, auteurId: u.id, corps: d.corps } });
    return { id: r.id };
  }

  @Delete('communaute/questions/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Supprimer sa propre question' })
  async supprimerQuestion(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string) {
    const r = await this.prisma.questionCommunaute.updateMany({ where: { id, auteurId: u.id, statut: { not: 'supprime' } }, data: { statut: 'supprime' } });
    if (!r.count) throw erreurApi(404, 'INTROUVABLE', 'Question introuvable.');
  }

  @Delete('communaute/reponses/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Supprimer sa propre réponse' })
  async supprimerReponse(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string) {
    const r = await this.prisma.reponseCommunaute.updateMany({ where: { id, auteurId: u.id, statut: { not: 'supprime' } }, data: { statut: 'supprime' } });
    if (!r.count) throw erreurApi(404, 'INTROUVABLE', 'Réponse introuvable.');
  }

  /* ---------------------------------------------------------------- Signalements */

  @Post('communaute/questions/:id/signalement')
  @HttpCode(202)
  @Throttle(LIMITE_COMMUNAUTE)
  @ApiOperation({ summary: 'Signaler une question (une fois par personne)' })
  signalerQuestion(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Body() d: SignalementDto) {
    return this.signaler(u.id, { questionId: id }, d);
  }

  @Post('communaute/reponses/:id/signalement')
  @HttpCode(202)
  @Throttle(LIMITE_COMMUNAUTE)
  @ApiOperation({ summary: 'Signaler une réponse (une fois par personne)' })
  signalerReponse(@UtilisateurCourant() u: ContexteUtilisateur, @Param('id', ParseUUIDPipe) id: string, @Body() d: SignalementDto) {
    return this.signaler(u.id, { reponseId: id }, d);
  }

  /**
   * Enregistre le signalement (idempotent : un second signalement de la même personne ne compte pas), puis masque
   * automatiquement le message dès SEUIL_MASQUAGE_AUTOMATIQUE signalements non traités de personnes différentes.
   */
  private async signaler(auteurId: string, cible: { questionId: string } | { reponseId: string }, d: SignalementDto) {
    return this.prisma.$transaction(async (tx) => {
      const message = 'questionId' in cible
        ? await tx.questionCommunaute.findFirst({ where: { id: cible.questionId, statut: 'publie' }, select: { id: true, auteurId: true } })
        : await tx.reponseCommunaute.findFirst({ where: { id: cible.reponseId, statut: 'publie' }, select: { id: true, auteurId: true } });
      if (!message) throw erreurApi(404, 'INTROUVABLE', 'Message introuvable.');
      if (message.auteurId === auteurId) throw erreurApi(400, 'SIGNALEMENT_PROPRE_MESSAGE', 'Vous ne pouvez pas signaler votre propre message : supprimez-le si besoin.');
      const deja = await tx.signalementCommunaute.findFirst({ where: { auteurId, ...cible }, select: { id: true } });
      if (!deja) await tx.signalementCommunaute.create({ data: { auteurId, ...cible, motif: d.motif, detail: d.detail ?? null } });
      const nb = await tx.signalementCommunaute.count({ where: { ...cible, traite: false } });
      const masque = nb >= SEUIL_MASQUAGE_AUTOMATIQUE;
      if (masque) {
        const data = { statut: 'masque' as const, masqueAutomatiquement: true };
        if ('questionId' in cible) await tx.questionCommunaute.update({ where: { id: cible.questionId }, data });
        else await tx.reponseCommunaute.update({ where: { id: cible.reponseId }, data });
      }
      return { recu: true, masque };
    });
  }

  private async exigerPseudonyme(id: string) {
    const u = await this.prisma.utilisateur.findUniqueOrThrow({ where: { id }, select: { pseudonyme: true } });
    if (!u.pseudonyme) throw erreurApi(409, 'PSEUDONYME_REQUIS', 'Choisissez d’abord un pseudonyme pour publier dans la Communauté.');
  }

  private refuserCoordonnees(t: string) {
    if (contientCoordonnees(t)) {
      throw erreurApi(400, 'COORDONNEES_INTERDITES', 'Pour votre sécurité, ne partagez ni numéro de téléphone, ni adresse e-mail, ni lien dans la Communauté.');
    }
  }
}
