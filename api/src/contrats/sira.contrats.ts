/**
 * Contrats Care4All ⇄ Sira (vus par l'application). Copie identique côté frontend : `src/api/contrats-sira.ts`.
 *
 * L'application ne parle jamais directement à l'API Sira : NestJS relaie (clé de service côté serveur),
 * traduit les champs et vérifie que chaque tâche appartient bien à la personne connectée.
 */

export type LangueSira = 'fr' | 'en' | 'fon' | 'ewe';

export const LIBELLES_LANGUES_SIRA: Record<LangueSira, string> = { fr: 'Français', en: 'English', fon: 'Fɔngbè', ewe: 'Eʋegbe' };
/** Langues acceptées à l'écrit ; fon et éwé passent par la note vocale. */
export const LANGUES_TEXTE_SIRA: readonly LangueSira[] = ['fr', 'en'];
export const LANGUES_VOIX_SIRA: readonly LangueSira[] = ['fr', 'en', 'fon', 'ewe'];

/** `reveil` : les modèles sortent de veille (1 à 3 min), ce n'est pas une panne. */
export type EtatSira = 'pret' | 'reveil' | 'panne' | 'non_configuree';

export interface EtatSiraVue {
  etat: EtatSira;
}

export interface OrientationSira {
  type: 'professionnel' | 'structure' | 'campagne';
  id: string;
  nom: string;
  description?: string;
  specialite?: string;
  typeStructure?: string;
  ville?: string;
  pays?: string;
  quartier?: string;
  adresse?: string;
  lieu?: string;
  telephone?: string;
  contact?: string;
  horaires?: string;
  langues: string[];
  teleconsultation?: boolean;
  lien?: string;
  debut?: string;
  fin?: string;
  /** Fiche fictive de l'annuaire de démonstration de Sira : toujours affichée comme telle. */
  demo: boolean;
}

export interface SourceSira {
  id: string;
  titre: string;
  section: string;
  references: string[];
}

export type IntentionSira = 'greeting' | 'health_info' | 'symptoms' | 'orientation' | 'campaign' | 'emergency' | 'out_of_scope';

export interface ReponseSira {
  reponse: string;
  langue: LangueSira;
  intention: IntentionSira;
  urgence: boolean;
  orientations: OrientationSira[];
  sources: SourceSira[];
  avertissement: string;
  alertes: string[];
  /** Réponse vocale (note vocale envoyée, ou réponse demandée en audio) */
  audio?: { type: string; base64: string };
  /** Transcription de la note vocale envoyée, et sa traduction française (fon, éwé) */
  transcription?: string;
  transcriptionFr?: string;
  dureeMs: number;
}

/** `POST /sira/messages` et `POST /sira/voix` : la réponse arrive ensuite par `GET /sira/taches/:id`. */
export interface TacheSira {
  tache: string;
  /** Intervalle conseillé entre deux interrogations */
  intervalleSecondes: number;
}

export type SuiviTacheSira =
  | { statut: 'en_cours' }
  | { statut: 'terminee'; reponse: ReponseSira }
  | { statut: 'erreur'; message: string };

export interface MessageHistoriqueSira {
  role: 'utilisateur' | 'sira';
  texte: string;
  le: string;
}
