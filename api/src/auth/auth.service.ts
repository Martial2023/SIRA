import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { adresseDeTest, Configuration, CONFIGURATION } from '../config/configuration';
import { EmailService, modeles } from '../email/email.service';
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
    private readonly email: EmailService,
    @Inject(CONFIGURATION) private readonly config: Configuration,
  ) {}

  /**
   * Date à partir de laquelle un compte de TEST pourra être confirmé automatiquement, ou `null`.
   * Uniquement si le mécanisme est configuré (développement) et si l'adresse est réservée aux tests.
   */
  dateConfirmationTest(email: string, maintenant = new Date()): Date | null {
    const c = this.config.confirmationTest;
    if (!c || !adresseDeTest(email, c.domaines)) return null;
    return new Date(maintenant.getTime() + c.delaiSecondes * 1000);
  }

  /** Réponse commune (inscription, candidature) : aucun e-mail réel pour un compte de test confirmé automatiquement. */
  async suiteCreation(u: { id: string; prenom: string; email: string }, confirmationTestLe: Date | null) {
    if (confirmationTestLe) {
      return { emailVerificationEnvoye: false, confirmationTest: { delaiSecondes: Math.max(0, Math.ceil((confirmationTestLe.getTime() - Date.now()) / 1000)) } };
    }
    return { emailVerificationEnvoye: await this.envoyerVerification(u) };
  }

  /** Confirme l'adresse si le compte de test est éligible et le délai écoulé (contrôle serveur, date persistante). */
  private async confirmerSiEligible(u: { id: string; email: string; emailVerifie: boolean; confirmationTestLe: Date | null }): Promise<boolean> {
    const c = this.config.confirmationTest;
    if (u.emailVerifie) return true;
    if (!c || !u.confirmationTestLe || !adresseDeTest(u.email, c.domaines) || u.confirmationTestLe > new Date()) return false;
    await this.prisma.utilisateur.update({ where: { id: u.id }, data: { emailVerifie: true } });
    this.journal.log(`[DÉVELOPPEMENT] Adresse de test confirmée automatiquement : ${u.email}`);
    return true;
  }

  /**
   * `POST /auth/confirmation-test` : demandé par l'écran après le délai. Identifiants exigés (comme une connexion),
   * aucune adresse arbitraire n'est acceptée. 404 si le mécanisme n'est pas configuré.
   */
  async confirmerCompteTest(email: string, motDePasse: string) {
    if (!this.config.confirmationTest) throw erreurApi(404, 'INDISPONIBLE', 'Fonction de développement non activée.');
    const u = await this.utilisateurAuthentifie(email, motDePasse);
    if (u.emailVerifie) return;
    if (!u.confirmationTestLe || !adresseDeTest(u.email, this.config.confirmationTest.domaines)) {
      throw erreurApi(403, 'CONFIRMATION_TEST_NON_ELIGIBLE', 'Ce compte n’est pas un compte de test : il doit être confirmé par e-mail.');
    }
    const reste = Math.ceil((u.confirmationTestLe.getTime() - Date.now()) / 1000);
    if (reste > 0) {
      throw new HttpException({ statusCode: 409, code: 'CONFIRMATION_EN_ATTENTE', message: 'Confirmation de test pas encore disponible.', resteSecondes: reste }, 409);
    }
    await this.confirmerSiEligible(u);
  }

  /** Crée un lien de confirmation d'adresse (48 h) et l'envoie. Renvoie `true` si l'e-mail est réellement parti. */
  async envoyerVerification(u: { id: string; prenom: string; email: string }): Promise<boolean> {
    if (!this.email.actif) return false;
    const jeton = nouveauJeton();
    await this.prisma.verificationEmail.create({
      data: { utilisateurId: u.id, jetonEmpreinte: empreinte(jeton), expireLe: new Date(Date.now() + 48 * 3_600_000) },
    });
    return this.email.envoyer({ a: u.email, ...modeles.verification(u.prenom, this.email.lien(`/app/verifier-email?jeton=${jeton}`)) });
  }

  async inscrire(d: InscriptionDto) {
    const maintenant = new Date();
    let cree: { id: string; prenom: string; email: string };
    const confirmationTestLe = this.dateConfirmationTest(d.email, maintenant);
    try {
      cree = await this.prisma.utilisateur.create({
        data: {
          email: normaliserEmail(d.email),
          motDePasseHash: await argon2.hash(d.motDePasse, OPTIONS_ARGON2),
          prenom: d.prenom.trim(),
          nom: d.nom.trim(),
          conditionsAccepteesLe: maintenant,
          confidentialiteAccepteeLe: maintenant,
          confirmationTestLe,
        },
        select: { id: true, prenom: true, email: true },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw erreurApi(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cette adresse.');
      }
      throw e;
    }
    // On ne dit « e-mail envoyé » que s'il est réellement parti (jamais sans service d'envoi configuré).
    return this.suiteCreation(cree, confirmationTestLe);
  }

  /** Confirme l'adresse e-mail à partir du lien reçu (jeton à usage unique, 48 h). */
  async verifierEmail(jeton: string) {
    const v = await this.prisma.verificationEmail.findUnique({ where: { jetonEmpreinte: empreinte(jeton) } });
    if (!v || v.utiliseLe || v.expireLe <= new Date()) {
      throw erreurApi(400, 'JETON_INVALIDE', 'Ce lien de confirmation est invalide ou a expiré.');
    }
    await this.prisma.$transaction([
      this.prisma.utilisateur.update({ where: { id: v.utilisateurId }, data: { emailVerifie: true } }),
      this.prisma.verificationEmail.update({ where: { id: v.id }, data: { utiliseLe: new Date() } }),
    ]);
  }

  /**
   * Renvoi du lien de confirmation : réponse identique que le compte existe ou non (aucune divulgation).
   * `emailEnvoye` indique seulement si un service d'envoi est configuré.
   */
  async renvoyerVerification(email: string): Promise<{ emailEnvoye: boolean }> {
    const u = await this.prisma.utilisateur.findUnique({ where: { email: normaliserEmail(email) }, select: { id: true, prenom: true, email: true, emailVerifie: true } });
    if (u && !u.emailVerifie) await this.envoyerVerification(u);
    return { emailEnvoye: this.email.actif };
  }

  /** Utilisateur dont les identifiants sont corrects (temps constant que le compte existe ou non), sinon 401. */
  private async utilisateurAuthentifie(email: string, motDePasse: string) {
    const u = await this.prisma.utilisateur.findUnique({ where: { email: normaliserEmail(email) } });
    if (!u) {
      this.empreinteFactice ??= argon2.hash(nouveauJeton(), OPTIONS_ARGON2);
      await argon2.verify(await this.empreinteFactice, motDePasse).catch(() => false);
      throw erreurApi(401, 'IDENTIFIANTS_INVALIDES', 'Adresse e-mail ou mot de passe incorrect.');
    }
    const ok = await argon2.verify(u.motDePasseHash, motDePasse).catch(() => false);
    if (!ok) throw erreurApi(401, 'IDENTIFIANTS_INVALIDES', 'Adresse e-mail ou mot de passe incorrect.');
    return u;
  }

  /** Vérifie les identifiants ; renvoie l'identifiant de l'utilisateur ou lève 401/403. */
  async verifierIdentifiants(d: ConnexionDto): Promise<string> {
    const u = await this.utilisateurAuthentifie(d.email, d.motDePasse);
    // Compte de test éligible dont le délai est écoulé : confirmé ici aussi (même si l'écran a été fermé).
    const verifie = await this.confirmerSiEligible(u);
    if (this.config.verificationEmailObligatoire && !verifie) {
      throw erreurApi(403, 'EMAIL_NON_VERIFIE', 'Adresse e-mail à confirmer.');
    }
    return u.id;
  }

  /**
   * Demande de réinitialisation : réponse identique que le compte existe ou non (aucune divulgation).
   * `emailEnvoye` = un service d'envoi est configuré. Sans service, en développement, le lien est écrit dans le
   * journal du serveur.
   */
  async demanderReinitialisation(email: string): Promise<{ emailEnvoye: boolean }> {
    const u = await this.prisma.utilisateur.findUnique({ where: { email: normaliserEmail(email) } });
    if (u) {
      const jeton = nouveauJeton();
      await this.prisma.reinitialisationMotDePasse.create({
        data: { utilisateurId: u.id, jetonEmpreinte: empreinte(jeton), expireLe: new Date(Date.now() + 30 * 60_000) },
      });
      const chemin = `/app/mot-de-passe-oublie?jeton=${jeton}`;
      if (this.email.actif) await this.email.envoyer({ a: u.email, ...modeles.reinitialisation(u.prenom, this.email.lien(chemin)) });
      else if (this.config.environnement === 'development') {
        this.journal.warn(`[DÉVELOPPEMENT] Lien de réinitialisation (aucun e-mail envoyé) : ${this.email.lien(chemin)}`);
      }
    }
    return { emailEnvoye: this.email.actif };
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
