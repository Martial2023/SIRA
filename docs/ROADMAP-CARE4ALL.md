# Care4All — Feuille de route après l'audit

> Audit global du 6 décembre 2026. Ordre proposé à partir de l'état réel du code ; aucun de ces lots n'est lancé sans validation.

---

## 1. Constat qui fixe l'ordre

1. **Le frontend est très en avance sur le backend.** Vitrine, Studio public, onboarding et les lots A, B et C de la PWA sont construits et testés. **NestJS n'existe pas.** Aucune donnée réelle n'est donc affichée et aucune action ne peut aboutir (connexion, candidature, enregistrement, inscription).
2. **Les contrats existent côté frontend** (`src/api/*`), mais ils ne sont pas complets. La candidature et la connexion Studio ne sont reliées à aucun point d'API. Il n'y a pas non plus de contrat pour les campagnes détaillées, l'annuaire détaillé, Sira, les notifications ou la déconnexion effective.
3. **Plusieurs écrans privés de la PWA reposent encore sur des données de démonstration codées en dur**, y compris dans la version publiée : Campagnes, Annuaire et Profil. Ils ne passent pas par les adaptateurs « aperçu seulement ». Il faut les traiter avant de brancher de vrais comptes.

Conséquence : poursuivre la PWA (Lot D) sans socle NestJS ajouterait encore des écrans impossibles à valider avec des données réelles. La recommandation est de faire d'abord un **lot de consolidation** court, puis le **socle NestJS**, et de reprendre ensuite les lots fonctionnels.

---

## 2. Décisions à prendre avant de poursuivre

| # | Décision | Pourquoi elle bloque |
|---|---|---|
| D1 | Valider (ou corriger) visuellement le Lot C et le Hero | Le Lot D ne doit pas commencer sans cette validation |
| D2 | Qui construit NestJS, et où (dépôt séparé `care4all-api` ou dossier `D:\Care4All\api`) ? | Toutes les fonctions réelles en dépendent |
| D3 | Le backend Django existant (`D:\Projet_santé_backend`) est-il abandonné ? Faut-il en reprendre le modèle de données ? | Évite deux backends concurrents |
| D4 | Hébergement PostgreSQL (local Docker, service géré) et ORM (Prisma ou TypeORM) | Prérequis du socle |
| D5 | Contrat Sira : l'équipe IA expose-t-elle une API HTTP (FastAPI…) ou NestJS appelle-t-il le module Python ? Format des messages, gestion des urgences, outils autorisés | `Sira_agent` est aujourd'hui une bibliothèque Python sans API |
| D6 | WhatsApp : fournisseur (WhatsApp Cloud API, Twilio…), numéro, calendrier | Aucun code n'existe |
| D7 | Qui valide les contenus de santé (relecture médicale) avant publication ? | Les contenus actuels sont des démonstrations |
| D8 | Destination de la « Sortie rapide » (page neutre choisie) | En attente depuis le Lot B |
| D9 | Fourniture des illustrations officielles manquantes (voir §5) | Des compositions provisoires sont affichées à leur place |
| D10 | Faut-il garder les données de démonstration de Campagnes, Annuaire et Profil dans la version publiée, ou les réserver au mode aperçu ? | Elles contredisent la règle « aucune inscription simulée » |

---

## 3. Lots proposés

### Lot E0 — Consolidation (frontend seul, court)

Objectif : que la version publiée ne montre plus rien de simulé, et corriger les anomalies relevées par l'audit.

