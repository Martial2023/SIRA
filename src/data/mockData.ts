import {
  ActivityItem,
  AdminReviewItem,
  LearnCategory,
  OpportunityItem,
  SiraLanguageId,
} from '../types/care4all';

export const AFRICAN_GLYPH_SAMPLES = [
  {
    lang: 'Français (accents & ligatures)',
    sample: 'Santé communautaire, dépistage précoce, cœur & prévention à Cotonou — Œuvre d’intérêt général.',
  },
  {
    lang: 'Fɔngbè (Fon)',
    sample: 'É na nyɔ́ nú mɛ lɛ́ bǐ! Wɛ̌n ɖagbe dó lanmɛ́ na nɔ̀ ganjí jí: ɛ, ɔ, ɖ, ŋ, gb, kp, xw.',
  },
  {
    lang: 'Yorùbá',
    sample: 'Ìlera ara ni ọrọ̀: àyẹ̀wò ìlera, ẹ̀jẹ̀ fífúnni àti ìtọ́jú ní ìlú Porto-Novo — ẹ, ọ, ṣ, gb.',
  },
  {
    lang: 'Gungbè (Goun)',
    sample: 'Mì wá kú àbɔ̀ dó Care4All jí; nudọ̀n ɖagbe lɛ́ nɔ́ gɔ́ alɔ̀ nú jɔja lɛ́: ɛ, ɔ, ɖ.',
  },
  {
    lang: 'Ajagbè (Adja) & Baàtɔ̀num (Bariba)',
    sample: 'Kɔ̀kɔ̀, ŋùsɛ́n, tɔ̀ɔ̀bù — ɛ ɔ ɖ ŋ ɣ kp gb àáèéìíòóùú ɛ́ ɔ̀.',
  },
];

export const SIRA_LANGUAGES: {
  id: SiraLanguageId;
  label: string;
  nativeName: string;
  status: 'disponible_demo' | 'validation_requise';
  note: string;
}[] = [
  {
    id: 'fr',
    label: 'Français',
    nativeName: 'Français (Bénin)',
    status: 'disponible_demo',
    note: 'Langue de démonstration active dans le prototype.',
  },
  {
    id: 'fon',
    label: 'Fon',
    nativeName: 'Fɔngbè',
    status: 'validation_requise',
    note: 'Connecteur vocal & linguistique à valider par tests natifs avant activation.',
  },
  {
    id: 'yoruba',
    label: 'Yoruba',
    nativeName: 'Yorùbá',
    status: 'validation_requise',
    note: 'Connecteur vocal & linguistique à valider par tests natifs avant activation.',
  },
  {
    id: 'goun',
    label: 'Goun',
    nativeName: 'Gungbè',
    status: 'validation_requise',
    note: 'Connecteur vocal & linguistique à valider par tests natifs avant activation.',
  },
  {
    id: 'adja',
    label: 'Adja',
    nativeName: 'Ajagbè',
    status: 'validation_requise',
    note: 'Connecteur vocal & linguistique à valider par tests natifs avant activation.',
  },
  {
    id: 'bariba',
    label: 'Bariba',
    nativeName: 'Baàtɔ̀num',
    status: 'validation_requise',
    note: 'Connecteur vocal & linguistique à valider par tests natifs avant activation.',
  },
];

