# Référentiel — organisations de santé du Bénin et du Togo (fiches de référence publique)

> **Mise à jour du 12/12/2026 : référentiel APPLIQUÉ sur la base de développement** (voir la section 10). Les sections 5, 6 et 9 décrivent l'état d'avant validation.

> **Statut : PRÉPARÉ — EN ATTENTE DE VALIDATION. Aucune écriture dans Neon n'a été effectuée.**
> Vérification des sources : **11/12/2026**. Données : `api/prisma/referentiel/organisations-benin-togo.json`.

Ces organisations sont **référencées à partir de leurs sources publiques officielles**. Elles ne sont **pas partenaires de Care4All**, n'ont **pas de compte Studio**, n'ont **pas de titulaire**, ne sont **pas « vérifiées » par la modération Studio** et **ne peuvent pas publier de campagnes**. La vérification d'une source publique est un processus distinct de l'approbation Studio.

## 1. Règles appliquées

- Seules les informations lues sur le **site officiel** de l'organisation sont reprises. Une donnée non vérifiable reste **vide**.
- Non repris, volontairement :
  - noms de dirigeants et de salariés ;
  - coordonnées personnelles ou d'urgence nominatives ;
  - horaires et tarifs ;
  - coordonnées GPS ;
  - campagnes, partenariats et disponibilités de soins ;
  - avis d'usagers ;
  - logos, car les conditions de réutilisation ne sont pas vérifiées.
- **Domaines de santé** : ils sont rattachés au vocabulaire contrôlé `DOMAINES_ANNUAIRE` du contrat public, ce qui permet de filtrer de façon fiable. Les **services** reprennent la formulation du site.
- **Slug stable**, sans suffixe aléatoire (`abpf-benin`, `atbef-togo`…), utilisé par l'import idempotent.

## 2. Fiches proposées

Légende : ✅ vérifié sur la source · ◻️ laissé vide (à confirmer).

### 2.1 ABMS — Association Béninoise pour le Marketing Social et la Communication pour la Santé — Bénin

| Champ | Valeur | |
|---|---|---|
| Siège | Cotonou — Sikècodji, lot 919, rue du restaurant « Saveurs du Bénin », 08 BP 0876 | ✅ page Contacts |
| Création | 1994, membre du réseau PSI | ✅ |
| Mission | Rendre disponibles des produits et services de santé de qualité à coût abordable | ✅ |
| Domaines | Santé sexuelle et reproductive · Planification familiale · VIH/sida et IST · Hygiène et assainissement · Santé des jeunes et adolescents | ✅ |
| Services | Ligne verte 7344 · Cliniques ProFam · Cliniques mobiles · Centres Jeunes Amour&Vie (15–24 ans) · Unité de vidéo mobile | ✅ |
| Contacts | info@abmsbj.org · +229 01 96 95 13 83 · https://abmsbj.org/ | ✅ |
| Zones d'intervention | — | ◻️ non détaillées |

- **Sources** : https://abmsbj.org/ · /qui-sommes-nous/ · /domaines-dinterventions/ · /contacts/
- **À confirmer** :
  - les zones d'intervention ;
  - les adresses des cliniques ;
  - lequel des trois numéros publiés est le standard (la page Contacts n'en affiche qu'un) ;
  - les conditions d'usage du logo.
- **Éligible à l'import** : ✅ oui.

### 2.2 ABPF — Association Béninoise pour la Promotion de la Famille — Bénin

| Champ | Valeur | |
|---|---|---|
| Siège | — | ◻️ ville et adresse du siège non indiquées en clair |
| Création | 1970, reconnue en 1972, d'utilité publique en 2008, membre de l'IPPF | ✅ |
| Zones | Tous les départements du Bénin (coordinations régionales) | ✅ |
| Domaines | SSR · Planification familiale · VIH/sida et IST · Santé maternelle et infantile · Jeunes | ✅ |
| Services | Contraception/PF · Dépistage et traitement VIH/IST · Dépistage du cancer du col (Pap, HPV) · Examen des seins · Obstétrique-gynécologie · Prénatal/postnatal · Échographie · Fertilité · Laboratoire | ✅ |
| Contacts | abpf@abpf.org · +229 01 91 53 24 24 · https://abpf.org/ | ✅ |

- **Sources** : https://abpf.org/ · /a-propos/ · /nous-contacter/ · /clinic/
- **Points d'attention** :
  - Un texte d'appel aux dons de la page d'accueil évoque une autre région du monde : il n'est pas repris.
  - Les avis d'usagers ne sont pas repris.
  - Le service « soins liés à l'avortement et aux crises de grossesse » figure sur le site. **Il n'est pas repris en attendant votre décision et une relecture santé de sa formulation.**
