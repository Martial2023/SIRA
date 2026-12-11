# Care4All — Environnement de test local (MODE APERÇU)

> Document produit lors de l'audit global du 6 décembre 2026.
> Il décrit comment explorer toutes les interfaces **sans compte réel ni backend**, sans affaiblir les protections de la version publiée.

---

## 1. Principe

Le projet a deux constructions distinctes :

| | Version normale (`npm run dev`, `npm run build`) | Mode aperçu (`npm run dev:apercu`, `npm run build:apercu`) |
|---|---|---|
| Routes privées | Protégées : sans session → page de connexion | Ouvertes selon le **profil fictif** choisi |
| Session | Vérifiée auprès de NestJS (`GET /moi`) si `VITE_API_URL` est défini, sinon « anonyme » | Session locale `apercu` : **aucun jeton, aucun cookie, aucun appel serveur** |
| Données | API NestJS uniquement. Sans API : listes vides et message « service non connecté » | Contenus et organisations **fictifs**, signalés comme tels |
| Bannière | Aucune | « MODE APERÇU — DONNÉES FICTIVES », en haut de chaque écran |
| Prototype de modération | Inexistant (route inconnue → `/`) | `/apercu/moderation`, profil « Modérateur (prototype) » seulement |

Le mode aperçu est **un mode de compilation**, pas un réglage de l'application.

---

## 2. Commandes

```bash
# Aperçu en développement (rechargement à chaud) — http://localhost:5173
npm run dev:apercu

# Aperçu construit (proche de la production) — dossier dist-apercu/
npm run build:apercu
npx vite preview --outDir dist-apercu --port 4174

# Version normale
npm run dev
npm run build            # dist/
npm run verifier:public  # vérifie que dist/ ne contient aucun code d'aperçu
```

Accès depuis un téléphone du même réseau Wi-Fi : `npm run dev:apercu -- --host`, puis ouvrir `http://192.168.x.x:5173`. Les adresses privées (10.x, 172.16–31.x, 192.168.x) sont acceptées. Toute autre adresse désactive l'aperçu.

---

## 3. Profils fictifs

Le profil se choisit dans la liste déroulante de la bannière. Le choix est gardé pour l'onglet (`sessionStorage`) et la page se recharge.

| Profil | Ce qu'il permet de voir | Redirections simulées |
|---|---|---|
| **Développeur — tous les écrans** (par défaut) | Tous les écrans protégés, sans prénom ni organisation | Aucune |
| **Visiteur non connecté** | Le comportement de la version publiée : écrans privés fermés | `/app/*` privé → onboarding / connexion ; `/studio/espace` → `/studio/connexion` |
| **Citoyen** (« Aïcha (fictif) ») | Toute la PWA, salutation avec prénom fictif | Espace Studio et suivi → `/studio/connexion` |
| **ONG en attente de vérification** (« Association Horizon Santé (fictive) ») | Suivi de candidature, étape « Vérification humaine — En cours (fictif) » | `/studio/espace*` → `/studio/suivi` |
| **Gestionnaire d'ONG approuvée** (« ONG Lumière Communautaire (fictive) ») | Espace Studio complet : accueil, éditeur de page, prévisualisation, modules | Aucune |
| **Expert de santé approuvé** (« Dr Sénan — santé publique (fictif) ») | Espace Studio d'un expert | Aucune |
| **Structure sanitaire approuvée** (« Centre de santé Les Palmiers (fictif) ») | Espace Studio d'une structure | Aucune |
| **Modérateur (prototype)** | Lien « Prototype de modération » dans la bannière → `/apercu/moderation` | Espace Studio → `/studio/connexion` |

Ces règles sont dans `src/apercu/profils.ts` (`redirectionApercu`). Elles **imitent** les autorisations attendues du serveur pour l'affichage. Elles ne les remplacent pas : les vraies autorisations restent à faire côté NestJS.

### Ce qui reste honnête en mode aperçu

- Les formulaires (connexion, inscription, candidature Studio, enregistrement de page) appellent toujours les vrais adaptateurs. Sans backend, ils affichent « service non connecté » : **aucune réussite n'est simulée**.
- Les favoris ne sont jamais enregistrés.
- Sira affiche l'état « non connecté ».
- Les contenus de démonstration portent la mention « Contenu de démonstration, non relu par un professionnel de santé ».

---

## 4. Limites de sécurité (garanties et preuves)