export const LEARN_CATEGORIES: LearnCategory[] = [
  {
    id: 'puberte',
    title: 'Puberté & croissance',
    subtitle: 'Comprendre son corps sans tabou ni culpabilité',
    accent: 'yellow',
    duration: '3 min • 3 diapositives',
    source: 'Source démo : Guide OMS Santé des Adolescents (à valider comité médical)',
    audioSummary: 'Synthèse audio simulée : changements physiques, hygiène menstruelle et repères fiables.',
    slides: [
      {
        title: 'Chaque corps évolue à son propre rythme',
        body: 'Entre 9 et 17 ans, les transformations physiques et émotionnelles varient d’une personne à l’autre. Aucune comparaison n’est une norme médicale.',
        keyTakeaway: 'Poser des questions à un personnel de santé qualifié évite les fausses croyances.',
        accent: 'yellow',
      },
      {
        title: 'Hygiène menstruelle digne et accessible',
        body: 'Changer de protection propre toutes les 4 à 6 heures et se laver à l’eau claire prévient les infections. Les règles ne sont ni une maladie ni une honte.',
        keyTakeaway: 'En cas de douleurs intenses ou de cycles très irréguliers, consulter un centre de santé.',
        accent: 'turquoise',
      },
      {
        title: 'Consentement et respect de l’intimité',
        body: 'Ton corps t’appartient. Personne n’a le droit de te toucher, te filmer ou t’imposer un secret inconfortable.',
        keyTakeaway: 'Des adultes de confiance et des lignes d’écoute existent dans la rubrique Aide & Protection.',
        accent: 'violet',
      },
    ],
  },
  {
    id: 'sante-sexuelle',
    title: 'Santé sexuelle & reproductive',
    subtitle: 'Informations claires, contraception et choix éclairés',
    accent: 'turquoise',
    duration: '4 min • 3 diapositives',
    source: 'Source démo : Protocoles santé reproductive (contenu prototype)',
    audioSummary: 'Synthèse audio simulée : consentement, méthodes de protection et orientation vers des sages-femmes.',
    slides: [
      {
        title: 'Le consentement est libre, éclairé et révocable',
        body: 'Un accord donné hier ou par peur, pression financière ou menace n’est jamais un consentement.',
        keyTakeaway: 'Le respect mutuel protège la santé physique et mentale.',
        accent: 'turquoise',
      },
      {
        title: 'Prévention et méthodes contraceptives',
        body: 'Seul le préservatif protège à la fois des grossesses non désirées et des IST. Les autres méthodes nécessitent un avis médical adapté.',
        keyTakeaway: 'Sira informe et oriente vers des structures sanitaires, sans jamais prescrire.',
        accent: 'violet',
      },
      {
        title: 'Où consulter en toute confidentialité ?',
        body: 'Les centres de santé amis des jeunes et les sages-femmes diplômées accueillent de manière confidentielle.',
        keyTakeaway: 'Consultez l’Annuaire Care4All pour repérer les centres proches (données démo).',
        accent: 'orange',
      },
    ],
  },
  {
    id: 'ist-vih',
    title: 'IST & dépistage VIH',
    subtitle: 'Dépistage gratuit, prévention et prise en charge précoce',
    accent: 'violet',
    duration: '4 min • 3 diapositives',
    source: 'Source démo : Fiche prévention IST/VIH (prototype éducatif)',
    audioSummary: 'Synthèse audio simulée : modes de transmission, gestes de dépistage rapide et confidentialité.',
    slides: [
      {
        title: 'Beaucoup d’IST n’ont aucun symptôme au début',
        body: 'On peut être porteur d’une infection sans douleur ni signe visible. Seul un test de dépistage fiable permet de savoir.',
        keyTakeaway: 'Un dépistage régulier protège sa propre santé et celle de son partenaire.',
        accent: 'violet',
      },
      {
        title: 'VIH : savoir tôt change la vie',
        body: 'Les traitements actuels (ARV) permettent de vivre en pleine santé et, lorsqu’une charge virale est indétectable, de ne plus transmettre le virus.',
        keyTakeaway: 'Le dépistage est confidentiel et gratuit lors des campagnes communautaires.',
        accent: 'turquoise',
      },
      {
        title: 'Réagir après une exposition à risque',
        body: 'En cas de rapport non protégé récent ou d’agression, se rendre en urgence (moins de 48h à 72h) dans un centre hospitalier pour évaluer un traitement préventif.',
        keyTakeaway: 'Agir vite auprès d’un médecin est essentiel.',
        accent: 'rose',
      },
    ],
  },
  {
    id: 'sante-mentale',
    title: 'Santé mentale & écoute',
    subtitle: 'Stress, anxiété, isolement : briser le silence',
    accent: 'orange',
    duration: '3 min • 2 diapositives',
    source: 'Source démo : Fiche bien-être psychologique communautaire',
    audioSummary: 'Synthèse audio simulée : reconnaître la détresse psychologique et demander du soutien.',
    slides: [
      {
        title: 'La fatigue morale mérite autant d’attention qu’une fièvre',
        body: 'Troubles du sommeil persistants, perte d’envie, angoisse ou idées noires sont des signaux à prendre au sérieux, jamais une faiblesse.',
        keyTakeaway: 'Parler tôt à un psychologue ou à un pair formé soulage durablement.',
        accent: 'orange',
      },
      {
        title: 'Respirer, s’entourer, consulter',
        body: 'Éviter l’automédication et les substances. En cas d’urgence psychologique, contacter un proche sûr ou un service d’écoute.',
        keyTakeaway: 'Sira peut orienter vers des structures d’écoute listées en annuaire.',
        accent: 'turquoise',
      },
    ],
  },
  {
    id: 'don-de-sang',
    title: 'Don de sang volontaire',
    subtitle: 'Un geste simple qui sauve des vies au Bénin',
    accent: 'rose',
    duration: '3 min • 2 diapositives',
    source: 'Source démo : Sensibilisation don de sang (prototype)',
    audioSummary: 'Synthèse audio simulée : conditions pour donner son sang et déroulement d’une collecte.',
    slides: [
      {
        title: 'Qui peut donner son sang ?',
        body: 'En règle générale : être âgé de 18 à 65 ans, peser au moins 50 kg, être en bonne santé le jour du don et passer l’entretien médical préalable sur place.',
        keyTakeaway: 'Un médecin ou infirmier habilité valide toujours l’aptitude avant le prélèvement.',
        accent: 'rose',
      },
      {
        title: 'Comment se préparer le jour J ?',
        body: 'Bien s’hydrater avant et après le don, ne pas venir à jeun et prévoir une pièce d’identité. Le matériel utilisé est stérile et à usage unique.',
        keyTakeaway: 'Retrouvez les prochaines collectes dans l’onglet Activités.',
        accent: 'yellow',
      },
    ],
  },
  {
    id: 'vbg-sextorsion',
    title: 'VBG, harcèlement & sextorsion',
    subtitle: 'Identifier, se protéger et demander de l’aide discrètement',
    accent: 'rose',
    duration: '4 min • 3 diapositives',
    source: 'Source démo : Prévention VBG & sécurité numérique (prototype)',
    audioSummary: 'Synthèse audio simulée : reconnaître le chantage intime en ligne et préserver sa sécurité.',
    slides: [
      {
        title: 'La sextorsion est une infraction, jamais de ta faute',
        body: 'Menacer de diffuser des images intimes pour obtenir de l’argent, des faveurs ou le silence constitue une violence punie par la loi.',
        keyTakeaway: 'Ne paye pas le maître-chanteur : conserve les captures d’écran et demande de l’aide.',
        accent: 'rose',
      },
      {
        title: 'Protéger ses traces sans s’exposer',
        body: 'Bloque les comptes harceleurs après avoir sauvegardé les preuves dans un dossier sécurisé. Utilise le bouton « Sortie rapide » si quelqu’un regarde ton écran.',
        keyTakeaway: 'Care4All n’envoie aucun signalement automatique sans ton action volontaire.',
        accent: 'violet',
      },
      {
        title: 'Contacts officiels & orientation humaine',
        body: 'Des centres intégrés de prise en charge, assistantes sociales et services officiels peuvent t’accompagner médicalement, psychologiquement et juridiquement.',
        keyTakeaway: 'Accède à l’espace discret « Aide & Protection » à tout moment.',
        accent: 'turquoise',
      },
    ],
  },
];

