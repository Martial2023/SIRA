import { ContenuDetaille, Source } from '../api/contenus';

/**
 * CONTENUS DE DÉMONSTRATION — mode aperçu développeur uniquement (jamais dans la version publiée).
 * Textes pédagogiques prudents servant au travail visuel. Ils n'ont PAS été relus par un professionnel de santé :
 * aucun champ `relecture`, sources marquées « à confirmer », et l'interface affiche un avertissement explicite.
 */

const aConfirmer = (sujet: string): Source[] => [{ titre: `Référence sur ${sujet} à confirmer lors de la relecture médicale`, editeur: 'Démonstration' }];
const jour = (decalage: number) => {
  const d = new Date();
  d.setDate(d.getDate() - decalage);
  return d.toISOString();
};

export const DEMO_BIBLIOTHEQUE: ContenuDetaille[] = [
  {
    id: 'demo-puberte', slug: 'puberte-ce-qui-change', titre: 'Puberté : ce qui change, et pourquoi c’est normal', resume: 'Les transformations du corps expliquées simplement, sans gêne ni comparaison.',
    type: 'capsule', theme: 'Puberté', themeId: 'puberte', duree: 3, misAJourLe: jour(5), publieLe: jour(30), source: 'Démonstration', sources: aConfirmer('la puberté'), motsCles: ['règles', 'croissance', 'adolescence', 'hygiène'],
    diapositives: [
      { titre: 'Chaque corps évolue à son rythme', texte: 'Entre 9 et 17 ans environ, les transformations physiques et émotionnelles varient d’une personne à l’autre. Se comparer n’apprend rien sur sa santé.', aRetenir: 'Poser ses questions à un personnel de santé évite les fausses croyances.' },
      { titre: 'Des règles vécues dignement', texte: 'Changer de protection propre régulièrement et se laver à l’eau claire aide à prévenir les infections. Les règles ne sont ni une maladie ni une honte.', aRetenir: 'Des douleurs très fortes ou des cycles très irréguliers méritent une consultation.' },
      { titre: 'Ton corps t’appartient', texte: 'Personne n’a le droit de te toucher, de te filmer ou de t’imposer un secret qui te met mal à l’aise.', aRetenir: 'L’espace Aide & Protection reste accessible à tout moment, sans compte.' },
    ],
  },
  {
    id: 'demo-ssr', slug: 'consentement-et-contraception', titre: 'Consentement et contraception : faire des choix éclairés', resume: 'Comprendre le consentement et les moyens de se protéger.',
    type: 'capsule', theme: 'Santé sexuelle', themeId: 'sante-sexuelle', duree: 4, misAJourLe: jour(12), publieLe: jour(40), source: 'Démonstration', sources: aConfirmer('la santé sexuelle et reproductive'), motsCles: ['consentement', 'contraception', 'préservatif', 'grossesse'],
    diapositives: [
      { titre: 'Le consentement est libre et révocable', texte: 'Un accord obtenu par la peur, la pression ou une menace n’est jamais un consentement. On peut changer d’avis à tout moment.', aRetenir: 'Le respect mutuel protège la santé physique et mentale.' },
      { titre: 'Se protéger', texte: 'Le préservatif protège à la fois des grossesses non désirées et des infections sexuellement transmissibles. Les autres méthodes contraceptives se choisissent avec un professionnel de santé.', aRetenir: 'Une sage-femme ou un centre de santé peut vous conseiller en toute confidentialité.' },
    ],
  },
  {
    id: 'demo-ist', slug: 'ist-se-proteger-se-faire-depister', titre: 'IST : se protéger et se faire dépister', resume: 'Comprendre les risques et trouver un dépistage confidentiel.',
    type: 'capsule', theme: 'IST & VIH', themeId: 'ist-vih', duree: 4, misAJourLe: jour(9), publieLe: jour(50), source: 'Démonstration', sources: aConfirmer('les IST et le VIH'), motsCles: ['vih', 'sida', 'dépistage', 'test', 'préservatif'],
    diapositives: [
      { titre: 'Beaucoup d’IST passent inaperçues', texte: 'On peut porter une infection sans douleur ni signe visible. Seul un test permet de savoir.', aRetenir: 'Se faire dépister protège sa santé et celle de son ou sa partenaire.' },
      { titre: 'VIH : savoir tôt change tout', texte: 'Les traitements actuels permettent de vivre en bonne santé avec le VIH. Plus le dépistage est précoce, plus la prise en charge est efficace.', aRetenir: 'Le dépistage est confidentiel.' },
      { titre: 'Après une prise de risque', texte: 'Après un rapport non protégé ou une agression, il faut se rendre rapidement dans un centre de santé : un traitement préventif peut être proposé dans les premières heures.', aRetenir: 'Agir vite auprès d’un professionnel de santé est essentiel.' },
    ],
  },
  {
    id: 'demo-palu', slug: 'paludisme-bons-reflexes', titre: 'Paludisme : les bons réflexes en saison des pluies', resume: 'Moustiquaire, signes d’alerte et quand consulter.',
    type: 'capsule', theme: 'Paludisme', themeId: 'paludisme', duree: 3, misAJourLe: jour(2), publieLe: jour(20), source: 'Démonstration', sources: aConfirmer('le paludisme'), motsCles: ['moustique', 'moustiquaire', 'fièvre', 'saison des pluies', 'enfant'],
    diapositives: [
      { titre: 'Dormir sous moustiquaire', texte: 'Les moustiques qui transmettent le paludisme piquent surtout la nuit. Une moustiquaire imprégnée, bien bordée, protège chaque membre de la famille.', aRetenir: 'Les enfants et les femmes enceintes doivent être protégés en priorité.' },
      { titre: 'Limiter les eaux stagnantes', texte: 'Vider les récipients, couvrir les réserves d’eau et entretenir les abords de la maison réduit les lieux où les moustiques se développent.' },
      { titre: 'La fièvre, un signal d’alerte', texte: 'En cas de fièvre, surtout chez un enfant, consultez rapidement un centre de santé pour un test. Évitez l’automédication.', aRetenir: 'Un test rapide permet de savoir s’il s’agit du paludisme.' },
    ],
  },
  {
    id: 'demo-mentale', slug: 'stress-anxiete-en-parler', titre: 'Stress et anxiété : en parler, c’est déjà agir', resume: 'Repérer les signes et savoir vers qui se tourner.',
    type: 'article', theme: 'Santé mentale', themeId: 'sante-mentale', duree: 5, misAJourLe: jour(1), publieLe: jour(15), source: 'Démonstration', sources: aConfirmer('la santé mentale'), motsCles: ['stress', 'anxiété', 'sommeil', 'déprime', 'écoute'],
    sections: [
      { titre: 'Des signaux à prendre au sérieux', paragraphes: ['Un sommeil perturbé pendant plusieurs semaines, une perte d’envie, une angoisse qui ne passe pas : ce ne sont pas des faiblesses, mais des signaux que le corps et l’esprit envoient.', 'Ces difficultés touchent beaucoup de personnes, à tout âge. Elles méritent autant d’attention qu’une douleur physique.'] },
      { titre: 'Ce qui peut aider', paragraphes: ['Parler à une personne de confiance, garder un rythme de sommeil régulier et éviter l’alcool ou d’autres substances aide souvent à traverser une période difficile.', 'Un psychologue ou un professionnel de santé peut accompagner durablement, en toute confidentialité.'] },
      { titre: 'En cas d’urgence', paragraphes: ['Si vous avez des idées noires ou pensez à vous faire du mal, ne restez pas seul : contactez immédiatement un proche de confiance ou rendez-vous au centre de santé le plus proche.'] },
    ],
  },
  {
    id: 'demo-sang', slug: 'don-de-sang-qui-peut-donner', titre: 'Don de sang : qui peut donner, et comment se préparer ?', resume: 'Les conditions générales et le déroulement d’un don.',
    type: 'capsule', theme: 'Don de sang', themeId: 'don-de-sang', duree: 3, misAJourLe: jour(7), publieLe: jour(60), source: 'Démonstration', sources: aConfirmer('le don de sang'), motsCles: ['donneur', 'collecte', 'transfusion', 'sang'],
    diapositives: [
      { titre: 'Qui peut donner ?', texte: 'En règle générale, il faut être majeur, en bonne santé le jour du don et passer un entretien médical sur place. Les critères exacts sont précisés par la structure de collecte.', aRetenir: 'Un professionnel de santé valide toujours l’aptitude avant le don.' },
      { titre: 'Le jour J', texte: 'Bien boire avant et après, ne pas venir à jeun et prévoir une pièce d’identité. Le matériel est stérile et à usage unique.', aRetenir: 'Les collectes publiées apparaissent dans Campagnes & Soins.' },
    ],
  },
  {
    id: 'demo-prevention', slug: 'hygiene-des-mains', titre: 'Le lavage des mains, un geste qui protège toute la famille', resume: 'Quand et comment se laver les mains pour limiter les infections.',
    type: 'article', theme: 'Prévention', themeId: 'prevention', duree: 3, misAJourLe: jour(3), publieLe: jour(25), source: 'Démonstration', sources: aConfirmer('l’hygiène des mains'), motsCles: ['hygiène', 'mains', 'savon', 'diarrhée', 'infection'],
    sections: [
      { titre: 'Les moments clés', paragraphes: ['Avant de préparer ou de manger un repas, après être allé aux toilettes, après avoir changé un enfant ou s’être mouché : ce sont les moments où se laver les mains compte le plus.'] },
      { titre: 'Le bon geste', paragraphes: ['Eau et savon, en frottant les paumes, le dos des mains, entre les doigts et sous les ongles pendant une vingtaine de secondes, puis rincer et sécher avec un linge propre.'] },
    ],
  },
  {
    id: 'demo-vbg', slug: 'sextorsion-reagir', titre: 'Sextorsion : ce n’est jamais de ta faute', resume: 'Reconnaître le chantage intime et savoir comment réagir.',
    type: 'capsule', theme: 'VBG & sextorsion', themeId: 'vbg', duree: 4, misAJourLe: jour(4), publieLe: jour(35), source: 'Démonstration', sources: aConfirmer('les violences et la sextorsion'), motsCles: ['chantage', 'harcèlement', 'images intimes', 'violence', 'réseaux sociaux'],
    diapositives: [
      { titre: 'Une violence, jamais une faute', texte: 'Menacer de diffuser des images intimes pour obtenir de l’argent, des faveurs ou le silence est une violence punie par la loi.', aRetenir: 'Ne payez pas : conservez les preuves et demandez de l’aide.' },
      { titre: 'Se protéger sans s’exposer', texte: 'Faites des captures d’écran, puis bloquez le compte. Le bouton « Sortie rapide » ferme Care4All immédiatement si quelqu’un regarde votre écran.', aRetenir: 'Care4All n’envoie aucun signalement à votre place.' },
    ],
  },
  {
    id: 'demo-palu-article', slug: 'paludisme-enfants-femmes-enceintes', titre: 'Paludisme : protéger les enfants et les femmes enceintes', resume: 'Pourquoi ils sont plus vulnérables et comment les protéger.',
    type: 'article', theme: 'Paludisme', themeId: 'paludisme', duree: 4, misAJourLe: jour(6), publieLe: jour(18), source: 'Démonstration', sources: aConfirmer('la prévention du paludisme'), motsCles: ['grossesse', 'enfant', 'moustiquaire', 'consultation prénatale'],
    sections: [
      { titre: 'Des personnes plus vulnérables', paragraphes: ['Chez les jeunes enfants et les femmes enceintes, le paludisme peut devenir grave plus rapidement. Les protéger est une priorité.'] },
      { titre: 'Les gestes qui comptent', paragraphes: ['Dormir chaque nuit sous une moustiquaire imprégnée, consulter dès l’apparition d’une fièvre et suivre les consultations prénatales recommandées.'] },
    ],
  },
];
