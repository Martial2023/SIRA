import { Injectable } from '@nestjs/common';
import type { RoleGlobal, RoleMembre, StatutVerification, TypeOrganisation } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AffiliationVue {
  id: string;
  nom: string;
  type: TypeOrganisation;
  statutVerification: StatutVerification;
  role: RoleMembre;
}

/** Contexte de sécurité d'une requête : relu en base à chaque appel. */
export interface ContexteUtilisateur {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  emailVerifie: boolean;
  roles: RoleGlobal[];
  affiliations: AffiliationVue[];
}

/** Réponse de `GET /moi` et `POST /auth/connexion` (contrat `UtilisateurConnecte` du frontend). */
export interface UtilisateurConnecteVue {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  emailVerifie: boolean;
  roles: ('citoyen' | 'membre_organisation' | 'moderateur' | 'administrateur' | 'relecteur_sante')[];
  organisations: AffiliationVue[];
}

@Injectable()
export class UtilisateursService {
  constructor(private readonly prisma: PrismaService) {}

  async chargerContexte(id: string): Promise<ContexteUtilisateur | null> {
    const u = await this.prisma.utilisateur.findUnique({
      where: { id },
      include: { adhesions: { include: { organisation: true }, orderBy: { creeLe: 'asc' } } },
    });
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      prenom: u.prenom,
      nom: u.nom,
      emailVerifie: u.emailVerifie,
      roles: u.roles,
      affiliations: u.adhesions.map((a) => ({
        id: a.organisation.id,
        nom: a.organisation.nom,
        type: a.organisation.type,
        statutVerification: a.organisation.statutVerification,
        role: a.role,
      })),
    };
  }

  vue(c: ContexteUtilisateur): UtilisateurConnecteVue {
    const roles: UtilisateurConnecteVue['roles'] = [...c.roles];
    if (c.affiliations.length) roles.push('membre_organisation');
    return { id: c.id, prenom: c.prenom, nom: c.nom, email: c.email, emailVerifie: c.emailVerifie, roles, organisations: c.affiliations };
  }
}
