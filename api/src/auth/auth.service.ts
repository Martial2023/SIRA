import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { Configuration, CONFIGURATION } from '../config/configuration';
import { PrismaService } from '../prisma/prisma.service';
import { erreurApi } from '../securite/erreurs';
import { empreinte, nouveauJeton } from '../securite/jetons';
import { ConnexionDto, InscriptionDto } from './dto/auth.dto';
import { SessionsService } from './sessions.service';

/** Paramètres Argon2id (recommandations OWASP). */
export const OPTIONS_ARGON2 = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const normaliserEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  private readonly journal = new Logger('Auth');
  /** Empreinte factice : la vérification prend le même temps que le compte existe ou non. */
  private empreinteFactice?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  async inscrire(d: InscriptionDto) {
    const maintenant = new Date();
    try {
      await this.prisma.utilisateur.create({
        data: {
          email: normaliserEmail(d.email),
          motDePasseHash: await argon2.hash(d.motDePasse, OPTIONS_ARGON2),
          prenom: d.prenom.trim(),
          nom: d.nom.trim(),
          conditionsAccepteesLe: maintenant,
          confidentialiteAccepteeLe: maintenant,
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw erreurApi(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cette adresse.');
      }
      throw e;
    }
    // Aucun service d'envoi d'e-mail n'est configuré : on ne prétend pas en avoir envoyé un.
    return { emailVerificationEnvoye: false };
  }

  /** Vérifie les identifiants ; renvoie l'identifiant de l'utilisateur ou lève 401/403. */
  async verifierIdentifiants(d: ConnexionDto): Promise<string> {
    const u = await this.prisma.utilisateur.findUnique({ where: { email: normaliserEmail(d.email) } });
    if (!u) {
      this.empreinteFactice ??= argon2.hash(nouveauJeton(), OPTIONS_ARGON2);
      await argon2.verify(await this.empreinteFactice, d.motDePasse).catch(() => false);
      throw erreurApi(401, 'IDENTIFIANTS_INVALIDES', 'Adresse e-mail ou mot de passe incorrect.');
    }
    const ok = await argon2.verify(u.motDePasseHash, d.motDePasse).catch(() => false);
    if (!ok) throw erreurApi(401, 'IDENTIFIANTS_INVALIDES', 'Adresse e-mail ou mot de passe incorrect.');
    if (this.config.verificationEmailObligatoire && !u.emailVerifie) {
      throw erreurApi(403, 'EMAIL_NON_VERIFIE', 'Adresse e-mail à confirmer.');
    }
    return u.id;
  }

  /**
   * Demande de réinitialisation : réponse identique que le compte existe ou non.
   * Aucun e-mail n'est envoyé (service non configuré) : en développement, le lien est écrit dans le journal du serveur.
   */
  async demanderReinitialisation(email: string) {
    const u = await this.prisma.utilisateur.findUnique({ where: { email: normaliserEmail(email) } });
    if (!u) return;
    const jeton = nouveauJeton();
    await this.prisma.reinitialisationMotDePasse.create({
      data: { utilisateurId: u.id, jetonEmpreinte: empreinte(jeton), expireLe: new Date(Date.now() + 30 * 60_000) },
    });
    if (this.config.environnement === 'development') {
      this.journal.warn(`[DÉVELOPPEMENT] Lien de réinitialisation (aucun e-mail envoyé) : /app/mot-de-passe-oublie?jeton=${jeton}`);
    }
  }

  async reinitialiser(jeton: string, motDePasse: string) {
    const demande = await this.prisma.reinitialisationMotDePasse.findUnique({ where: { jetonEmpreinte: empreinte(jeton) } });
    if (!demande || demande.utiliseLe || demande.expireLe <= new Date()) {
      throw erreurApi(400, 'JETON_INVALIDE', 'Ce lien de réinitialisation est invalide ou a expiré.');
    }
    await this.prisma.$transaction([
      this.prisma.utilisateur.update({ where: { id: demande.utilisateurId }, data: { motDePasseHash: await argon2.hash(motDePasse, OPTIONS_ARGON2) } }),
      this.prisma.reinitialisationMotDePasse.update({ where: { id: demande.id }, data: { utiliseLe: new Date() } }),
    ]);
    // Toutes les sessions ouvertes sont fermées après un changement de mot de passe.
    await this.sessions.revoquerToutes(demande.utilisateurId);
  }
}
