import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Equals, IsEmail, IsString, Length, Matches, MaxLength, ValidateNested } from 'class-validator';

/** Même règle que le formulaire React : au moins 8 caractères, dont une lettre et un chiffre. */
export const REGLE_MOT_DE_PASSE = /^(?=.*[A-Za-zÀ-ÿ])(?=.*\d).{8,128}$/;

class Consentements {
  @ApiProperty() @Equals(true, { message: 'Les conditions d’utilisation doivent être acceptées.' }) conditions: boolean;
  @ApiProperty() @Equals(true, { message: 'La politique de confidentialité doit être acceptée.' }) confidentialite: boolean;
}

export class InscriptionDto {
  @ApiProperty() @IsString() @Length(1, 80) prenom: string;
  @ApiProperty() @IsString() @Length(1, 80) nom: string;
  @ApiProperty() @IsEmail({}, { message: 'Adresse e-mail invalide.' }) @MaxLength(254) email: string;
  @ApiProperty({ description: '8 caractères minimum, dont une lettre et un chiffre' })
  @IsString()
  @Matches(REGLE_MOT_DE_PASSE, { message: 'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.' })
  motDePasse: string;
  @ApiProperty({ type: Consentements }) @ValidateNested() @Type(() => Consentements) consentements: Consentements;
}

export class ConnexionDto {
  @ApiProperty() @IsEmail({}, { message: 'Adresse e-mail invalide.' }) @MaxLength(254) email: string;
  @ApiProperty() @IsString() @Length(1, 128) motDePasse: string;
}

export class OubliDto {
  @ApiProperty() @IsEmail({}, { message: 'Adresse e-mail invalide.' }) @MaxLength(254) email: string;
}

export class ReinitialisationDto {
  @ApiProperty() @IsString() @Length(20, 100) jeton: string;
  @ApiProperty()
  @IsString()
  @Matches(REGLE_MOT_DE_PASSE, { message: 'Le mot de passe doit contenir au moins 8 caractères, dont une lettre et un chiffre.' })
  motDePasse: string;
}

export class VerificationEmailDto {
  @ApiProperty() @IsString() @Length(20, 100) jeton: string;
}
