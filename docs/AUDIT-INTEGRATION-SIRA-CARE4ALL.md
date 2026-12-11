# Audit d'intégration Sira ↔ Care4All

> Audit réalisé le 11/12/2026, sans aucune modification du code, du moteur Sira, de WhatsApp ni de la base.
> Toutes les requêtes à Neon ont été des `SELECT`. Aucun secret n'est reproduit ici.
> Documents liés : [CAPACITES-SIRA.md](CAPACITES-SIRA.md) · [CONTRATS-API-SIRA.md](CONTRATS-API-SIRA.md) ·
> [PARCOURS-SIRA-PWA.md](PARCOURS-SIRA-PWA.md) · [ROADMAP-INTEGRATION-SIRA.md](ROADMAP-INTEGRATION-SIRA.md)

## 1. En une phrase

Le socle Care4All (React → NestJS → Neon, sessions, permissions) fonctionne et est testé. L'API Sira est en ligne, documentée et protégée par clé. **Les deux ne sont pas encore reliés.** Il manque trois choses :

1. Une clé de service Sira pour Care4All.
2. Un connecteur NestJS → Sira.
3. Les données métier côté Care4All (campagnes, annuaire, contenus santé), qui n'existent pas encore dans Neon.

## 2. Architecture

### Architecture cible (validée par l'équipe)

```
PWA React ──(cookie de session HttpOnly + CSRF)──► NestJS ──(X-API-Key, serveur à serveur)──► API Sira (Modal)
                                                     │                                            │
                                                     ▼                                            │
                                               PostgreSQL Neon ◄── services publics autorisés ◄────┘
                                               (jamais d'accès direct de Sira)          (lecture seule, données approuvées)

WhatsApp ──(Meta)──► API Sira (webhook géré par le coéquipier, hors périmètre)
```

Principes :

- **Le navigateur ne parle jamais directement à Sira.** La clé `X-API-Key` est une clé serveur à serveur : elle ne doit jamais se trouver dans le code React.
- **NestJS reste la seule porte d'entrée vers Neon.** Sira ne reçoit ni identifiants de base ni accès SQL. Elle consulte uniquement des services publics en lecture seule, qui ne renvoient que des données approuvées.
- **Toute action** (par exemple une inscription à une campagne) est exécutée par NestJS, après confirmation de l'utilisatrice ou de l'utilisateur, jamais par Sira directement.

### État réel au 11/12/2026

| Liaison | État | Preuve |
|---|---|---|
| PWA React → NestJS (auth, sessions, Studio) | ✅ Connectée | 14/14 parcours Playwright React → NestJS → Neon (10–11/12) |
| NestJS → Neon | ✅ Connectée | `/api/sante` → `{"statut":"ok","base":"ok"}` ; migration appliquée ; tests e2e |
| PWA → NestJS pour l'accueil, la bibliothèque, les campagnes et l'annuaire | ❌ Routes absentes | `GET /api/public/campagnes`, `/public/contenus` et `/public/annuaire` → **404** |
| NestJS → API Sira | ❌ Non connectée | `POST /api/sira/messages` → 401 sans session, sinon **503 `SIRA_NON_CONNECTE`** (voulu) ; aucun client HTTP, aucune variable `SIRA_*` |
| API Sira (Modal) en ligne | ✅ | `/health` 200 ; `/ready` 200 `ready` (après un réveil à froid : 503 `degraded` pendant ~17 s) |
| API Sira → données Care4All | ❌ | `/ready` indique `"directory":"seed"` : Sira utilise son **propre annuaire d'amorçage**, pas celui de Care4All |
| Clé de service Sira pour Care4All | ❌ Absente | Aucun appel authentifié possible ; `/v1/chat` → 401 « Clé API invalide ou absente » |
| WhatsApp → Sira | Hors périmètre | Webhook présent dans l'OpenAPI ; non testé, non modifié |

## 3. Partie A : socle Care4All

### A1. NestJS et Neon (vérifié en lecture seule)