- **Éligible à l'import** : ✅ oui. La ville est vide, donc la carte affiche seulement « Bénin ».

### 2.3 ONG RACINES — Recherches, Actions Communautaires, Initiatives pour un Nouvel Espoir — Bénin

| Champ | Valeur | |
|---|---|---|
| Siège | Cotonou — Lot 1680 Fidjrossè-Centre, 08 BP 85 | ✅ |
| Création | 30/10/1999 ; accord-cadre avec le Gouvernement (2008, renouvelé 2019 et 2023) | ✅ |
| Zones | Littoral, Atlantique, Collines, Zou, Mono, Couffo, Ouémé, Borgou (25 communes) | ✅ |
| Domaines | VIH/sida et IST · Paludisme · Soutien psychosocial · Protection de l'enfance · Droits des femmes et genre · Éducation | ✅ |
| Services | Dépistage VIH · Prise en charge médicale et psychosociale des PVVIH · Santé en milieu scolaire · Prévention du paludisme | ✅ |
| Contacts | +229 01 21 30 21 14 (fixe du siège) · https://ong-racines.org/ | ✅ |
| E-mail | — | ◻️ le site ne propose qu'un formulaire |

- **Sources** : https://ong-racines.org/ · /qui-sommes-nous/ · /contact/
- **Non repris** : les numéros d'urgence nominatifs du site de Savalou.
- **Éligible à l'import** : ✅ oui.

### 2.4 ATBEF — Association Togolaise pour le Bien-Être Familial — Togo

| Champ | Valeur | |
|---|---|---|
| Siège | Lomé — 623, rue de la Binah, quartier Tokoin-Gbonvié, B.P. 4056 | ✅ |
| Affiliation | Membre de l'IPPF | ✅ |
| Domaines | Planification familiale · SSR · Santé maternelle et infantile · VIH/sida et IST | ✅ |
| Services (prestations) | Planification familiale · Santé maternelle et infantile · Gynécologie · IST/VIH/sida · Médecine générale · Analyses médicales | ✅ |
| Contacts | atbef@siegeatbeftogo.org · +228 22 23 30 00 / +228 22 21 41 93 · https://www.atbeftogo.org/ | ✅ |
| Mission, création, zones | — | ◻️ |

- **Sources** : https://www.atbeftogo.org/ (page d'accueil).
- **À confirmer** : la mission, la date de création et les zones. Les pages internes ont refusé l'accès automatisé (HTTP 406) ; elles sont à lire manuellement.
- **Éligible à l'import** : ✅ oui. La mission reste vide.

### 2.5 Espoir Vie-Togo (EVT) — Togo

