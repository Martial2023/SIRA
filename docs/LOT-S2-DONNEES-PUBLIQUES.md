# Lot S2 : données publiques (annuaire, campagnes, Santé & Conseils)

> Réalisé le 11/12/2026, après validation de l'audit Sira. Aucun nouveau backend, aucune nouvelle base, aucune refonte
> visuelle. Sira, WhatsApp et le design de Studio n'ont pas été touchés. Aucun commit, push ni déploiement.

## 1. Tables et migration

**Migration** : `api/prisma/migrations/20261211000000_campagnes_annuaire_contenus/migration.sql`. Elle est
**uniquement additive** : aucune table, colonne ni donnée existante n'est supprimée ou modifiée.

| Élément | Contenu |
|---|---|
| `Organisation` (existante, complétée) | Projection publique de l'annuaire : `ville`, `pays`, `domaines[]`, `services[]`, `specialite`, `enAvant`. Ces champs sont **recopiés depuis la page au moment de sa publication par la modération**, jamais saisis directement depuis le navigateur |
| `PageOrganisation` (existante, complétée) | `contenuPublie` et `publieLe` : la version approuvée reste en ligne pendant que l'organisation retravaille son brouillon |
| `Campagne` (nouvelle) | Organisateur, titre, description, type, thème, début et fin, horaires, pays, ville, lieu, adresse, conditions, gratuité et tarif, places, statut de publication, note de modération, date de publication, slug stable |
| `InscriptionCampagne` (nouvelle) | Une ligne par personne et par campagne (contrainte unique) ; statut `confirmee`, `annulee`, `presente` ou `absente` |
| `Contenu` (nouvelle) | Article, capsule ou vidéo ; thème ; titre ; résumé ; corps (sections ou diapositives) ; sources ; mots-clés ; durée ; auteur ; relecteur (nom et fonction figés) ; date de relecture ; statut éditorial ; mise à la une ; dates |
| `RoleGlobal` | Nouvelle valeur `relecteur_sante` (professionnel habilité à relire) |

