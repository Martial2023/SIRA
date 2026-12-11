import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorateurs';
import { erreurApi } from '../securite/erreurs';
import { PublicService } from './public.service';
import { AnnuaireDto, CampagnesDto, ContenusDto, RechercheDto } from './requetes.dto';

const SLUG = /^[a-z0-9-]{1,120}$/;
const slugValide = (s: string) => {
  if (!SLUG.test(s)) throw erreurApi(404, 'INTROUVABLE', 'Ressource introuvable.');
  return s;
};

/**
 * Données publiques, sans session : uniquement des organisations approuvées, des campagnes publiées et des
 * contenus publiés (relus). Contrats : `src/contrats/public.contrats.ts`.
 */
@ApiTags('Public')
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly service: PublicService) {}

  @Get('annuaire')
  @ApiOperation({ summary: 'Annuaire Santé : ONG, experts et structures approuvés (paginé)' })
  annuaire(@Query() f: AnnuaireDto) {
    return this.service.annuaire(f);
  }

  @Get('organisations/:slug')
  @ApiOperation({ summary: 'Fiche publique d’une organisation (version approuvée)' })
  organisation(@Param('slug') slug: string) {
    return this.service.organisation(slugValide(slug));
  }

  @Get('campagnes')
  @ApiOperation({ summary: 'Campagnes publiées à venir, filtrables (paginé)' })
  campagnes(@Query() f: CampagnesDto) {
    return this.service.campagnes(f);
  }

  @Get('campagnes/:idOuSlug')
  @ApiOperation({ summary: 'Fiche d’une campagne publiée (UUID ou slug)' })
  campagne(@Param('idOuSlug') idOuSlug: string) {
    if (!/^[a-z0-9-]{1,120}$/i.test(idOuSlug)) throw erreurApi(404, 'INTROUVABLE', 'Campagne introuvable.');
    return this.service.campagne(idOuSlug);
  }

  @Get('contenus')
  @ApiOperation({ summary: 'Santé & Conseils : contenus publiés et relus (paginé)' })
  contenus(@Query() f: ContenusDto) {
    return this.service.contenus(f);
  }

  @Get('contenus/:slug')
  @ApiOperation({ summary: 'Fiche d’un contenu publié' })
  contenu(@Param('slug') slug: string) {
    return this.service.contenu(slugValide(slug));
  }

  @Get('recherche')
  @ApiOperation({ summary: 'Recherche unifiée (format stable `ResultatRecherche`, préparé pour Sira via NestJS)' })
  recherche(@Query() f: RechercheDto) {
    return this.service.recherche(f);
  }
}
