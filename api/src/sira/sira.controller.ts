import { Body, Controller, Delete, Get, HttpCode, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiConsumes, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur } from '../auth/utilisateurs.service';
import { EtatSiraVue, LANGUES_TEXTE_SIRA, LANGUES_VOIX_SIRA, LangueSira, MessageHistoriqueSira, SuiviTacheSira, TacheSira } from '../contrats/sira.contrats';
import { erreurApi } from '../securite/erreurs';
import { LIMITE_SIRA } from '../securite/limites';
import { SiraService } from './sira.service';

const nettoyer = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const PAYS = ['BJ', 'TG'] as const;
/** Note vocale : 2 min d'opus ≈ 1 Mo ; marge pour m4a / wav courts. */
const TAILLE_MAX_AUDIO = 8 * 1024 * 1024;
const TYPES_AUDIO = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/mpeg', 'audio/wav', 'audio/x-wav'];
const EXTENSIONS: Record<string, string> = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };

class LocaliteDto {
  @ApiPropertyOptional({ description: 'Ville ou commune, pour l’orientation' }) @IsOptional() @Transform(nettoyer) @IsString() @MaxLength(80) ville?: string;
  @ApiPropertyOptional({ enum: PAYS }) @IsOptional() @IsIn(PAYS) pays?: (typeof PAYS)[number];
}

class MessageDto extends LocaliteDto {
  @ApiProperty() @Transform(nettoyer) @IsString() @Length(1, 2000) message: string;
  @ApiPropertyOptional({ enum: LANGUES_TEXTE_SIRA, description: 'Absent : détection automatique' }) @IsOptional() @IsIn(LANGUES_TEXTE_SIRA) langue?: LangueSira;
}

class VoixDto extends LocaliteDto {
  @ApiProperty({ enum: LANGUES_VOIX_SIRA, description: 'Langue parlée dans la note' }) @IsIn(LANGUES_VOIX_SIRA) langue: LangueSira;
}

class TacheParam {
  @Matches(/^[A-Za-z0-9_-]{1,100}$/) id: string;
}

/**
 * Sira, agent de santé de Care4All : passerelle vers l'API Sira (équipe IA), réservée aux personnes connectées.
 * Mode asynchrone : la demande renvoie une tâche, l'application l'interroge jusqu'à la réponse (Sira peut mettre
 * 15 à 35 s pour un texte, ~90 s pour une note vocale en fon ou en éwé, davantage au réveil des modèles).
 */
@ApiTags('Sira')
@Controller('sira')
export class SiraController {
  constructor(private readonly sira: SiraService) {}

  @Get('etat')
  @ApiOperation({ summary: 'État de Sira : prête, en réveil (pas une panne), en panne ou non connectée' })
  async etat(): Promise<EtatSiraVue> {
    return { etat: await this.sira.etat() };
  }

  @Post('reveil')
  @HttpCode(202)
  @ApiOperation({ summary: 'Réveiller Sira à l’ouverture de la conversation (réponse immédiate)' })
  reveil() {
    this.sira.reveiller();
    return { recu: true };
  }

  @Post('messages')
  @HttpCode(202)
  @Throttle(LIMITE_SIRA)
  @ApiOperation({ summary: 'Envoyer une question écrite (français ou anglais) ; la réponse arrive par /sira/taches/:id' })
  envoyer(@UtilisateurCourant() u: ContexteUtilisateur, @Body() d: MessageDto): Promise<TacheSira> {
    return this.sira.envoyerTexte(u.id, d.message, d);
  }

  @Post('voix')
  @HttpCode(202)
  @Throttle(LIMITE_SIRA)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Envoyer une note vocale (fr, en, fon, éwé) ; réponse écrite et vocale par /sira/taches/:id' })
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: TAILLE_MAX_AUDIO, files: 1, fields: 10, fieldSize: 200 } }))
  envoyerVoix(@UtilisateurCourant() u: ContexteUtilisateur, @Body() d: VoixDto, @UploadedFile() audio?: Express.Multer.File): Promise<TacheSira> {
    if (!audio || !audio.size) throw erreurApi(400, 'AUDIO_REQUIS', 'Aucune note vocale reçue.');
    const type = audio.mimetype.split(';')[0].trim().toLowerCase();
    if (!TYPES_AUDIO.includes(type)) throw erreurApi(400, 'AUDIO_FORMAT', 'Format audio non pris en charge (webm, ogg, m4a, mp3 ou wav).');
    return this.sira.envoyerVoix(u.id, { contenu: audio.buffer, type, nom: `note.${EXTENSIONS[type]}` }, d);
  }

  @Get('taches/:id')
  @ApiOperation({ summary: 'Suivre une demande : en cours, terminée (réponse) ou en erreur' })
  suivre(@UtilisateurCourant() u: ContexteUtilisateur, @Param() p: TacheParam): Promise<SuiviTacheSira> {
    return this.sira.suivre(u.id, p.id);
  }

  @Get('conversation')
  @ApiOperation({ summary: 'Historique de la conversation en cours avec Sira' })
  historique(@UtilisateurCourant() u: ContexteUtilisateur): Promise<MessageHistoriqueSira[]> {
    return this.sira.historique(u.id);
  }

  @Delete('conversation')
  @HttpCode(204)
  @ApiOperation({ summary: 'Effacer la conversation (supprimée chez Sira)' })
  effacer(@UtilisateurCourant() u: ContexteUtilisateur): Promise<void> {
    return this.sira.effacer(u.id);
  }
}