| Exigence | Mise en œuvre | Preuve |
|---|---|---|
| Activable seulement en local | `MODE_APERCU = import.meta.env.MODE === 'apercu' && hoteLocal()` (`src/lib/auth.ts`). Il faut le mode de compilation **et** un hôte local ou privé | Code |
| Absent du build normal | `import.meta.env.MODE` est remplacé à la compilation : la condition vaut `false` et Rollup retire le code. Les écrans d'aperçu (bannière, modération) sont chargés à part et seulement si `MODE_APERCU` | `npm run verifier:public` : 7 marqueurs recherchés dans `dist/assets`, aucun trouvé |
| Pas d'activation par URL, cookie, stockage ou modification frontend | Aucune lecture de paramètre. Le profil en `sessionStorage` n'est lu que si l'aperçu est déjà compilé | `e2e/securite-apercu.spec.ts` (cookie, sessionStorage, localStorage, `?mode=apercu` → aucune bannière, routes protégées) |
| Aucune requête non autorisée acceptée par le backend | Aucun jeton n'est créé. Le futur backend devra refuser toute requête sans session valide (le frontend n'y peut rien) | Tests unitaires : aucun `token`, `jeton`, `@` ou mot de passe dans les profils |
| Pas de vrais documents ni de données sensibles | Noms et organisations inventés, toujours suivis de « (fictif) » ou « (fictive) » | `src/apercu/profils.test.ts` |
| Pas d'API d'administration réelle | Le prototype de modération (`AdminSeparateView`) ne fait aucun appel réseau. Il n'est routé qu'en aperçu | `verifier:public` (« Simuler la connexion MFA » absent du build) |
| Bannière permanente | `src/apercu/BandeauApercu.tsx`, au-dessus de toutes les routes | `e2e/apercu-profils.spec.ts` |

> **Important pour le futur backend** : le mode aperçu ne protège rien côté serveur. Un build d'aperçu ne doit jamais être déployé (il est déjà inactif hors réseau local). NestJS devra vérifier chaque requête lui-même.

---

## 5. Fichiers concernés

| Fichier | Rôle |
|---|---|
| `src/lib/auth.ts` | `MODE_APERCU`, `hoteLocal()` |
| `src/lib/session.tsx` | Session `{ statut: 'apercu', profil }` ; le profil visiteur donne une session anonyme |
| `src/apercu/profils.ts` | Profils, règles de redirection simulées, session Studio fictive, étapes de suivi fictives |
| `src/apercu/BandeauApercu.tsx` | Bannière et sélecteur de profil |
| `src/components/RouteProtegee.tsx` | Applique `redirectionApercu` (aperçu uniquement) |
| `src/routing.ts` | Routes `/catalogue` et `/apercu/moderation` (aperçu uniquement) |
| `src/components/studio/espace/StudioEspace.tsx` | Organisation fictive du profil quand l'API est absente (aperçu uniquement) |
| `src/components/studio/StudioPublic.tsx` | Étapes de suivi fictives (aperçu uniquement) |
| `scripts/verifier-build-public.mjs` | Contrôle du build publié |
| `e2e/apercu-profils.spec.ts`, `e2e/securite-apercu.spec.ts`, `src/apercu/profils.test.ts` | Tests |

---

## 6. Revenir au mode normal

1. Arrêter `npm run dev:apercu` (Ctrl + C).
2. Lancer `npm run dev` (ou `npm run build` puis `npm run preview`).
3. Facultatif : fermer l'onglet, ce qui efface le profil d'aperçu (`sessionStorage`). Même conservé, il n'a aucun effet hors aperçu.

Avant toute livraison : `npm run build && npm run verifier:public`.

---

## 7. Tests automatisés