export const SIMULATED_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    type: 'collecte_sang',
    typeLabel: 'Collecte de sang',
    title: 'Collecte solidaire « Un don, trois vies » (Démo)',
    organizer: 'Association Espoir Santé Cotonou [Démo]',
    organizerVerifiedDemo: true,
    city: 'Cotonou',
    venue: 'Place de l’Étoile Rouge — Chapiteau Nord',
    dateISO: '2026-12-04',
    dateLabel: 'Ven. 4 déc. 2026',
    timeLabel: '08h30 – 15h30',
    spotsRemaining: 24,
    accent: 'rose',
    description:
      'Collecte de démonstration organisée avec une équipe médicale de transfusion. Collation et entretien pré-don inclus sur place.',
    requirements: '18–65 ans, ≥ 50 kg, ne pas venir à jeun, pièce d’identité.',
  },
  {
    id: 'act-2',
    type: 'depistage',
    typeLabel: 'Dépistage gratuit',
    title: 'Dépistage mobile IST / VIH & tension artérielle (Démo)',
    organizer: 'Clinique Communautaire Agla [Démo]',
    organizerVerifiedDemo: true,
    city: 'Abomey-Calavi',
    venue: 'Campus d’Abomey-Calavi — Esplanade Amphi',
    dateISO: '2026-12-07',
    dateLabel: 'Lun. 7 déc. 2026',
    timeLabel: '09h00 – 16h00',
    spotsRemaining: 42,
    accent: 'turquoise',
    description:
      'Dépistage rapide confidentiel avec rendu individuel et orientation médicale si nécessaire. Activité simulée pour validation UX.',
    requirements: 'Ouvert à tous, anonyme et gratuit sur place.',
  },
  {
    id: 'act-3',
    type: 'live',
    typeLabel: 'Live éducatif',
    title: 'Live : Sextorsion & sécurité numérique des jeunes (Démo)',
    organizer: 'Dr. Mireille Houngbédji & ONG Bouclier [Démo]',
    organizerVerifiedDemo: true,
    city: 'En ligne (Audio / Vidéo)',
    venue: 'Salle Live Care4All + relais communautaire',
    dateISO: '2026-12-10',
    dateLabel: 'Jeu. 10 déc. 2026',
    timeLabel: '19h00 – 20h15',
    spotsRemaining: 118,
    accent: 'violet',
    description:
      'Session questions-réponses modérée avec possibilité de poser des questions anonymes avant le direct.',
    requirements: 'Accès libre sans inscription obligatoire pour écouter.',
  },
  {
    id: 'act-4',
    type: 'sensibilisation',
    typeLabel: 'Sensibilisation',
    title: 'Atelier santé menstruelle & puberté au lycée (Démo)',
    organizer: 'Collectif Jeunes Filles Parakou [Démo]',
    organizerVerifiedDemo: true,
    city: 'Parakou',
    venue: 'Maison des Jeunes — Quartier Banikanni',
    dateISO: '2026-12-12',
    dateLabel: 'Sam. 12 déc. 2026',
    timeLabel: '10h00 – 13h00',
    spotsRemaining: 15,
    accent: 'yellow',
    description:
      'Atelier participatif animé par des sages-femmes et éducatrices paires, avec kits éducatifs.',
    requirements: 'Places limitées en salle — pré-inscription recommandée.',
  },
  {
    id: 'act-5',
    type: 'campagne',
    typeLabel: 'Campagne',
    title: 'Journée Santé Mentale & Écoute de Proximité (Démo)',
    organizer: 'Réseau Écoute Porto-Novo [Démo]',
    organizerVerifiedDemo: true,
    city: 'Porto-Novo',
    venue: 'Centre Culturel Ouémé',
    dateISO: '2026-12-15',
    dateLabel: 'Mar. 15 déc. 2026',
    timeLabel: '14h00 – 18h00',
    spotsRemaining: 30,
    accent: 'orange',
    description:
      'Entretiens individuels gratuits de première écoute et cercle de parole encadré par des psychologues.',
    requirements: 'Accueil bienveillant et strictement confidentiel.',
  },
];

