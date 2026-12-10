import { Injectable } from '@nestjs/common';
import type { RoleMembre } from '@prisma/client';
import type { AffiliationVue, ContexteUtilisateur } from '../auth/utilisateurs.service';
import { erreurApi } from '../securite/erreurs';

/**
 * Décisions d'accès aux ressources d'une organisation. Appelé à chaque requête :
 * identité (session) + appartenance à l'organisation demandée + statut de vérification + rôle du membre.
 * Un membre de l'organisation A n'obtient jamais les données privées de l'organisation B.
 */
@Injectable()
export class AccesOrganisationService {
  affiliation(u: ContexteUtilisateur, organisationId: string): AffiliationVue {
    const a = u.affiliations.find((x) => x.id === organisationId);
    if (!a) throw erreurApi(403, 'ACCES_REFUSE', 'Vous n’êtes pas membre de cette organisation.');
    return a;
  }

  /** Espace professionnel : réservé aux organisations approuvées. */
  exigerEspace(u: ContexteUtilisateur, organisationId: string, rolesAutorises?: RoleMembre[]): AffiliationVue {
    const a = this.affiliation(u, organisationId);
    if (a.statutVerification !== 'approuve') {
      throw erreurApi(403, 'ORGANISATION_NON_APPROUVEE', 'L’espace sera accessible après la vérification de votre organisation.');
    }
    if (rolesAutorises && !rolesAutorises.includes(a.role)) {
      throw erreurApi(403, 'ROLE_INSUFFISANT', 'Votre rôle dans l’organisation ne permet pas cette action.');
    }
    return a;
  }
}
