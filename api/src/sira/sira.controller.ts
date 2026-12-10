import { Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { erreurApi } from '../securite/erreurs';

/**
 * Passerelle Care4All → moteur Sira (équipe IA). Le moteur actuel (`D:\Sira_agent`) est une bibliothèque Python
 * sans API HTTP : aucune réponse n'est produite ici, ni simulée. Contrat attendu : docs/INTEGRATION-SIRA.md.
 */
@ApiTags('Sira')
@Controller('sira')
export class SiraController {
  @Post('messages')
  message() {
    throw erreurApi(503, 'SIRA_NON_CONNECTE', 'Sira n’est pas encore connectée : votre message n’a été ni envoyé ni enregistré.');
  }
}