export const SIMULATED_OPPORTUNITIES: OpportunityItem[] = [
  {
    id: 'opp-1',
    kind: 'Appel à projets',
    title: 'Prévention VBG & santé reproductive en zones périurbaines (Démo)',
    issuer: 'Fonds Communautaire Santé Afrique de l’Ouest [Démo]',
    zone: 'Atlantique, Zou & Borgou (Bénin)',
    deadline: '22 déc. 2026',
    objectives:
      'Financer des campagnes de proximité menées par des ONG locales avec accompagnement psychosocial vérifié.',
    eligibility: 'ONG légalement enregistrées depuis ≥ 2 ans avec statut vérifié sur Care4All Studio.',
    criteria: [
      { label: 'Conformité administrative', weight: 20 },
      { label: 'Méthodologie communautaire', weight: 30 },
      { label: 'Expérience terrain & ancrage local', weight: 25 },
      { label: 'Budget & impact mesurable', weight: 25 },
    ],
    documents: ['Récépissé d’enregistrement', 'Note méthodologique (5 pages)', 'Budget prévisionnel'],
  },
  {
    id: 'opp-2',
    kind: 'Appel d’offres sanitaire',
    title: 'Déploiement d’unités mobiles de dépistage rural (Démo)',
    issuer: 'Consortium Santé Bénin [Démo]',
    zone: 'Atacora & Donga',
    deadline: '10 janv. 2027',
    objectives:
      'Sélectionner des structures sanitaires agréées capables d’assurer 12 journées de dépistage et suivi médical.',
    eligibility: 'Structures sanitaires autorisées disposant d’une équipe mobile qualifiée.',
    criteria: [
      { label: 'Conformité réglementaire & agrément', weight: 25 },
      { label: 'Capacité technique & logistique', weight: 30 },
      { label: 'Compétences de l’équipe médicale', weight: 25 },
      { label: 'Coût de la prestation', weight: 20 },
    ],
    documents: ['Autorisation d’exercice sanitaire', 'CV équipe médicale', 'Offre technique & financière'],
  },
];

