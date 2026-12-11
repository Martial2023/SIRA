import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { LIMITE_MAX, THEMES_IDS } from '../contrats/public.contrats';

const TYPES_ORG = ['ong', 'expert', 'structure'] as const;
const TYPES_CAMPAGNE = ['campagne', 'depistage', 'collecte_sang', 'sensibilisation'] as const;
const TYPES_CONTENU = ['capsule', 'article', 'video'] as const;
const TYPES_RESULTAT = ['organisation', 'professionnel', 'structure', 'campagne', 'contenu'] as const;

const texteNettoye = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const booleen = ({ value }: { value: unknown }) => (value === '1' || value === 'true' ? true : value === '0' || value === 'false' ? false : value);

/** Pagination commune : `page` à partir de 1, `limite` ≤ 50. */
export class PaginationDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: LIMITE_MAX, default: 12 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(LIMITE_MAX)
  limite = 12;
}

export class RechercheTexteDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Recherche plein texte (titre, description, mots-clés)' })
  @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ example: 'Cotonou' })
  @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(80)
  ville?: string;
}

export class AnnuaireDto extends RechercheTexteDto {
  @ApiPropertyOptional({ enum: TYPES_ORG }) @IsOptional() @IsIn(TYPES_ORG)
  type?: (typeof TYPES_ORG)[number];

  @ApiPropertyOptional({ description: 'Pays (ex. « Bénin », « Togo » ; casse ignorée)' })
  @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(60)
  pays?: string;

  @ApiPropertyOptional({ description: 'Domaine d’intervention (valeur exacte)' })
  @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(80)
  domaine?: string;

  @ApiPropertyOptional({ description: 'Uniquement les acteurs mis en avant par la modération' })
  @IsOptional() @Transform(booleen) @IsBoolean()
  en_avant?: boolean;
}

export class CampagnesDto extends RechercheTexteDto {
  @ApiPropertyOptional({ enum: TYPES_CAMPAGNE }) @IsOptional() @IsIn(TYPES_CAMPAGNE)
  type?: (typeof TYPES_CAMPAGNE)[number];

  @ApiPropertyOptional({ enum: THEMES_IDS }) @IsOptional() @IsIn(THEMES_IDS)
  theme?: string;

  @ApiPropertyOptional({ description: 'Campagnes qui se déroulent à partir de cette date (ISO)' })
  @IsOptional() @IsDateString()
  du?: string;

  @ApiPropertyOptional({ description: 'Campagnes qui commencent au plus tard à cette date (ISO)' })
  @IsOptional() @IsDateString()
  au?: string;

  @ApiPropertyOptional({ description: 'Slug de l’organisation' })
  @IsOptional() @Matches(/^[a-z0-9-]{1,80}$/)
  organisation?: string;

  /** Toléré pour compatibilité : seules les campagnes publiées sont jamais renvoyées. */
  @ApiPropertyOptional({ enum: ['publie'] }) @IsOptional() @IsIn(['publie'])
  statut?: 'publie';
}

export class ContenusDto extends PaginationDto {
  @ApiPropertyOptional() @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: THEMES_IDS }) @IsOptional() @IsIn(THEMES_IDS)
  theme?: string;

  @ApiPropertyOptional({ enum: TYPES_CONTENU }) @IsOptional() @IsIn(TYPES_CONTENU)
  type?: (typeof TYPES_CONTENU)[number];

  @ApiPropertyOptional({ description: 'Contenus mis à la une' }) @IsOptional() @Transform(booleen) @IsBoolean()
  une?: boolean;

  @ApiPropertyOptional({ enum: ['recent', 'titre'] }) @IsOptional() @IsIn(['recent', 'titre'])
  tri?: 'recent' | 'titre';

  @ApiPropertyOptional({ enum: ['publie'] }) @IsOptional() @IsIn(['publie'])
  statut?: 'publie';
}

export class RechercheDto {
  @ApiPropertyOptional() @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(100)
  q?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(texteNettoye) @IsString() @MaxLength(80)
  ville?: string;

  @ApiPropertyOptional({ description: 'Types de résultats séparés par des virgules', example: 'structure,campagne' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',').map((v) => v.trim()).filter(Boolean) : value))
  @IsIn(TYPES_RESULTAT, { each: true })
  types?: (typeof TYPES_RESULTAT)[number][];

  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: 5 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20)
  limite = 5;
}
