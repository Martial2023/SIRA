import { Inject, Injectable, Logger } from '@nestjs/common';
import type { RoleGlobal, RoleMembre, StatutVerification, TypeOrganisation } from '@prisma/client';
import { Configuration, CONFIGURATION } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';

export interface AffiliationVue {
  id: string;
  nom: string;
  type: TypeOrganisation;
  statutVerification: StatutVerification;
  role: RoleMembre;
  /** PHASE DE TEST : date de l'approbation automatique prévue (candidature encore « soumise »). */
  approbationAutoLe?: string;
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
  private readonly journal = new Logger('Studio');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  /**
   * PHASE DE TEST (APPROBATION_STUDIO_AUTO_SECONDES) : date d'approbation automatique d'une organisation, ou `null`.
   * Seulement si le réglage est actif, si le dossier est encore « soumis » (aucune décision de la modération)
   * et si la date a été enregistrée au dépôt de la candidature.
   */
  private dateApprobationAuto(o: { statutVerification: StatutVerification; origineProfil: string; dossierCandidature: unknown }): Date | null {
    if (!this.config.approbationTest || o.statutVerification !== 'soumis' || o.origineProfil !== 'studio') return null;
    const valeur = (o.dossierCandidature as { approbationAutoLe?: unknown } | null)?.approbationAutoLe;
    const date = typeof valeur === 'string' ? new Date(valeur) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
  }

  async chargerContexte(id: string): Promise<ContexteUtilisateur | null> {
    const u = await this.prisma.utilisateur.findUnique({
      where: { id },
      include: { adhesions: { include: { organisation: true }, orderBy: { creeLe: 'asc' } } },
    });
    if (!u) return null;
    for (const a of u.adhesions) {
      const date = this.dateApprobationAuto(a.organisation);
      if (!date || date > new Date()) continue;
      // Condition « encore soumis » répétée dans la requête : une décision de la modération entre-temps l'emporte.
      const { count } = await this.prisma.organisation.updateMany({
        where: { id: a.organisation.id, statutVerification: 'soumis' },
        data: { statutVerification: 'approuve', noteModeration: 'Approuvée automatiquement (phase de test, sans vérification humaine).' },
      });
      if (count) {
        a.organisation.statutVerification = 'approuve';
        this.journal.log(`[PHASE DE TEST] Organisation approuvée automatiquement : ${a.organisation.id}`);
      }
    }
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
        ...(this.dateApprobationAuto(a.organisation) ? { approbationAutoLe: this.dateApprobationAuto(a.organisation)!.toISOString() } : {}),
      })),
    };
  }

  vue(c: ContexteUtilisateur): UtilisateurConnecteVue {
    const roles: UtilisateurConnecteVue['roles'] = [...c.roles];
    if (c.affiliations.length) roles.push('membre_organisation');
    return { id: c.id, prenom: c.prenom, nom: c.nom, email: c.email, emailVerifie: c.emailVerifie, roles, organisations: c.affiliations };
  }
}