export const SIMULATED_ADMIN_REVIEWS: AdminReviewItem[] = [
  {
    id: 'rev-101',
    applicantType: 'Expert',
    name: 'Dr. Kossi Adjovi [Fictif]',
    specialtyOrScope: 'Médecine générale & santé des adolescents',
    city: 'Cotonou',
    submittedAt: '26 nov. 2026 • 10:15',
    status: 'verification',
    documents: ['diplome_medecine_demo.pdf', 'attestation_ordre_demo.pdf', 'cni_masquee_demo.pdf'],
    notes: 'Pièces lisibles. Vérification manuelle du numéro d’inscription requise avant approbation.',
  },
  {
    id: 'rev-102',
    applicantType: 'ONG',
    name: 'ONG Voix Sûres Bénin [Fictif]',
    specialtyOrScope: 'Prévention VBG & accompagnement juridique',
    city: 'Parakou',
    submittedAt: '25 nov. 2026 • 16:40',
    status: 'complement_demande',
    documents: ['recepisse_prefecture_demo.pdf', 'statuts_ong_demo.pdf'],
    notes: 'Complément demandé : procès-verbal de la dernière assemblée générale daté de moins de 12 mois.',
  },
  {
    id: 'rev-103',
    applicantType: 'Structure sanitaire',
    name: 'Centre Médico-Social Fidjrossè [Fictif]',
    specialtyOrScope: 'Dépistage IST/VIH & soins infirmiers',
    city: 'Cotonou',
    submittedAt: '24 nov. 2026 • 09:05',
    status: 'soumis',
    documents: ['autorisation_ministere_demo.pdf', 'liste_equipe_demo.pdf'],
    notes: 'Nouveau dossier en attente de première lecture par un modérateur habilité.',
  },
];

export const VITRINE_FAQ = [
  {
    q: 'Faut-il créer un compte pour utiliser Care4All ?',
    a: 'Non. Les fiches éducatives Apprendre, la recherche de campagnes et les premières interactions avec Sira sont accessibles librement sans inscription, pour lever toute barrière à l’information.',
  },
  {
    q: 'Sira remplace-t-elle un médecin ou une sage-femme ?',
    a: 'Jamais. Sira explique, oriente vers des contenus fiables et des structures vérifiées, et aide à s’inscrire à des activités communautaires après votre confirmation explicite. Elle ne pose aucun diagnostic et ne prescrit aucun traitement.',
  },
  {
    q: 'Comment sont protégées les questions sensibles (VBG, santé sexuelle) ?',
    a: 'Le bouton « Sortie rapide » masque immédiatement l’écran. L’historique Sira est optionnel, aucun signalement automatique n’est déclenché sans votre accord, et la plateforme en production repose sur des contrôles stricts côté serveur conformes au cadre béninois des données personnelles.',
  },
  {
    q: 'Comment une ONG, un expert ou une structure sanitaire rejoint-il Studio ?',
    a: 'Via le parcours Care4All Studio : inscription en plusieurs étapes, dépôt de justificatifs et examen humain obligatoire par l’équipe d’administration privée. Aucun compte professionnel n’est validé automatiquement.',
  },
];

