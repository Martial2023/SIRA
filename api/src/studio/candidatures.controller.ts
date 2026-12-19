/// <reference types="multer" />
import { Body, Controller, HttpCode, Inject, Post, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { Transform } from 'class-transformer';
import { Equals, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { createHash } from 'node:crypto';
import { normaliserEmail, OPTIONS_ARGON2, AuthService } from '../auth/auth.service';
import { Public } from '../auth/decorateurs';
import { REGLE_MOT_DE_PASSE } from '../auth/dto/auth.dto';
import { creerSlug } from '../commun/slug';
import { Configuration, CONFIGURATION } from '../config/configuration';
import { EmailService, modeles } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';
import { LIMITE_AUTH } from '../securite/limites';

export const JUSTIFICATIFS = { max: 5, tailleMax: 10 * 1024 * 1024 } as const;
const PROFILS = ['ong', 'expert', 'structure'] as const;
const texte = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Champs texte du formulaire multipart (les cases cochées arrivent sous la forme « true »). */
export class CandidatureDto {
  @ApiProperty({ enum: PROFILS }) @IsIn(PROFILS, { message: 'Profil inconnu.' }) profil: (typeof PROFILS)[number];
  @ApiProperty() @Transform(texte) @IsString() @Length(2, 120, { message: 'Indiquez votre nom complet.' }) nom: string;
  @ApiProperty() @Transform(texte) @IsEmail({}, { message: 'Adresse e-mail invalide.' }) @MaxLength(254) email: string;
  @ApiProperty()
  @IsString()
  @Matches(REGLE_MOT_DE_PASSE, { message: 'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.' })
  motDePasse: string;
  @ApiProperty() @Transform(texte) @IsString() @Length(2, 160, { message: 'Indiquez le nom de l’organisation.' }) organisation: string;
  @ApiProperty() @Transform(texte) @IsString() @Length(2, 120, { message: 'Indiquez votre fonction.' }) fonction: string;
  @ApiProperty() @Transform(texte) @IsString() @Length(2, 80, { message: 'Indiquez votre ville.' }) ville: string;
  @ApiPropertyOptional() @IsOptional() @Transform(texte) @IsString() @MaxLength(80) numero?: string;
  @ApiProperty() @Equals('true', { message: 'Vous devez accepter les conditions d’utilisation.' }) conditions: string;
  @ApiProperty() @Equals('true', { message: 'Vous devez accepter la politique de confidentialité.' }) confidentialite: string;
  @ApiProperty() @Equals('true', { message: 'Vous devez certifier l’exactitude des informations.' }) exactitude: string;
  @ApiProperty() @Equals('true', { message: 'Vous devez accepter l’examen de votre dossier.' }) examen: string;
}

/** Type réel d'après le contenu du fichier (on ne fait jamais confiance au type annoncé par le navigateur). */
export function typeReel(contenu: Buffer): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  if (contenu.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (contenu[0] === 0xff && contenu[1] === 0xd8 && contenu[2] === 0xff) return 'image/jpeg';
  if (contenu.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

/** Nom de fichier affichable et sûr (pas de chemin, pas de caractères de contrôle). */
export function nomFichierSur(nom: string): string {
  const propre = (Buffer.from(nom, 'latin1').toString('utf8') || nom)
    .split(/[\\/]/)
    .pop()!
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '_')
    .trim()
    .slice(0, 120);
  return propre || 'justificatif';
}

/**
 * Candidature Care4All Studio (ONG, expert, structure) : crée en une transaction
 * le compte du responsable, l'organisation « soumise » à vérification, son adhésion (propriétaire)
 * et les justificatifs (privés). Aucun accès Studio avant approbation par la modération.
 */
@ApiTags('Studio')
@Controller('studio/candidatures')
export class CandidaturesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly email: EmailService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  @Public()
  @Throttle(LIMITE_AUTH)
  @Post()
  @HttpCode(201)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Déposer une candidature Studio (compte + organisation + justificatifs)' })
  @UseInterceptors(FilesInterceptor('justificatifs', JUSTIFICATIFS.max, { limits: { fileSize: JUSTIFICATIFS.tailleMax, fields: 20, fieldSize: 10_000 } }))
  async deposer(@Body() d: CandidatureDto, @UploadedFiles() fichiers: Express.Multer.File[] = []) {
    if (!fichiers.length) throw erreurApi(400, 'JUSTIFICATIF_MANQUANT', 'Ajoutez au moins un justificatif.');
    const pieces = fichiers.map((f) => {
      const type = typeReel(f.buffer);
      if (!type) throw erreurApi(400, 'FICHIER_REFUSE', `Fichier refusé (PDF, JPG ou PNG uniquement) : ${nomFichierSur(f.originalname)}`);
      return {
        nomFichier: nomFichierSur(f.originalname),
        typeMime: type,
        taille: f.size,
        empreinteSha256: createHash('sha256').update(f.buffer).digest('hex'),
        contenu: f.buffer,
      };
    });

    const [prenom, ...reste] = d.nom.split(/\s+/);
    const maintenant = new Date();
    const motDePasseHash = await argon2.hash(d.motDePasse, OPTIONS_ARGON2);
    // Compte de TEST (développement) : adresse confirmée automatiquement après le délai. L'organisation, elle,
    // reste « soumise » : seule la modération peut l'approuver.
    const confirmationTestLe = this.auth.dateConfirmationTest(d.email, maintenant);
    // PHASE DE TEST : approbation automatique prévue (voir UtilisateursService), uniquement si le réglage est actif.
    const approbation = this.config.approbationTest;
    const approbationAutoLe = approbation ? new Date(maintenant.getTime() + approbation.delaiSecondes * 1000).toISOString() : undefined;
    let resultat: { utilisateur: { id: string; prenom: string; email: string }; organisationId: string };
    try {
      resultat = await this.prisma.$transaction(async (tx) => {
        const utilisateur = await tx.utilisateur.create({
          data: {
            email: normaliserEmail(d.email),
            motDePasseHash,
            prenom,
            nom: reste.join(' ') || prenom,
            conditionsAccepteesLe: maintenant,
            confidentialiteAccepteeLe: maintenant,
            confirmationTestLe,
          },
          select: { id: true, prenom: true, email: true },
        });
        const organisation = await tx.organisation.create({
          data: {
            slug: creerSlug(d.organisation),
            nom: d.organisation,
            type: d.profil,
            statutVerification: 'soumis',
            dossierCandidature: {
              responsable: d.nom,
              fonction: d.fonction,
              ville: d.ville,
              ...(d.numero ? { numero: d.numero } : {}),
              engagements: { exactitude: maintenant.toISOString(), examen: maintenant.toISOString() },
              soumisLe: maintenant.toISOString(),
              ...(approbationAutoLe ? { approbationAutoLe } : {}),
            },
            adhesions: { create: { utilisateurId: utilisateur.id, role: 'proprietaire' } },
            justificatifs: { create: pieces },
          },
          select: { id: true },
        });
        return { utilisateur, organisationId: organisation.id };
      }, { timeout: 60_000 });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw erreurApi(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez une autre adresse professionnelle.');
      }
      throw e;
    }

    const suite = await this.auth.suiteCreation(resultat.utilisateur, confirmationTestLe);
    // Aucun e-mail réel vers une adresse de test.
    if (this.email.actif && !confirmationTestLe) await this.email.envoyer({ a: resultat.utilisateur.email, ...modeles.candidatureRecue(prenom, d.organisation) });
    return {
      organisationId: resultat.organisationId,
      statut: 'soumis' as const,
      ...suite,
      ...(approbation ? { approbationTest: { delaiSecondes: approbation.delaiSecondes } } : {}),
    };
  }
}
