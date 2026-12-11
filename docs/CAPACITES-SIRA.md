# Capacités de Sira : état vérifié

> Audit du 11/12/2026. Catégories : **Implémentée** (annoncée par le contrat publié), **Vérifiée** (testée par un appel réel), **Données fictives** (dépend de données d'amorçage ou de démonstration), **Partielle**, **Absente**, **Adaptation Care4All** (nécessite un travail côté Care4All).
>
> **Limite principale de l'audit : sans clé de service, aucune réponse de Sira n'a pu être obtenue.** Les capacités ci-dessous sont donc au mieux « implémentées selon le contrat », jamais « vérifiées sur le contenu ».

## 1. Matrice obligatoire

| Fonctionnalité Sira | Disponible dans l'API | Testée | Connectée à Care4All | Données réelles | Travail restant |
|---|---|---|---|---|---|
| Service en ligne (santé, disponibilité) | ✅ `/health`, `/ready` | ✅ 200 (503 au réveil à froid) | ❌ | Sans objet | Sonde côté NestJS (`/api/sante` peut inclure l'état de Sira) |
| Authentification serveur à serveur | ✅ `X-API-Key` | ✅ 401 sans clé ou avec une clé invalide | ❌ | Sans objet | Obtenir la clé ; la stocker côté NestJS uniquement |
| Question écrite (fr/en) | ✅ `/v1/chat` | ❌ (pas de clé) | ❌ Passerelle 503 | Inconnu | Connecteur NestJS, tests de contenu |
| Réponse en streaming | ✅ `/v1/chat/stream` | ❌ | ❌ | Inconnu | Schéma des événements à obtenir, relais SSE NestJS |
| Information et éducation santé (C1) | Partielle : `intent=health_info` | ❌ | ❌ | **Non validé médicalement** | Jeu de questions-tests, validation par des référents santé, liens vers la bibliothèque |
| Orientation vers la bibliothèque Santé & Conseils | ❌ (pas de `referral` de type contenu) | ❌ | ❌ | ❌ Aucun contenu dans Neon | Modèle Contenu, route publique, type `content` dans `Referral` |
| Recherche d'ONG et de structures (C2) | Partielle : `referrals` `professional`/`facility` | ❌ | ❌ | ⚠️ **Annuaire `seed` propre à Sira** | Annuaire Care4All dans Neon, route publique, Sira branchée dessus, re-vérification NestJS |
| Découverte des campagnes (C3) | Partielle : `intent=campaign`, `referral` `campaign` avec dates | ❌ | ❌ | ⚠️ `seed` ; aucune campagne dans Neon | Modèles Campagne, route publique, filtres ville, thème et période |
| Inscription à une campagne (niveau 3) | ❌ Aucune action exposée | ❌ | ❌ | ❌ | Endpoint NestJS d'inscription (session, idempotence, confirmation) ; Sira propose, NestJS exécute |
| Orientation et accompagnement (C4) | Partielle : `intent=orientation` | ❌ | ❌ | Inconnu | Tests de parcours, limites explicites |
| Urgences et situations sensibles (C5) | Partielle : `intent=emergency`, `emergency: bool`, `country` | ❌ | ❌ | **Numéros et logique non documentés** | Validation des ressources d'urgence par des référents ; affichage prioritaire dans la PWA |
| Quiz et apprentissage (C6) | ❌ Aucune route ni aucun champ | ❌ | ❌ | ❌ | À spécifier (capacité future) |
| Personnalisation (C7) | Partielle : `language`, `country`, `location`, `user_id` | ❌ | ❌ | Sans objet | Préférences volontaires uniquement ; aucune déduction médicale |
| Multilinguisme texte (C8) | ✅ fr, en | ✅ Liste obtenue (`/v1/languages`) ; qualité non testée | ❌ | Sans objet | Tests de qualité |
| Multilinguisme voix fon et éwé (C8) | ✅ Entrée et sortie vocales, traduction fr ↔ fon et éwé | ✅ Liste obtenue ; ❌ qualité non testée | ❌ | Sans objet | Tests avec locuteurs natifs **avant toute annonce** |
| Continuité des conversations (C9) | ✅ `session_id`, `GET /v1/sessions/{id}` | ❌ | ❌ | Sans objet | Correspondance utilisateur ↔ session dans NestJS, durée de conservation |
| Effacement d'une conversation (C9) | ✅ `DELETE /v1/sessions/{id}` | ❌ | ❌ | Sans objet | Bouton « Effacer la conversation » via NestJS |
| Avertissement médical | ✅ `disclaimer` obligatoire dans la réponse | ❌ | ❌ | Sans objet | Affichage systématique |
| WhatsApp | ✅ Webhook | ⛔ Non testé (hors périmètre) | Sans objet | Sans objet | Aucun, côté Care4All |

Aucun module n'est noté comme complet : aucune réponse de Sira n'a pu être vérifiée.

## 2. Par catégorie

### Vérifiée par un appel réel
- Disponibilité (`/health`, `/ready`), y compris le réveil à froid.
- Refus des appels sans clé ou avec une clé invalide (`/v1/chat`, `/v1/sessions/{id}`).
- Langues déclarées (`/v1/languages`).

### Implémentée selon le contrat, non vérifiée
- Chat texte (fr, en), streaming SSE, chat vocal (fr, en, fon, éwé), transcription, traduction, synthèse vocale.
- Classification d'intention (7 valeurs), indicateur d'urgence, orientations structurées.
- Historique et effacement d'une conversation.

### Dépendante de données d'amorçage ou fictives
- Toutes les orientations (`referrals`) : `"directory":"seed"`.
- Dans l'ancienne version locale (`D:\Sira_agent`, juillet), les centres, campagnes et alertes de don de sang étaient codés en dur dans `config.py`. On ignore si la version déployée réutilise ces données : **à confirmer**.

### Partielle
- Orientation : types `professional`, `facility` et `campaign` seulement ; ni ONG, ni contenus.
- Urgences : un indicateur existe, mais les ressources et les numéros ne sont pas documentés.
- Personnalisation : langue et lieu seulement.

### Absente
- Quiz et apprentissage interactif.
- Toute capacité d'action (inscription, rappel).
- Lien vers les fiches Santé & Conseils.
- Consultation des données Care4All (aucun mécanisme documenté pour que Sira interroge Care4All).

### Nécessite une adaptation Care4All
- Connecteur NestJS → Sira (clé, délais, nouvel essai, correspondance des sessions, pseudonymisation).
- Routes publiques en lecture seule (annuaire, campagnes, contenus) utilisables par la PWA **et** par Sira.
- Re-vérification des `referrals` avant affichage.
- Endpoint d'inscription à une campagne, avec confirmation explicite.
- Interface `/app/sira` alimentée par l'API (les composants de réponse et de confirmation existent déjà dans le code).

## 3. Niveaux d'action (C10)

| Niveau | Description | État |
|---|---|---|
| 1. Informer | Sira répond et explique | Contrat présent, **non vérifié** ; aucun lien Care4All |
| 2. Orienter | Données réelles et liens vers les pages | **Non réalisable aujourd'hui** : annuaire `seed` côté Sira, aucune donnée d'annuaire ni de campagne côté Care4All |
| 3. Agir | Inscription après confirmation | **Absent** côté Sira comme côté NestJS. Prérequis : session valide, permission vérifiée, confirmation explicite, réponse serveur vérifiée, idempotence (clé d'idempotence ou contrainte unique utilisateur × campagne) |

## 4. Fonctions souhaitées (non existantes)

- Quiz pédagogiques adaptés à l'âge, avec correction expliquée et lien vers la fiche source.
- Suggestions de contenus de la bibliothèque après chaque réponse `health_info`.
- Carte « ressource d'urgence vérifiée » propre au pays.
- Mode « conversation éphémère » (aucun historique conservé), par défaut pour les sujets sensibles.
