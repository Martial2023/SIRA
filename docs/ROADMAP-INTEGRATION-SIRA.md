# Feuille de route : intégration de Sira

> Proposition issue de l'audit du 11/12/2026. **Aucun lot n'est lancé sans validation.**

## 0. Prérequis du coéquipier Sira (bloquants)

| # | Demande | Pourquoi |
|---|---|---|
| D1 | Une **clé de service** dédiée à Care4All (développement), transmise hors chat et hors capture d'écran, à placer dans `api/.env` | Rien n'est testable sans elle |
| D2 | Le schéma exact des événements SSE (`meta`, `delta`, `done`, `error`) | Relais du streaming |
| D3 | L'origine et le contenu de l'annuaire `seed`, et la possibilité de brancher Sira sur un annuaire Care4All (URL et clé de lecture) | Ne jamais présenter de données fictives comme réelles |
| D4 | Le lieu de stockage, la durée de conservation et le chiffrement des conversations ; le comportement de `DELETE` | Données de santé |
| D5 | La logique `emergency` et la source des numéros d'urgence par pays | Validation par des référents |
| D6 | L'ajout de types `organisation` et `contenu` dans `Referral` ; `id` égal à l'identifiant Care4All | Cartes et liens internes |
| D7 | Les quotas, les délais et le comportement en démarrage à froid | Dimensionnement des délais NestJS |

## Lot S1 (recommandé en premier) : connecteur NestJS → Sira, niveau « Informer »

**Possible dès réception de la clé (D1).** Ce lot ne touche ni au moteur Sira, ni à WhatsApp, ni à Neon.

- Configuration serveur : `SIRA_API_URL` et `SIRA_API_KEY`, côté NestJS uniquement. La clé n'est jamais renvoyée au client et jamais journalisée.
- `SiraClient` (NestJS) :
  - délai d'expiration ;
  - un seul nouvel essai sur 503 en respectant `Retry-After` ;
  - traduction des erreurs (401, 502 et 503 de Sira deviennent un 503 `SIRA_INDISPONIBLE` pour la PWA) ;
  - **aucune réponse de secours inventée**.
- `POST /api/sira/messages` :
  - session obligatoire (comme aujourd'hui), CSRF, limitation de débit propre à Sira, longueur maximale du message ;
  - `user_id` pseudonymisé par HMAC ;
  - `channel=pwa` ;
  - ville envoyée seulement si l'utilisateur l'a choisie.
- Correspondance des conversations : table `ConversationSira` (utilisateur, `session_id` Sira, dates) **sans le contenu des messages**. Le contenu reste chez Sira, selon D4.
- `DELETE /api/sira/conversations/courante` : vérification de propriété, puis `DELETE` chez Sira, puis confirmation.
- PWA `/app/sira` (sans refonte) :
  - branchement des composants existants : état de chargement, erreurs, `disclaimer`, bandeau `emergency` ;
  - **les `referrals` ne sont pas affichés** à ce stade (annuaire `seed` non vérifié) ;
  - le mode aperçu garde son comportement actuel.
- Tests :
  - tests unitaires du client avec un faux serveur Sira dans les tests uniquement ;
  - e2e : 401 sans session, contenu transmis par la passerelle, pseudonymisation ;
  - un test d'intégration réel optionnel, avec la clé, sur des messages de démonstration non sensibles.

## Lot S2 : données publiques Care4All (indépendant de Sira, peut commencer tout de suite)

> **Réalisé le 11/12/2026** : voir [LOT-S2-DONNEES-PUBLIQUES.md](LOT-S2-DONNEES-PUBLIQUES.md). La recherche unifiée
> `GET /api/public/recherche` (format `ResultatRecherche`) prépare le lot S3. Restent à faire : l'interface Studio de
> saisie des campagnes et l'interface de modération et de rédaction (l'API est prête).

Ce lot corrige aussi le problème P4 : l'accueil et la bibliothèque affichent 404 en mode intégration.

- Routes publiques en lecture seule, qui ne renvoient que du contenu approuvé ou publié :
  - `GET /api/public/annuaire` (filtres ville, type, thème) ;
  - `GET /api/public/campagnes` (filtres ville, thème, période, statut publié) ;
  - `GET /api/public/contenus`.
- Migrations additives (aucune suppression) :
  - organisation enrichie (ville, contacts publics, thèmes) ;
  - `Campagne` (organisation, dates, lieu, statut de modération) ;
  - `Contenu` (relecture médicale obligatoire pour publier).
- Studio et modération : création et soumission des campagnes (l'interface existe et ne sera pas modifiée dans son design).
- Écrans PWA `/app/campagnes` et `/app/annuaire` : remplacement des fixtures par l'API en mode intégration ; les fixtures restent en mode aperçu uniquement.

## Lot S3 : niveau « Orienter »

- Clé de lecture dédiée à Sira pour consulter les routes publiques Care4All (lecture seule, limitation de débit). **Jamais d'accès direct à Neon.**
- Avec le coéquipier : la valeur `directory` pointe vers Care4All (D3, D6).
- NestJS re-vérifie chaque `referral` contre Neon avant de le renvoyer à la PWA ; ce qui n'est pas retrouvé est retiré.
- Cartes ONG, structures et campagnes dans `/app/sira`, avec liens vers les fiches.

## Lot S4 : niveau « Agir » (inscription à une campagne)

- `POST /api/campagnes/{id}/inscriptions` : session, permission, clé d'idempotence, contrainte unique utilisateur × campagne, places restantes.
- Sira **propose** l'action ; la PWA affiche le récapitulatif ; l'utilisateur confirme ; NestJS exécute.
- Le succès n'est annoncé qu'après la réponse 201.
- La carte de confirmation existante est rebranchée sur ce endpoint (et non plus sur l'état local).

## Lot S5 : situations sensibles, langues, quiz

- Validation des réponses sensibles et des ressources d'urgence par des référents, consignée dans un document signé.
- Conversation éphémère par défaut pour les sujets sensibles.
- Tests fon et éwé avec des locuteurs natifs avant d'activer le micro.
- Quiz : spécification commune avec le coéquipier (capacité absente aujourd'hui).

## Validation avant lancement (liste de contrôle)

- [ ] Clé Sira présente uniquement côté serveur (vérification du build : aucune occurrence dans `dist/`).
- [ ] Aucun `referral` affiché sans re-vérification Neon.
- [ ] Ressources d'urgence validées et datées.
- [ ] Durée de conservation des conversations écrite et respectée ; effacement testé.
- [ ] Aucune inscription annoncée sans réponse serveur (test e2e).
- [ ] Tests Sira réels sur un jeu de questions de démonstration non sensibles, relus par un professionnel.
- [ ] Mention de consentement et d'information affichée avant la première conversation.
- [ ] Lot R (Railway) : même origine pour le frontend et l'API.

## Hors périmètre (rappel)

Le moteur Sira, le webhook WhatsApp, la configuration Meta, le design de Studio et la refonte de la PWA restent hors de cette feuille de route.