| Champ | Valeur | |
|---|---|---|
| Siège | Lomé — siège national / Centre Lucia, quartier Djidjolé Aflao Gakli, rue 132, 7 BP 14543 Lomé 7 | ✅ |
| Création | 11/08/1995 | ✅ |
| Zones | Lomé Commune · Région Maritime (antenne d'Aného) · Région Centrale (antenne de Sokodé) | ✅ |
| Mission | Accès universel à la prévention, aux soins, traitements et appuis aux PVVIH, OEV et populations clés | ✅ |
| Domaines | VIH/sida et IST · Soutien psychosocial · Protection de l'enfance | ✅ |
| Services | Numéro vert 80 00 00 11 · Dépistage et conseils · Prévention · Prise en charge médicale, psychologique, sociale et nutritionnelle · OEV · Populations clés | ✅ |
| Contacts | espoirvietogo@gmail.com · +228 90 06 15 08 / +228 22 51 46 56 · https://www.evt.tg/ | ✅ |

- **Sources** : https://www.evt.tg/ · /notre-ong/qui-sommes-nous-… · /notre-ong/vision-mission-… · /nos-contacts/
- **À confirmer** :
  - L'adresse e-mail publiée est une adresse Gmail ; elle reste à confirmer comme adresse institutionnelle.
  - Les e-mails personnels des antennes ne sont pas repris.
- **Éligible à l'import** : ✅ oui.

### 2.6 AST Togo — Action Santé pour Tous — Togo

| Champ | Valeur | |
|---|---|---|
| Siège | Baguida — voie Baguida-Dévégo, à 100 m du CEG Baguida, 07 BP 13533 | ✅ |
| Création | 2002 ; statut d'ONG n° 557/MCDAT/2010 ; centre annexe « Centre Convivial de Jeunes » à Djagblé | ✅ |
| Domaines | VIH/sida et IST · SSR · Jeunes · Droits des femmes et genre · Éducation | ✅ |
| Services | Consultation médicale · Soins infirmiers · Dépistage VIH · Visites à domicile · Centre de jeunes (causeries, PF) · Alphabétisation des femmes · Parrainage | ✅ |
| Contacts | asttogo@ong-ast.com · +228 22 27 20 23 · https://ong-ast.com/ | ✅ |
| Mission formulée, zones | — | ◻️ |

- **Sources** : https://ong-ast.com/ · /a-propos/ · /contact/
- **Fraîcheur des informations** : le pied de page du site est daté de 2020 et le site indique « 18 ans d'expérience ». **Il faut confirmer que les informations sont à jour.**
- **Éligible à l'import** : ⚠️ oui, sous réserve de cette confirmation.

### 2.7 ASI-TOGO — Togo

| Champ | Valeur | |
|---|---|---|
| Siège / contact | Lomé — quartier Bè-Klikamé, B.P. 8298 | ✅ |
| Création | 30/12/2004 à Lomé ; récépissé 2006 ; ONG de développement en 2007 | ✅ |
| Structure de santé | CMS Sainte Marie Madeleine, Attikoumé (Lomé) : consultations, maternité, laboratoire, prise en charge VIH | ✅ |
| Domaines | Protection de l'enfance · Droits des femmes et genre · VIH/sida et IST · Paludisme · Santé maternelle et infantile · Éducation | ✅ |
| Contacts | contact@ongasitogo.org · +228 90 28 20 54 · https://ongasitogo.org/ | ✅ |
| Nom développé du sigle, zones | — | ◻️ |

- **Sources** : https://ongasitogo.org/ (page unique).
- **Non repris** : les noms du personnel publiés sur le site.
- **Éligible à l'import** : ✅ oui.

## 3. Synthèse

| Organisation | Pays | Ville | Contacts vérifiés | Champs manquants | Import |
|---|---|---|---|---|---|
| ABMS | Bénin | Cotonou | e-mail, tél., site | zones | ✅ |
| ABPF | Bénin | — | e-mail, tél., site | ville et adresse du siège | ✅ |
| ONG RACINES | Bénin | Cotonou | tél., site | e-mail | ✅ |
| ATBEF | Togo | Lomé | e-mail, tél., site | mission, création, zones | ✅ |
| Espoir Vie-Togo | Togo | Lomé | e-mail*, tél., site | — (*Gmail à confirmer) | ✅ |
| AST Togo | Togo | Baguida | e-mail, tél., site | mission, zones, fraîcheur | ⚠️ |
| ASI-TOGO | Togo | Lomé | e-mail, tél., site | sigle développé, zones | ✅ |

## 4. Doublons

- **Contrôle hors ligne** sur le jeu de comptes de test (`prisma/seed.ts`) : **aucun doublon**. Aucune correspondance de slug, de sigle, de nom ou de domaine de site avec les cinq organisations fictives de test.
- **Contrôle sur Neon** (`npm run referentiel:simuler`, lecture seule) : **pas encore exécuté**. Neon était injoignable le 11/12/2026 (délai de connexion dépassé, puis P1001). Il faut le relancer quand la connexion est stable.
- Règle de détection appliquée par le script :
  - même slug ;
  - même domaine de site web (page publiée ou brouillon) ;
  - même sigle (hors mots génériques comme « ONG ») ;
  - même nom sans accents.

  Tout doublon probable est **ignoré** et signalé, jamais fusionné automatiquement.

## 5. Résultat attendu de l'import (après validation)

- **7 créations.** Si la simulation trouve un doublon, celui-ci est ignoré.
- **Ce que l'import ne fait jamais** : aucune suppression, aucun compte utilisateur, aucune adhésion, aucune campagne, aucun statut « approuvé ».
- **Chaque fiche créée contient :**

  | Champ | Valeur |
  |---|---|
  | `origineProfil` | `reference_publique` |
  | `statutVerification` | `brouillon` |
  | `statutRevendication` | `non_revendique` |
  | `statutEditorial` | `publie` (votre validation du présent référentiel tient lieu de relecture éditoriale) |
  | `sourceUrl` | URL de la source officielle |
  | `sourceVerifieeLe` | 11/12/2026 |
  | `sourcesConsultees` | liste des pages consultées |
  | `PageOrganisation` | contenu au format Studio, avec `contenuPublie` et `publieLe` |

- **Rejouable** : une fiche de référence déjà présente est seulement mise à jour (contenu, source, date).

## 6. Modèle de données — proposition (NON appliquée)

Fichier : `api/prisma/propositions/20261212000000_referentiel_public/migration.sql`, avec son retour arrière `…down.sql`. Il est volontairement **hors de `prisma/migrations`**, pour qu'aucun déploiement ne puisse l'appliquer.

- **Énumérations :**
  - `OrigineProfil` (`studio` | `reference_publique`) ;
  - `StatutRevendication` (`non_revendique` | `revendication_en_cours` | `revendique`) ;
  - `StatutEditorial` (`a_verifier` | `verifie` | `publie` | `retire`).
- **Colonnes ajoutées à `Organisation`** : `origineProfil` (défaut `studio`, donc l'existant ne change pas), `statutRevendication`, `statutEditorial`, `sourceUrl`, `sourceVerifieeLe`, `sourcesConsultees`.
- **Contrainte CHECK** : une référence publique n'est **jamais** `approuve`. Elle a obligatoirement une source `https`, une date, un statut éditorial et un statut de revendication.
- **Déclencheurs** : ils refusent toute **adhésion** (donc tout titulaire) et toute **campagne** sur une référence publique.
- **Code à adapter après application** (non modifié aujourd'hui, pour que l'API reste compatible avec la base actuelle) :
  - `schema.prisma` : ajouter les champs ci-dessus.
  - `public.service.ts` : la règle `ORGANISATION_VISIBLE` devient `(origineProfil = studio ET statutVerification = approuve ET page publiée)` OU `(origineProfil = reference_publique ET statutEditorial = publie ET page publiée)`. `CAMPAGNE_VISIBLE` exige déjà une organisation approuvée, donc aucune campagne de référence n'est possible.
  - `vues.ts` : `origine` est lu depuis la colonne et non plus fixé à `studio` ; `source` est ajouté à la fiche ; `verifie` reste `statutVerification === 'approuve'`, donc toujours `false` pour une référence.
  - Modération : interdire l'approbation Studio d'une référence publique. Une revendication future passera par un parcours distinct (vérification de l'identité du demandeur).
  - Tests e2e : visibilité des références, absence de « Vérifié », refus des adhésions et des campagnes, idempotence de l'import.

## 7. Ce qui est déjà en place (sans écriture en base)

- **Contrat public** : `OrigineProfil`, `SourcePublique`, `DOMAINES_ANNUAIRE`. `ActeurResume.origine` est désormais obligatoire et `FicheOrganisation.source` est facultatif. Les copies backend et frontend sont identiques, ce que vérifie le test Vitest.
- **API** : filtre `pays` sur `GET /public/annuaire`. `origine: 'studio'` est émis pour toutes les fiches actuelles.
- **PWA (Annuaire Santé)**, avec les composants et styles existants :
  - filtres par pays (Tous les pays / Bénin / Togo) et par domaine de santé ;
  - recherche par nom ;
  - pastille « Référence publique » sur la carte, sans badge « Vérifié » ;
  - sur la fiche, un encadré : « Informations issues du site officiel de l'organisation, vérifiées le … Cette organisation n'est pas partenaire de Care4All et ne gère pas cette fiche. », avec le lien « Consulter la source officielle » ;
  - affichage de la mission et des zones d'intervention ;
  - lien « Site officiel ».

  Les états vide et erreur, avec Réessayer, sont conservés.
- **Script d'import** : `api/prisma/referentiel/importer.ts`.
  - `npm run referentiel:simuler` lance une simulation en lecture seule.
  - `npm run referentiel:importer` écrit dans la base. Il exige que la migration soit appliquée **et** que `CONFIRMER_IMPORT_REFERENTIEL=oui` soit défini.
- **Sira** : les fiches seront servies par `GET /public/annuaire` (filtres `pays`, `domaine`, `q`) et par `GET /public/organisations/:slug`, avec `origine` et `source`. Sira ne doit citer que ce que renvoie l'API, sans inventer d'organisation ni de service.

## 8. Aperçu du rendu

Les captures ont été produites avec Playwright sur la PWA construite. Toutes les requêtes `/api/**` étaient interceptées et servies depuis le fichier JSON, sans base de données :

- liste (bureau et mobile) ;
- filtre Togo, filtre « Planification familiale », recherche « ABPF » ;
- fiches ABPF, EVT et RACINES ;
- aucun résultat ;
- erreur.

Les captures sont locales et ne sont pas publiées.

## 9. Étapes après validation

1. Relancer `npm run referentiel:simuler` sur Neon pour contrôler les doublons réels.
2. Copier la migration dans `prisma/migrations`, puis adapter `schema.prisma` et le code (§6).
3. Appliquer sur `care4all_test`, faire passer les tests e2e, puis appliquer sur `public` après une sauvegarde (branche Neon).
4. Lancer l'import avec `CONFIRMER_IMPORT_REFERENTIEL=oui npm run referentiel:importer`, puis contrôler le résultat dans la PWA.

## 10. Appliqué le 12/12/2026 (base de développement)

Validation : « rechercher les organisations, les ONG de santé […] au Bénin et au Togo et les ajouter sur la plateforme », avec les choix suivants.

- **Campagnes** : les organisateurs réels sont créés comme fiches « Référence publique » non partenaires.
- **Experts** : institutions seulement. Aucune personne physique ; l'importeur refuse le type `expert`.
- **Annuaire** : les structures de soins sont incluses.
- **Contenus** : publiés « en phase de test ».

### Migration `20261213000000_referentiel_public`

Elle remplace la proposition retirée de `prisma/propositions/`. Elle est additive et son retour arrière se trouve dans `prisma/retour-arriere/`.

- **Organisation** : `origineProfil`, `statutRevendication`, `statutEditorial`, `sourceUrl`, `sourceVerifieeLe` et `sourcesConsultees`. Deux garde-fous en base :
  - une contrainte CHECK : une référence publique n'est jamais « approuvée », a une source en https et une date de vérification ;
  - un déclencheur : aucune adhésion, donc aucun membre.
- **Campagne** : `sourceUrl`, `sourceNom`, `sourceVerifieeLe` et `inscriptionsOuvertes`. Trois garde-fous :
  - une campagne signalée a toujours sa source et ses inscriptions fermées (CHECK) ;
  - une campagne d'une référence publique est forcément signalée (déclencheur) ;
  - aucune inscription n'est possible sur une campagne fermée (déclencheur et API, réponse 409 `INSCRIPTIONS_FERMEES`).
- **Contenu** : `phaseTest`. Un contenu peut être publié sans relecture s'il est en phase de test, et il doit alors citer au moins une source (CHECK). L'API ne le sert jamais avec `NODE_ENV=production`, et la PWA affiche « En cours de relecture médicale ».
- **Fonctions des déclencheurs** : `SET search_path FROM CURRENT`. Prisma qualifie ses requêtes par le schéma sans fixer `search_path`.

### Données importées

L'import passe par `npm run referentiel:importer`, qui est idempotent et sans suppression. La sauvegarde préalable est `D:\Care4All-SAUVEGARDE\neon-public-avant-referentiel-20261212.dump`.

| Fichier | Contenu |
|---|---|
| `organisations-benin-togo.json` | 19 fiches : les 7 ONG initiales, plus INF, ministère de la Santé, PNLMNT, ANTS, Croix-Rouge Béninoise et CNHU-HKM (Bénin), ainsi que Croix-Rouge Togolaise, CNTS, CHU Sylvanus Olympio, CHU de Kara, CNLS-IST et GF2D (Togo) |
| `campagnes-signalees.json` | 1 campagne en cours vérifiée : le dépistage intégré VIH, syphilis et hépatite B lancé le 01/12/2026 dans les 77 communes du Bénin |
| `contenus-sante.json` | 13 articles sourcés : OMS, gouvernements, PNUD, UNICEF |

Les 13 articles couvrent :
- **VBG** : 5 articles (reconnaître ; que faire au Bénin ; que faire au Togo ; violences numériques et sextorsion ; soins après une agression sexuelle) ;
- **santé** : dépistage VIH, syphilis et hépatite B ; paludisme ; contraception ; don de sang ; hypertension et diabète ; drépanocytose ; dépression ; cancer du col de l'utérus.

**Sources acceptées** : le site officiel de l'organisation, ou un domaine institutionnel (liste `SOURCES_INSTITUTIONNELLES` dans l'importeur). Les données non vérifiables sont laissées vides et listées dans `aConfirmer`.

**Campagnes écartées faute de dates publiées ou parce qu'elles sont terminées** :
- rattrapage de la vaccination HPV au Bénin (annoncé, dates non publiées) ;
- Novembre Bleu au Togo (date de fin inconnue, gratuité non établie) ;
- 16 jours d'activisme (terminés le 10/12).
