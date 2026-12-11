import { Inject, Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { Configuration, CONFIGURATION } from '../config/configuration';

export interface MessageEmail {
  a: string;
  sujet: string;
  texte: string;
}

/**
 * Envoi des e-mails transactionnels (confirmation d'adresse, réinitialisation, candidature reçue).
 * - Sans configuration SMTP : `actif = false`, rien n'est envoyé, et l'API le dit à l'utilisateur.
 * - `SMTP_URL=journal` (développement/tests) : les messages sont gardés en mémoire (`envoyes`) et résumés
 *   dans le journal, sans le lien (jeton) en dehors du développement.
 * Les erreurs d'envoi sont consignées sans le contenu du message ; l'appelant sait que l'envoi a échoué.
 */
@Injectable()
export class EmailService {
  private readonly journal = new Logger('Email');
  private readonly transport?: Transporter;
  /** Messages « envoyés » en mode journal (tests de bout en bout). */
  readonly envoyes: MessageEmail[] = [];

  constructor(@Inject(CONFIGURATION) private readonly config: Configuration) {
    const e = config.email;
    if (e && e.smtpUrl !== 'journal') this.transport = createTransport(e.smtpUrl);
  }

  get actif(): boolean {
    return Boolean(this.config.email);
  }

  /** Lien absolu vers l'application (jamais construit à partir de la requête : pas d'injection d'hôte). */
  lien(chemin: string): string {
    return new URL(chemin, this.config.urlApplication).toString();
  }

  /** Renvoie `true` seulement si le message a réellement été remis au serveur SMTP (ou consigné en mode journal). */
  async envoyer(m: MessageEmail): Promise<boolean> {
    const e = this.config.email;
    if (!e) return false;
    if (e.smtpUrl === 'journal') {
      this.envoyes.push(m);
      if (this.envoyes.length > 200) this.envoyes.shift();
      this.journal.log(`[JOURNAL] E-mail « ${m.sujet} » pour ${m.a}${this.config.environnement === 'development' ? `\n${m.texte}` : ''}`);
      return true;
    }
    try {
      await this.transport!.sendMail({ from: e.expediteur, to: m.a, subject: m.sujet, text: m.texte });
      return true;
    } catch (err) {
      this.journal.error(`Échec d'envoi de l'e-mail « ${m.sujet} » : ${(err as Error).message}`);
      return false;
    }
  }
}

/* ------------------------------------------------------------------ Modèles de messages (texte simple) */

const signature = '\n\n— L’équipe Care4All\nCet e-mail est automatique : merci de ne pas y répondre.';

export const modeles = {
  verification: (prenom: string, lien: string): Omit<MessageEmail, 'a'> => ({
    sujet: 'Confirmez votre adresse e-mail — Care4All',
    texte: `Bonjour ${prenom},\n\nPour activer votre compte Care4All, confirmez votre adresse e-mail en ouvrant ce lien (valable 48 heures) :\n${lien}\n\nSi vous n’avez pas créé de compte, ignorez ce message.${signature}`,
  }),
  reinitialisation: (prenom: string, lien: string): Omit<MessageEmail, 'a'> => ({
    sujet: 'Réinitialisation de votre mot de passe — Care4All',
    texte: `Bonjour ${prenom},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 30 minutes, utilisable une seule fois) :\n${lien}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe ne change pas.${signature}`,
  }),
  candidatureRecue: (prenom: string, organisation: string): Omit<MessageEmail, 'a'> => ({
    sujet: 'Candidature Care4All Studio reçue',
    texte: `Bonjour ${prenom},\n\nNous avons bien reçu la candidature de « ${organisation} » à Care4All Studio. Notre équipe va vérifier votre dossier ; vous pourrez suivre son avancement en vous connectant à Studio.\n\nL’accès au tableau de bord n’est ouvert qu’après approbation.${signature}`,
  }),
};
