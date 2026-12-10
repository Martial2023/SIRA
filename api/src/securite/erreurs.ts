import { HttpException } from '@nestjs/common';

/** Erreur d'API au format commun : `{ statusCode, code, message }` (le frontend lit `code`). */
export function erreurApi(statut: number, code: string, message: string): HttpException {
  return new HttpException({ statusCode: statut, code, message }, statut);
}
