# Communauté et console d'administration

État au 12/12/2026. Ce document décrit les deux briques ajoutées dans ce lot : la Communauté (questions et réponses par thème) et la console d'administration séparée.

---

## 1. Communauté

### 1.1 Règles retenues

| Sujet | Choix |
|---|---|
| Format | Questions et réponses, classées par les 8 thèmes de Santé & Conseils |
| Identité | Pseudonyme obligatoire. Le nom réel n'est jamais affiché, y compris aux modérateurs. |
| Publication | Directe. La modération intervient après coup, sur signalement. |
| Masquage automatique | À 3 signalements distincts non traités (`SEUIL_MASQUAGE_AUTOMATIQUE`) |
| Coordonnées | Refusées dans les messages : numéro de 7 chiffres ou plus, e-mail, lien. Les numéros d'aide courts (114, 1014…) restent autorisés. |
| Badge « Professionnel vérifié » | Membre d'une organisation Studio approuvée. Ses réponses sont affichées en premier. |
| Limite de débit | `LIMITE_COMMUNAUTE` : 20 actions par 10 minutes |
| Lecture | Libre, sans compte |
| Écrire, répondre, signaler | Session requise. Le pseudonyme est demandé à la première publication. |

Le pseudonyme fait 3 à 24 caractères (lettres, chiffres, `.`, `_`, `-`). Il doit être unique, sans tenir compte des majuscules. Il doit aussi être différent du prénom, du nom et de chaque mot du nom, sans tenir compte des majuscules ni des accents : « Aicha » est refusé pour « Aïcha ».

### 1.2 Base de données

Migration : `20261213100000_communaute`. Retour arrière : `api/prisma/retour-arriere/20261213100000_communaute.down.sql`.

- `Utilisateur.pseudonyme` :
  - index unique sur `lower(pseudonyme)` ;
  - contrôle de format.
- Tables `QuestionCommunaute`, `ReponseCommunaute` et `SignalementCommunaute`, avec le statut `publie | masque | supprime`.
- Contrôles de longueur :
  - titre : 8 à 140 caractères ;
  - question : 10 à 3000 caractères ;
  - réponse : 2 à 3000 caractères.
- Un seul signalement par personne et par message.
- Une cible exactement par signalement.

| Schéma | Application de la migration |
|---|---|
| `care4all_test` | Appliquée |
| `public` (développement) | Appliquée le 12/12/2026, après sauvegarde `D:\Care4All-SAUVEGARDE\neon-public-avant-communaute-20261212.dump` |

### 1.3 API

| Méthode | Route | Accès |
|---|---|---|
| GET / PUT | `/moi/pseudonyme` | Session |
| GET | `/public/communaute/questions?theme&q&page&limite` | Public |
| GET | `/public/communaute/questions/:id` | Public. Réponses des professionnels en premier. |
| POST | `/communaute/questions` | Session et pseudonyme |
| POST | `/communaute/questions/:id/reponses` | Session et pseudonyme |
| DELETE | `/communaute/questions/:id`, `/communaute/reponses/:id` | Auteur uniquement |
| POST | `/communaute/{questions\|reponses}/:id/signalement` | Session, sauf sur son propre message |
| GET | `/moderation/communaute?filtre=a_traiter\|masques\|recents` | Modérateur ou administrateur |
| PATCH | `/moderation/communaute/{questions\|reponses}/:id` | Modérateur ou administrateur. Rétablit ou masque le message et clôt ses signalements. |

Codes d'erreur métier :

- `PSEUDONYME_REQUIS` (409) ;
- `PSEUDONYME_PRIS` (409) ;
- `PSEUDONYME_IDENTIFIANT` (400) ;
- `COORDONNEES_INTERDITES` (400) ;
- `SIGNALEMENT_PROPRE_MESSAGE` (400).

Les contrats partagés se trouvent dans deux fichiers :

- `api/src/contrats/communaute.contrats.ts` ;
- sa copie `src/api/contrats-communaute.ts`, où seul l'import diffère.

### 1.4 PWA (`/app/communaute`)

Composant : `src/components/pwa/PwaCommunaute.tsx`.