| Tâche | Problème | Critère de validation |
|---|---|---|
| Brancher Campagnes, Annuaire et Profil sur le même schéma que Santé & Conseils : API, sinon démonstration **en aperçu seulement**, sinon état vide honnête | P1-01, P1-03 | `npm run build` + `verifier:public` étendu à `SIMULATED_ACTIVITIES` et aux contacts « [Démo] » ; test « aucune inscription simulée » |
| Bouton « Se déconnecter » dans la PWA (Profil) et activation de celui du Studio, appelant `POST /auth/deconnexion` | P1-02 | Test e2e : sans backend → message « service non connecté », session inchangée |
| `StudioEspace` : gérer toutes les erreurs (état « indisponible » + réessayer) | P1-04 | Test unitaire avec une erreur 500 simulée |
| Relier `appelConnexionStudio` et `appelCandidatureStudio` à des contrats (`POST /studio/auth/connexion`, `POST /studio/candidatures`) | P1-05 | Tests de contrats (comme `auth.test.ts`) |
| Logo de l'en-tête en WebP (55 Ko au lieu de 167 Ko) | P2-03 | Poids de la page d'accueil |
| Corriger les points relevés par l'audit UI (cibles tactiles, champs sans libellé) | P2 | `audit-ui` sans anomalie |

Dépendances : aucune. Peut démarrer dès validation.

### Lot N1 — Socle NestJS (backend)

| Tâche | Critère de validation |
|---|---|
| Projet NestJS 11 + TypeScript, configuration par variables d'environnement, `.env.example` | `npm run start:dev` répond `GET /sante` |
| PostgreSQL (Docker Compose en local) + ORM + migrations | Migration initiale appliquée sur une base vide |
| Module Auth : inscription, connexion, déconnexion, `GET /moi`, cookie de session `HttpOnly` / `Secure` / `SameSite`, hachage Argon2 | Tests e2e backend (Jest + Supertest) |
| Rôles et permissions : citoyen, membre d'organisation (propriétaire / éditeur / contributeur), modérateur, administrateur | Un citoyen reçoit 403 sur `/studio/moi` |
| OpenAPI (Swagger) généré | `/docs` accessible en développement |
| CORS limité à l'origine du frontend | Test |

Dépendances : D2, D3, D4. Le frontend n'a besoin que de `VITE_API_URL`, puisque les contrats `ENDPOINTS_AUTH` existent déjà.

### Lot N2 — Contenus et campagnes publics

| Tâche | Critère de validation |
|---|---|
| `GET /public/contenus` (filtres `q`, `theme`, `type`, `statut=publie`), `GET /public/contenus/:slug` | La bibliothèque PWA affiche les données du serveur |
| Favoris `GET/PUT/DELETE /moi/favoris/contenus` | Le cœur enregistre réellement |
| `GET /public/campagnes`, `GET /public/annuaire` | Accueil PWA alimenté |
| Back-office minimal de saisie des contenus, avec statut « relu par » | D7 |

### Lot N3 — Studio réel

Candidatures et pièces justificatives (stockage), file de vérification pour la modération, `GET /studio/moi`, page publique (`GET/PUT /studio/organisations/:id/page`, soumission, médias), `GET /public/organisations/:slug`.
Critère : le parcours 16 → 17 → 18 → 19 fonctionne avec un compte réel, et l'espace est refusé tant que le dossier n'est pas approuvé.

### Lot D — PWA (suite du plan A–H)

À reprendre **après E0, et idéalement après N1**, pour que chaque écran soit construit contre une API réelle. Contenu prévu dans `docs/pwa-audit-et-parcours.md` §6.

### Lot S — Sira (avec l'équipe IA)