| Commande | Contenu |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm test` | Tests unitaires Vitest (routes, contrats, profils d'aperçu) |
| `npm run test:e2e` | Playwright : projet `publique` (build normal, port 4173) et projet `apercu` (build d'aperçu, port 4174) |
| `npx playwright test e2e/apercu-profils.spec.ts` | Profils fictifs seulement |
| `npm run verifier:public` | Absence du code d'aperçu dans `dist/` (après `npm run build`) |

Conseil : ne pas lancer de second serveur sur les ports 4173 à 4175 pendant la suite Playwright. Les reconstructions simultanées provoquent de faux échecs (constaté pendant l'audit).

---

## 8. Mode B — base de données (NestJS + Prisma)

L'API NestJS (`api/`) accède à PostgreSQL uniquement via **Prisma** (`api/prisma/schema.prisma`). Deux variables :

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | connexion utilisée par le serveur (sur Neon : adresse « poolée ») |
| `DIRECT_URL` | connexion directe utilisée par les migrations (en local : identique à `DATABASE_URL`) |

### Option provisoire retenue : Neon (PostgreSQL hébergé)

Neon est utilisé **temporairement**, pour le développement et les tests avec des comptes **fictifs** uniquement.
Avant d'y stocker de vraies données (utilisateurs, échanges avec Sira), valider l'hébergement des données de santé
(hors du Bénin) auprès de l'APDP, ou migrer vers la base définitive : seules `DATABASE_URL` / `DIRECT_URL` changent.

1. Projet Neon `care4all`, **région Europe (Frankfurt)**, **une seule base** : `care4all_db`.
2. Dans cette base, deux **schémas** séparés :
   - `public` : données de développement (`api/.env`, `NODE_ENV=development`) ;
   - `care4all_test` : tests automatisés (`api/.env.test`, `NODE_ENV=test`), créé automatiquement par
     `prisma migrate deploy` au premier lancement des tests, puis **vidé à chaque lancement**.
3. **Le plus simple** : `powershell -ExecutionPolicy Bypass -File scripts\configurer-neon.ps1` (ou la tâche VS Code
   « Care4All : configurer la connexion Neon »). Coller UNE adresse Neon (avec ou sans pooling) : la saisie est masquée,
   le script déduit les deux variantes, vérifie la base et écrit `api/.env` et `api/.env.test`.
   À la main : copier `api/.env.example` en `api/.env` et `api/.env.test` et y coller les adresses fournies par Neon
   (bouton *Connect* → *Copy snippet*, sans afficher le mot de passe) selon le modèle « Option 1 ».
   Pour `.env.test` : adresse **directe** (sans `-pooler`) suivie de `&schema=care4all_test`, sur les deux lignes.
   Ne jamais coller ces adresses dans un chat, un ticket, une capture ou un commit : elles contiennent le mot de passe.
4. `cd api ; npm run db:preparer` (tables + comptes de test) puis `npm run dev`. Contrôle : http://localhost:3000/api/sante.

Garde-fous (vérifiés par des tests unitaires) :
- le seed refuse la production et toute base distante autre que Neon `care4all_dev` / `care4all_db` / `care4all_test` ;
- les tests refusent, **avant toute écriture**, une cible qui n'est ni le schéma `care4all_test` ni la base
  `care4all_test` ; tout le SQL brut des tests est qualifié par ce schéma (`"care4all_test"."Session"`…) :
  le schéma `public` (développement) ne peut pas être vidé par erreur.

Sur l'offre gratuite, la base se met en veille : la première requête après une pause est plus lente.

### Option de secours : PostgreSQL local

`powershell -ExecutionPolicy Bypass -File scripts\creer-base-dev.ps1` (demande le mot de passe `postgres`, crée les
bases et écrit `api/.env` / `api/.env.test`), puis `cd api ; npm run db:migrate ; npm run db:seed`.

## 9. Données publiques (lot S2) : comment en créer pour tester

La base de développement ne contient **aucune donnée publique** : pas de fiche d'annuaire, de campagne ni de contenu
Santé & Conseils. C'est voulu : aucune organisation fictive n'est publiée. Les écrans affichent donc leur état vide
tant que rien n'a été publié.

Pour voir des données, il faut les créer avec les **vrais rôles**, depuis la documentation interactive de l'API
(`http://localhost:3000/api/docs`, bouton « Try it out »). Les comptes sont dans `api/COMPTES-TEST.local.md`.

| Étape | Compte de test | Route |
|---|---|---|
| Rédiger et soumettre la page de l'organisation | `ong.approuvee@…` | `PUT` puis `POST /studio/organisations/{id}/page/soumission` |
| Publier la page (elle apparaît dans l'annuaire) | `moderateur@…` | `PATCH /moderation/pages/{organisationId}` avec `{"statut":"publie"}` |
| Créer et soumettre une campagne | `ong.approuvee@…` | `POST /studio/organisations/{id}/campagnes` puis `…/{campagneId}/soumission` |
| Publier la campagne | `moderateur@…` | `PATCH /moderation/campagnes/{id}` |
| Rédiger un contenu et l'envoyer en relecture | `moderateur@…` | `POST /redaction/contenus` puis `…/{id}/soumission` |
| Relecture médicale | `relecteur@…` (rôle `relecteur_sante`) | `POST /redaction/contenus/{id}/relecture` |
| Publier le contenu relu | `moderateur@…` | `PATCH /redaction/contenus/{id}/publication` |

Les textes saisis pour tester ne doivent pas être présentés comme de vrais conseils médicaux. Ajoutez
« (test) » dans les titres, et archivez-les ensuite (`{"statut":"archive"}`).

Le mode aperçu (`npm run dev:apercu`) reste indépendant de Neon : il garde ses données de démonstration,
signalées comme telles, et n'autorise aucune inscription.