- **Liste** : filtre par thème, recherche, pagination. Un badge indique une « Réponse d'un professionnel ».
- **Fil d'une question** (`?question=<id>`) :
  - réponses, avec le badge des professionnels vérifiés ;
  - formulaire de réponse ;
  - « Signaler » avec un motif ;
  - « Supprimer » sur ses propres messages.
- **Bandeau d'aide permanent** : Bénin 114 (INF), Togo 1014 et 1011. Il rappelle de ne jamais partager son nom, son numéro ou son adresse.
- **Sans API connectée** : l'écran affiche « Communauté bientôt disponible ». Aucun message n'est inventé.
- La rubrique n'est plus marquée « En préparation » dans Explorer.

---

## 2. Console d'administration

### 2.1 Principe

- **Application séparée** :
  - entrée `admin/index.html`, code dans `src/admin/` ;
  - en développement, servie par Vite sur **`http://localhost:5173/admin/`** ;
  - construite à part par `npm run build:admin`, vers `dist-admin/`.
- **Absente de la version publique** :
  - `dist/` ne la contient pas ;
  - `npm run verifier:public` contrôle 3 marqueurs : « Console d'administration », `/moderation/communaute` et `/redaction/contenus` ;
  - aucun lien depuis la Vitrine, la PWA ou le Studio ;
  - dans l'application publique, `/admin` redirige toujours vers `/`.
- **Accès** :
  - connexion par `/auth/connexion`, avec la même session HttpOnly ;
  - rôles relus par `/moi` ;
  - chaque appel est revérifié par NestJS (`@Roles`).
  - Un compte sans rôle `moderateur`, `administrateur` ou `relecteur_sante` voit « Accès refusé ».

### 2.2 Onglets

| Onglet | Rôles | Actions |
|---|---|---|
| Candidatures | Modérateur, administrateur | Filtrer par statut, lire le dossier, télécharger les justificatifs, puis approuver, demander un complément, refuser ou suspendre (note visible par l'organisation) |
| Pages | Modérateur, administrateur | Publier, refuser ou archiver une page d'organisation |
| Campagnes | Modérateur, administrateur | Publier, refuser ou archiver |
| Contenus santé | Les trois rôles | Relecteur : valider ou demander des corrections, y compris sur un contenu publié « en phase de test ». Éditeur : envoyer en relecture, publier un contenu relu, archiver. |
| Communauté | Modérateur, administrateur | Messages signalés, masqués ou récents : rétablir (clôt les signalements) ou masquer. Seul le pseudonyme est affiché. |
| Références publiques | Modérateur, administrateur | Changer le statut éditorial : à vérifier, vérifiée, publiée ou retirée |

Relecture d'un contenu « phase de test » :

- **validation** : le contenu reste publié, devient « relu » et perd son badge ;
- **corrections** : le contenu est retiré du public.

Comptes de test : `moderateur@care4all.test` et `relecteur@care4all.test`, créés par le seed (voir `docs/ENVIRONNEMENT-TEST-CARE4ALL.md`).

### 2.3 Tests

- **API e2e** : `api/test/communaute.e2e-spec.ts`.
- **Intégration en vrai navigateur** : `e2e-integration/communaute-admin.spec.ts`, avec React, NestJS et la base de test. Parcours testé :
  1. une question est posée sous pseudonyme ;
  2. les coordonnées sont refusées ;
  3. un autre membre signale la question ;
  4. un modérateur la masque depuis la console ;
  5. la question disparaît du public.

  Le test vérifie aussi le refus d'accès sans rôle et les onglets du relecteur.
- **Construction** : la construction d'intégration (`--mode integration`) embarque la console pour ces tests. La version publique (`dist/`) ne l'embarque jamais.

### 2.4 Limites connues

- Pas encore de double authentification (MFA) pour les comptes d'administration. Elle sera nécessaire avant toute mise en production.
- La rédaction d'un nouveau contenu (formulaire complet avec sources, diapositives et sections) n'est pas dans la console. Pour l'instant, elle passe par l'API `POST /redaction/contenus` ou par l'import du référentiel.
- La gestion des rôles (nommer un modérateur ou un relecteur) n'est pas dans la console. Elle se fait en base, ou par le seed pour les comptes de test.
- La console n'est pas une PWA et n'a pas de mode hors ligne : c'est voulu.