1. Contrat d'échange (D5) : `POST /sira/messages` côté NestJS ; NestJS appelle le service Sira avec l'identité de l'utilisateur.
2. Les outils de Sira lisent les données via NestJS, pas via les listes statiques de `config.py`.
3. Gestion des urgences et de la VBG validée par un professionnel.
4. Ensuite seulement : brancher `PwaSiraView` (l'interface est prête).

### Lot W — WhatsApp

Après le Lot S : adaptateur de canal dans NestJS (webhook), même logique Sira.

### Lot M — Administration / modération

Application séparée (domaine distinct, MFA réelle) qui reprend le prototype `/apercu/moderation` comme maquette.

---

### Lot R — Mise en ligne sur Railway (en fin de projet, sur accord explicite)

Cible décidée le 2026-12-10 : tout héberger sur Railway (API NestJS, application React, PostgreSQL).
Neon n'est qu'une base **provisoire** de développement/test (comptes fictifs).

Points à traiter à ce moment-là (aucun n'est fait aujourd'hui, volontairement) :
- **Même origine pour l'application et l'API** : les sous-domaines `*.up.railway.app` sont des sites distincts
  pour les navigateurs ; un cookie de session `SameSite=Lax` ne serait pas envoyé. Solution recommandée :
  un seul service où NestJS sert aussi le build React (`/` → application, `/api` → API), ou un domaine propre
  (`app.` et `api.` d'un même domaine).
- **Écoute réseau** : `api/src/main.ts` écoute aujourd'hui sur `127.0.0.1` ; sur Railway il faut `0.0.0.0` et le `PORT` fourni.
- **Proxy** : `trust proxy` est limité à `loopback` ; à régler pour le proxy Railway (adresse IP réelle pour la
  limitation des tentatives, détection HTTPS pour le cookie `__Host-` sécurisé).
- **Base** : PostgreSQL Railway ; `DATABASE_URL` et `DIRECT_URL` = adresse interne du service ; migrations par
  `prisma migrate deploy` en commande de pré-déploiement. Transfert éventuel depuis Neon par `pg_dump`/`pg_restore`
  (en pratique : repartir d'une base vide, les données Neon étant fictives).
- **Sécurité production** : `NODE_ENV=production` (cookie Secure, vérification e-mail obligatoire, Swagger désactivé,
  seed refusé), `ORIGINES_AUTORISEES` en HTTPS, envoi d'e-mails réel à brancher, build public vérifié sans mode aperçu.
- **Données de santé** : choix de région Railway et validation de l'hébergement auprès de l'APDP avant toute donnée réelle.
- Sauvegardes de la base et procédure de restauration testée.

## 4. Dépendances

```
D1 ─► Lot D
E0 (aucune dépendance) ─────────────────────────────┐
D2, D3, D4 ─► N1 ─► N2 ─► Lot D (écrans réels)       │
                 └─► N3 ─► Lot M                     │
D5 ─► N1 ─► Lot S ─► Lot W                           │
D7 ─► N2 (contenus publiés)                          │
D9 ─► finitions visuelles (indépendantes) ◄──────────┘
```

---

## 5. Illustrations officielles restantes

| Emplacement | État | Format attendu |
|---|---|---|
| Onboarding — bienvenue, apprendre, agir (3) | Manquantes : composition graphique provisoire (`src/assets-registre.ts`) | WebP 1200 × 1200 |
| Symbole Care4All | Provisoire : recadrage du logo complet | PNG/SVG carré transparent 512 × 512 |
| Section Studio de la vitrine (05) | Provisoire : photo extraite de la maquette Studio | WebP ≥ 1690 × 740 |
| Visuels Studio (profils ONG / Expert / Structure, bâtiment) | Provisoires, basse résolution (extraits de maquette) | WebP ≥ 800 px de large |
| Pictogrammes des 4 cartes du Hero | Extraits de la maquette, environ 100 px | SVG ou WebP 2× |
| Illustrations des thèmes Santé & Conseils et Explorer | Compositions graphiques originales en attendant | Selon `docs/pwa-audit-et-parcours.md` §4 |

---

## 6. Critères communs de validation d'un lot

- `npm run typecheck`, `npm test`, `npm run build`, `npm run verifier:public` sans erreur.
- Suite Playwright complète verte, lancée seule.
- Captures 390 px et 1440 px jointes au journal (`docs/journal-des-lots.md`).
- Aucune donnée fictive dans la version publiée ; aucune action simulée présentée comme réussie.
- Validation visuelle explicite avant le lot suivant.