**Contraintes en base** (en plus des contrôles de l'API) :

- un contenu `publie` doit avoir une relecture (`reluLe`, `relecteurNom`) et une date de publication ;
- une campagne ne peut pas finir avant d'avoir commencé ;
- le nombre de places ne peut pas être négatif ;
- une campagne payante doit indiquer son tarif.

### Démarche suivie

1. J'ai inspecté le schéma réel de Neon en lecture seule.
2. **J'ai trouvé un écart** : dans le schéma `public`, l'énumération `RoleMembre` contient une valeur `new_value`. Elle a été ajoutée hors migration (probablement depuis la console Neon) et aucune ligne ne l'utilise. Prisma proposait de la supprimer en recréant le type. **J'ai retiré cette opération** de la migration : l'écart reste en place, en attente de votre décision.
3. J'ai appliqué la migration d'abord au schéma de test `care4all_test`, puis lancé les tests.
4. J'ai appliqué la migration au schéma de développement `public`. Les 7 comptes et 5 organisations de test sont conservés. Le seed, idempotent, a ajouté le compte `relecteur@care4all.test`.

**Retour arrière** : `api/prisma/retour-arriere/20261211000000_campagnes_annuaire_contenus.down.sql`. Le script n'a **pas** été exécuté. Il supprimerait les données saisies depuis la migration ; avant de l'utiliser, faites une sauvegarde (branche Neon ou restauration à un instant donné).

## 2. Endpoints

Les contrats sont dans `api/src/contrats/public.contrats.ts`. Une copie identique se trouve dans `src/api/contrats-publics.ts`, et un test Vitest vérifie que les deux fichiers restent identiques.

### Publics (sans session)

| Route | Rôle | Filtres |
|---|---|---|
| `GET /api/public/annuaire` | Organisations **approuvées** dont la page est **publiée** | `q`, `type`, `ville`, `domaine`, `en_avant`, `page`, `limite` (≤ 50) |
| `GET /api/public/organisations/:slug` | Fiche publique et campagnes à venir | — |
| `GET /api/public/campagnes` | Campagnes **publiées** d'organisations approuvées, non terminées | `q`, `type`, `theme`, `ville`, `du`, `au`, `organisation`, `page`, `limite` |
| `GET /api/public/campagnes/:idOuSlug` | Fiche de campagne | — |
| `GET /api/public/contenus` | Contenus **publiés** (donc relus) | `q`, `theme`, `type`, `une`, `tri`, `page`, `limite` |
| `GET /api/public/contenus/:slug` | Fiche de contenu avec sa relecture | — |
| `GET /api/public/recherche` | Recherche unifiée au format stable `ResultatRecherche` (préparation de Sira) | `q`, `ville`, `types`, `limite` |

Fonctionnement commun :

- Les listes sont paginées : `{ elements, total, page, limite, pages }`.
- Tout paramètre inconnu ou invalide renvoie **400**.
- Une ressource absente ou non publiée renvoie **404** `INTROUVABLE`.
- Les réponses sont construites champ par champ. Elles ne contiennent jamais de note de modération, de membre, d'e-mail de compte, de justificatif, d'inscrit ni d'URL `javascript:`.

### Avec session

| Route | Rôle exigé |
|---|---|
| `GET /api/moi/inscriptions` | Compte connecté |
| `POST /api/campagnes/:id/inscription` | Compte connecté. Réponse **201** si l'inscription est créée, **200** si elle existait déjà (idempotent), **409** `COMPLET` s'il n'y a plus de place, **404** si la campagne n'est pas publiée ou est terminée. Les places sont protégées par un verrou transactionnel |
| `DELETE /api/campagnes/:id/inscription` | Compte connecté |
| `GET/POST/PUT /api/studio/organisations/:org/campagnes[/:id]`, `POST …/:id/soumission` | Membre de l'organisation approuvée (propriétaire ou éditeur ; seul le propriétaire peut soumettre). Une campagne publiée n'est plus modifiable |
| `GET/PATCH /api/moderation/pages[/:organisationId]` | Modérateur ou administrateur |
| `GET/PATCH /api/moderation/campagnes[/:id]` | Modérateur ou administrateur |
| `PATCH /api/moderation/organisations/:id/mise-en-avant` | Modérateur ou administrateur |
| `GET/POST/PUT /api/redaction/contenus[/:id]`, `POST …/soumission` | Modérateur ou administrateur |
| `POST /api/redaction/contenus/:id/relecture` | `relecteur_sante`, **différent de l'auteur** |
| `PATCH /api/redaction/contenus/:id/publication` | Modérateur ou administrateur. **409** `RELECTURE_REQUISE` si le contenu n'a pas été relu |

Toute modification d'un contenu annule sa relecture et le retire du public : un texte publié est toujours exactement celui qui a été relu.

## 3. Écrans connectés

| Écran | Avant | Maintenant |
|---|---|---|
| `/app` (accueil) | 404 en mode intégration, donc état « erreur » | Données réelles, ou état vide si rien n'est publié |
| `/app/sante-conseils` | 404 en mode intégration | Contenus publiés et relus, filtres côté serveur |
| `/app/campagnes` | Fixtures « Démo » et **inscription simulée localement** | Campagnes publiées, fiche détaillée, lien stable `?campagne=<slug>`, **inscription confirmée par le serveur**, annulation, complet |
| `/app/annuaire` | 3 fiches codées en dur (« [Démo] ») | Acteurs vérifiés, filtres type et ville, pagination, fiche publique `?fiche=<slug>` |
| `/app/profil` | « Mes inscriptions démo » (état local) | Inscriptions lues sur le serveur |
| `/app/sira` | Le bouton « Confirmer » aurait affiché « Action confirmée. » sans aucun serveur | Ouvre la fiche de la campagne ; message honnête |

Chaque écran gère quatre états :

- **chargement** : squelettes ;
- **vide** : message explicite ;
- **erreur** : message compréhensible et bouton **Réessayer** ;
- **démonstration** : mode aperçu uniquement, toujours étiquetée.

En mode aperçu, aucune inscription n'est possible ni simulée.

Les composants, animations, couleurs et illustrations sont conservés. Une seule retouche visuelle : le filtre « Lives » a été retiré de Campagnes & Soins, car les lives ne sont pas des campagnes et ce filtre aurait toujours été vide.

## 4. Données réellement accessibles

Dans la base de développement (`public`), **aucune donnée publique n'existe encore** : pas de page publiée, de campagne ni de contenu. Les écrans affichent donc leurs états vides, ce qui est le comportement attendu tant que rien n'est publié. La procédure pour créer des données de test avec les vrais rôles est décrite dans [ENVIRONNEMENT-TEST-CARE4ALL.md](ENVIRONNEMENT-TEST-CARE4ALL.md), section 9.

## 5. Préparation de Sira (lot S3)

- **Identifiants stables** : UUID et slug immuable (`depistage-vih-cotonou-k3f9q2`).
- **Résultats exploitables** : `ResultatRecherche` contient `kind`, `id`, `slug`, `titre`, `resume`, `ville`, `themeId`, `debut`, `fin` et `lien`. Les valeurs de `kind` sont `organisation`, `professionnel`, `structure`, `campagne` et `contenu`.
- **Liens PWA stables** :
  - `/app/annuaire?fiche=…` ;
  - `/app/campagnes?campagne=…` ;
  - `/app/sante-conseils/…`.
- **Accès en lecture seule, via NestJS uniquement.** Sira n'a aucun accès à Neon. La clé de lecture dédiée sera ajoutée au lot S3.

## 6. Tests

Voir la section « Résultats » du [journal des lots](journal-des-lots.md) (entrée du 11/12/2026, lot S2).

## 7. Anomalies et travail restant

- **Studio** : pas d'interface pour saisir les campagnes ; seule l'API existe. Le design de Studio ne devait pas être modifié dans ce lot.
- **Modération et rédaction** : pas d'interface pour modérer les pages et campagnes, ni pour rédiger, relire et publier les contenus. L'API existe et est testée.
- **Favoris Santé & Conseils** : `/moi/favoris/contenus` n'existe pas côté NestJS. En mode intégration, ajouter un favori affiche une erreur honnête (« Impossible de modifier vos favoris »).
- **Médias** : logos et illustrations ne sont acceptés que sous forme d'URL https. Il n'y a pas d'envoi de fichiers.
- **Recherche** : la recherche plein texte est sensible aux accents (Postgres `ILIKE`). Une recherche insensible aux accents demandera l'extension `unaccent` (nouvelle migration, à valider).
- **Projection de l'annuaire** :
  - `services` et `specialite` sont lus dans la page publiée s'ils y figurent, mais l'éditeur Studio ne propose pas encore ces champs ;
  - la mise en avant (`enAvant`) se règle par l'API de modération.
- **Écart Neon** `RoleMembre.new_value` : à supprimer ou à documenter, selon votre décision.
- **Prisma** : le moteur n'a pas pu être remplacé pendant que le serveur de développement tournait (fichier verrouillé). Le moteur est identique en version, et le client et les types sont à jour. Relancer `npx prisma generate` après avoir arrêté le serveur.

## 8. Prérequis du lot S1 (inchangés)

1. Clé de service Sira dédiée à Care4All, transmise hors chat.
2. Documentation du stockage, de la durée de conservation et du chiffrement des conversations côté Sira.
3. Garantie d'isolation : NestJS associera chaque `session_id` Sira à son utilisateur, mais `GET` et `DELETE /v1/sessions/{id}` restent accessibles à tout détenteur de la clé.
4. Schéma des événements SSE.
5. Validation des réponses sensibles et des ressources d'urgence par des référents santé.