| Point | Constat |
|---|---|
| ORM | Prisma 6.19.3 (`api/prisma/schema.prisma`), `directUrl` pour les migrations |
| Connexion | Neon Frankfurt, base `care4all_db`, connexion poolée (`pgbouncer=true`) pour l'API, connexion directe pour les migrations, délais de connexion portés à 30 s |
| Migrations | 1 migration : `20261208000000_identite_sessions_organisations`, appliquée, aucune annulée ; `prisma migrate status` : « Database schema is up to date » |
| Schémas | `public` (développement) et `care4all_test` (tests isolés, garde-fou refusant toute autre cible) |
| Tables | `Utilisateur`, `Session`, `ReinitialisationMotDePasse`, `Organisation`, `Adhesion`, `PageOrganisation` (dans chaque schéma) |
| Relations | Utilisateur ⇄ Organisation par `Adhesion` (rôle `proprietaire`, `editeur`…) ; page publique 1-1 avec l'organisation |
| Données de développement (`public`) | 7 comptes, tous marqués `compteDeTest` (dont 1 modérateur) ; 5 organisations (2 ONG approuvées, 1 ONG en vérification, 1 structure, 1 expert) ; 5 adhésions ; 0 page ; 0 session active |
| Sessions | Jeton aléatoire en cookie HttpOnly, empreinte SHA-256 en base, expiration absolue et par inactivité, révocation |
| Permissions | Rôles globaux (`citoyen`, `moderateur`…) et rôles d'adhésion vérifiés par des Guards NestJS |
| Journaux | Logger NestJS (`Auth`, `Prisma`, démarrage) ; aucun mot de passe ni jeton journalisé ; pas encore de journal centralisé ni d'identifiant de corrélation |
| Sécurité HTTP | `helmet`, CORS limité aux origines déclarées, anti-CSRF, limitation de débit (300/min, plus stricte sur l'authentification), validation stricte des entrées |
| Variables d'environnement | `NODE_ENV`, `DATABASE_URL`, `DIRECT_URL`, `PORT`, `ORIGINES_AUTORISEES`, `SESSION_*`, `VERIFICATION_EMAIL_OBLIGATOIRE`, `SEED_MOT_DE_PASSE` (valeurs non affichées). **Aucune variable Sira.** |
| Horloge | Le PC retarde de 71 s par rapport à Neon (mesuré par `now()`). À corriger dans Windows (synchronisation automatique). |

Données absentes de Neon (indispensables pour Sira) : **campagnes, inscriptions aux campagnes, contenus Santé & Conseils, annuaire public (ville, spécialités, contacts publics), ressources d'urgence vérifiées.** Le modèle `Organisation` ne contient ni ville, ni coordonnées, ni thèmes.

### A2. Authentification

| Parcours | Résultat | Où |
|---|---|---|
| 1. Inscription | ✅ | e2e backend + Playwright |
| 2. Connexion | ✅ | e2e + Playwright |
| 3. Récupération de session (`/api/moi`) | ✅ | e2e + Playwright |
| 4. Actualisation de la page | ✅ | Playwright |
| 5. Déconnexion (révocation serveur confirmée) | ✅ | e2e + Playwright |
| 6. Reconnexion | ✅ | Playwright |
| 7. Expiration de session | ✅ | e2e + Playwright (session expirée en base → 401 puis écran de connexion) |
| 8. Accès PWA | ✅ | Playwright (avec `suite` conservée) |
| 9. Accès Studio | ✅ | Playwright |
| 10. Isolation ONG A / ONG B | ✅ | e2e : 403 sur l'organisation d'autrui |

Les deux modes sont bien séparés. Le **mode aperçu** (données fictives, sans backend) n'existe que dans les builds locaux, et `verifier:public` confirme son absence de la version publique. Le **mode intégration** utilise de vrais comptes en base et l'authentification NestJS.

### A3. État de la PWA (mode intégration)

| Écran | Source de données | Constat |
|---|---|---|
| `/app` (accueil) | API `/public/contenus`, `/public/campagnes`, `/public/annuaire` | ⚠️ **Routes absentes → 404 → état « erreur / Réessayer »** en mode intégration ; données de démonstration en mode aperçu |
| `/app/explorer` | Statique (navigation) | ✅ Aucune donnée métier |
| `/app/sante-conseils` | API `/public/contenus` | ⚠️ Même problème (404) ; démonstration en aperçu |
| `/app/campagnes` | **`SIMULATED_ACTIVITIES` (fixtures), toujours** | ⚠️ Campagnes fictives étiquetées « (Démo) » ; inscription **locale seulement** (« simulation locale — aucune transmission réelle ») |
| `/app/annuaire` | **Codé en dur** (3 fiches « [Démo] »/« [Fictif] ») | ⚠️ Étiqueté « Contacts simulés de démonstration » |
| `/app/sira` | Aucune (aperçu non connecté) | ✅ Honnête : aucune réponse générée, avis « non connectée » |
| `/app/profil` | État local (favoris, inscriptions de la session) | ⚠️ « Paramètres locaux à cet appareil (démonstration) » |
| `/app/parametres` | Rubrique « en préparation » + bloc de compte réel (`CompteSession`) | ✅ Partiel, honnête |

## 4. Partie B : API Sira (synthèse)

La documentation et `openapi.json` sont **accessibles** (OpenAPI 3.1, « Sira — Agent santé Care4All » v1.0.0). Le détail figure dans [CONTRATS-API-SIRA.md](CONTRATS-API-SIRA.md).

- 12 opérations : système (3), chat (3), voix et traduction (3), sessions (2), WhatsApp (2 ; non testées, hors périmètre).
- Authentification : en-tête `X-API-Key`, **vérifiée** (401 sans clé ou avec une clé invalide).
- La réponse de chat est **déjà structurée** : `intent`, `emergency`, `referrals[]` (types `professional`, `facility`, `campaign` avec `id`, `name`, `city`, `phone`, `address`, `url`, `starts_at`), `disclaimer`, `warnings`. Elle peut donc alimenter des cartes dans la PWA.
- Streaming SSE prévu pour la PWA (`meta` → `delta` → `done` / `error`).
- **Non vérifié, faute de clé** : le contenu des réponses, la qualité médicale, la gestion des urgences, la continuité, la suppression.

## 5. Problèmes identifiés

| # | Problème | Gravité | Responsable |
|---|---|---|---|
| P1 | Pas de clé de service Sira pour Care4All : rien n'est testable au-delà de l'authentification | Bloquant | Coéquipier Sira |
| P2 | Sira utilise un annuaire « seed » propre : les orientations ne reflètent pas les ONG et campagnes Care4All, et leur origine (réelle ou fictive) est inconnue | Élevée (risque d'information inventée) | Coéquipier et Care4All |
| P3 | Pas de modèles Campagne, Inscription, Contenu ni Annuaire dans Neon, ni de routes `/public/*` correspondantes | Élevée | Care4All (NestJS) |
| P4 | En mode intégration, l'accueil et la bibliothèque affichent un état d'erreur (404) | Moyenne (visible dès qu'on teste avec l'API) | Care4All (NestJS : routes publiques, même vides) |
| P5 | `GET/DELETE /v1/sessions/{id}` : toute détentrice de la clé de service peut lire ou supprimer une conversation à partir de son identifiant | Élevée (confidentialité) | NestJS doit garder la correspondance utilisateur ↔ `session_id` et ne jamais exposer ces routes telles quelles |
| P6 | Lieu de stockage, durée de conservation et chiffrement des conversations Sira inconnus | Élevée (données de santé) | Coéquipier, à documenter |
| P7 | Les numéros d'urgence et la logique `emergency` ne sont pas documentés ni validés par un professionnel | Élevée | Coéquipier et référents santé |
| P8 | Le type `Referral` n'a pas de catégorie « ONG » ni « contenu » (bibliothèque) | Moyenne | Adaptation du contrat |
| P9 | Saisie texte limitée à fr/en ; fon et éwé seulement à la voix, avec une qualité non évaluée | Moyenne | Coéquipier et tests avec locuteurs natifs |
| P10 | L'horloge du PC retarde de 71 s | Faible | Utilisatrice ou utilisateur (réglage Windows) |
| P11 | Prisma signale un avertissement de configuration (`package.json#prisma` obsolète) et `npm audit` relève 4 vulnérabilités élevées dans des dépendances internes de Prisma 6 | Faible à moyenne | Care4All (lot technique) |

## 6. Dépendances

| Dépend de | Éléments |
|---|---|
| **Coéquipier Sira** | Clé de service ; mode d'annuaire (`directory`) branché sur Care4All ; conservation des conversations ; logique d'urgence ; catégories `Referral` ; éventuels quiz ; garantie que `user_id` reste pseudonymisé |
| **NestJS (Care4All)** | Connecteur Sira ; routes publiques en lecture seule ; modèles Campagne, Inscription, Contenu et Annuaire ; correspondance des sessions de conversation ; limitation de débit spécifique à Sira |
| **Données Neon** | Organisations enrichies (ville, contacts publics, thèmes), campagnes approuvées, contenus relus par des professionnels, ressources d'urgence vérifiées |
| **Référents santé** | Validation des contenus, des réponses types sensibles (VBG, détresse, urgences) et des numéros d'urgence |

## 7. Tests exécutés pendant l'audit

| Test | Résultat |
|---|---|
| Tests unitaires API (Jest) | 21/21 ✅ |
| Tests e2e API sur Neon (schéma `care4all_test`) | 19/19 ✅ (69 s) |
| Vitest frontend | 42/42 ✅ |
| Parcours Playwright React → NestJS → Neon | 14/14 ✅ (exécution complète du 10–11/12, non relancée pendant l'audit : environ 10 min sur la connexion actuelle) |
| Sondes HTTP NestJS (`/sante`, `/public/*`, `/moi`, `/sira/messages`, `/docs`) | Résultats dans la section 2 |
| Sondes HTTP Sira (`/health`, `/ready`, `/v1/languages`, `/v1/chat` sans clé ou avec une clé invalide, `/v1/sessions` sans clé) | Résultats dans [CONTRATS-API-SIRA.md](CONTRATS-API-SIRA.md) |
| Requêtes Neon en lecture seule (schémas, tables, migrations, comptages) | Résultats dans la section 3 |

Aucune inscription réelle, aucun message à une personne réelle, aucun appel au webhook WhatsApp.

## 8. Note sur les tests e2e

Un premier lancement direct de Jest, sans charger `api/.env.test`, a été **refusé par le garde-fou** (« DATABASE_URL de test absente ou invalide ») avant toute écriture en base. Cela confirme que les tests ne peuvent pas viser la base de développement. Relancés avec le script prévu (`npm run test:e2e`), les 19 tests passent.
