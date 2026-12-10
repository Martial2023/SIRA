import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UtilisateurCourant } from '../auth/decorateurs';
import { ContexteUtilisateur, UtilisateursService } from '../auth/utilisateurs.service';

@ApiTags('Compte')
@Controller('moi')
export class MoiController {
  constructor(private readonly utilisateurs: UtilisateursService) {}

  /** 200 : utilisateur courant, rôles et organisations. 401 NON_AUTHENTIFIE ou SESSION_EXPIREE. */
  @Get()
  moi(@UtilisateurCourant() u: ContexteUtilisateur) {
    return this.utilisateurs.vue(u);
  }
}
