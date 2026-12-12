# Care4All — Routes, protections et parcours utilisateurs

> Audit global du 6 décembre 2026. Les informations viennent du code (`src/routing.ts`, `src/components/RouteProtegee.tsx`, `src/lib/session.tsx`, `src/apercu/profils.ts`) et des tests Playwright exécutés le même jour.

---

## 1. Carte des routes

Légende des accès :
- **Public** : toujours accessible.
- **Privé** : exige une session `connecte` (vérifiée par NestJS) ou une session d'aperçu.
- **Aperçu** : la route n'existe que dans un build d'aperçu.

### 1.1. Vitrine

| Route | Écran | Accès |
|---|---|---|
| `/` | Site vitrine (Hero, mission, Sira, Santé & Apprentissage, Campagnes, Studio, FAQ, pied de page) | Public |
| `/#sira`, `/#apprendre`, `/#campagnes`, `/#studio`, `/#faq` | Ancres de sections | Public |

### 1.2. PWA — entrée et compte

| Route | Écran | Accès |
|---|---|---|
| `/app/onboarding` | Onboarding (étapes, « Passer », reprise d'étape) | Public |
| `/app/connexion` | Connexion (`?suite=` conservé, `?raison=session-expiree`) | Public |
| `/app/inscription` | Inscription | Public |
| `/app/mot-de-passe-oublie` | Mot de passe oublié | Public |

### 1.3. PWA — application

| Route | Écran | Accès |
|---|---|---|
| `/app` | Accueil | Privé |
| `/app/explorer` | Explorer (5 rubriques) | Privé |
| `/app/sante-conseils` | Bibliothèque Santé & Conseils | Privé |
| `/app/sante-conseils/:slug` | Fiche de contenu | Privé |
| `/app/sante-conseils/:slug/lecture` | Lecteur de capsule | Privé |
| `/app/campagnes` | Campagnes & Soins | Privé |
| `/app/annuaire` | Annuaire Santé | Privé |
| `/app/sira` | Sira (interface, agent non connecté) | Privé |
| `/app/lives` | Lives & Vidéos (rubrique en préparation) | Privé |
| `/app/communaute` | Communauté (rubrique en préparation) | Privé |
| `/app/profil` | Profil & confidentialité | Privé |
| `/app/parametres` | Paramètres (rubrique en préparation) | Privé |
| `/app/aide` | Aide & Protection (sortie rapide) | **Public** (volontairement) |

### 1.4. Care4All Studio

| Route | Écran | Accès |
|---|---|---|
| `/studio` | Présentation publique du Studio | Public |
| `/studio/inscription` | Choix du profil professionnel | Public |
| `/studio/inscription/ong` · `/expert` · `/structure` | Candidature en 5 étapes | Public |
| `/studio/connexion` | Connexion professionnelle (`?suite=` conservé) | Public |
| `/studio/suivi` | Suivi de candidature | Privé |
| `/studio/espace` | Tableau de bord de l'organisation | Privé |
| `/studio/espace/page` | Éditeur de la page publique + prévisualisation | Privé |
| `/studio/espace/{campagnes, publications, lives, equipe, inscriptions, galerie, notifications, parametres}` | Modules (présentation « Module en préparation ») | Privé |

### 1.5. Routes de développement (absentes de la version publiée)

| Route | Écran | Accès |
|---|---|---|
| `/catalogue` | Catalogue du design system | Aperçu |
| `/apercu/moderation` | Prototype de modération (données 100 % fictives, aucun appel réseau) | Aperçu, profil « Modérateur (prototype) » |

### 1.6. Routes inconnues

Toute adresse inconnue (`/studio/espace/accueil`, `/studio/apercu/ong`, `/admin`, `/catalogue` en version publiée…) renvoie vers `/`.

---

## 2. Protections et redirections

### 2.1. Version normale

| Situation | Résultat |
|---|---|
| Session en cours de vérification (`VITE_API_URL` défini) | Écran de lancement |
| Pas de session, écran PWA privé, onboarding jamais vu | `/app/onboarding?suite=<adresse demandée>` |
| Pas de session, écran PWA privé, onboarding déjà vu | `/app/connexion?suite=<adresse demandée>` |
| Session expirée (`401` avec code `SESSION_EXPIREE`) | `/app/connexion?raison=session-expiree&suite=…` (message affiché) |
| Pas de session, écran Studio privé | `/studio/connexion?suite=<adresse demandée>` |
| Session `connecte` | Écran affiché. **Le rôle n'est pas contrôlé côté frontend** : un citoyen connecté peut ouvrir `/studio/espace`, et c'est `GET /studio/moi` (NestJS) qui devra refuser. |

**Aujourd'hui, sans backend, aucune session `connecte` n'est possible** : en version normale, tous les écrans privés redirigent vers la connexion, et la connexion répond « service non connecté ». C'est le comportement attendu, vérifié par `e2e/parcours.spec.ts` et `e2e/securite-apercu.spec.ts`.

### 2.2. Mode aperçu

Les protections ci-dessus restent actives. Le profil fictif choisi ajoute des redirections simulées (voir `docs/ENVIRONNEMENT-TEST-CARE4ALL.md` §3) :

| Profil | `/app/*` privé | `/studio/suivi` | `/studio/espace*` | `/apercu/moderation` |
|---|---|---|---|---|
| Développeur (par défaut) | ouvert | ouvert | ouvert (organisation « indisponible ») | → `/` (refusé) |
| Visiteur | → onboarding / connexion | → `/studio/connexion` | → `/studio/connexion` | → `/` |
| Citoyen | ouvert | → `/studio/connexion` | → `/studio/connexion` | → `/` |
| ONG en attente | ouvert | ouvert (étapes fictives) | → `/studio/suivi` | → `/` |
| ONG / Expert / Structure approuvés | ouvert | ouvert | ouvert (organisation fictive) | → `/` |
| Modérateur | ouvert | → `/studio/connexion` | → `/studio/connexion` | ouvert |

> Remarque : avec le profil « Développeur », `/apercu/moderation` renvoie aussi vers `/` (seul le profil Modérateur y accède).

---

## 3. Les 20 parcours utilisateurs

Statuts utilisés :
- **Fonctionnel** : marche de bout en bout dans la version normale, sans backend.
- **Fonctionnel en aperçu** : navigable avec un profil fictif. L'étape finale dépend de NestJS.
- **Bloqué (backend)** : s'arrête sur « service non connecté ».
- **Incomplet** : un maillon manque dans l'interface.

| # | Parcours | Résultat constaté | Statut | Preuve |
|---|---|---|---|---|
| 1 | Vitrine → PWA | « Ouvrir Care4All » → `/app`. Sans session, cela mène à l'onboarding ou à la connexion | Fonctionnel | `vitrine-hero.spec.ts`, `parcours.spec.ts` |
| 2 | Onboarding → Connexion | Étapes, « Passer », reprise d'étape, fin → connexion avec `suite` conservé | Fonctionnel | `parcours.spec.ts`, `pwa-lot-a.spec.ts` |
| 3 | Connexion → Accueil | Formulaire validé localement. L'envoi répond « service non connecté » : aucune session n'est créée | **Bloqué (backend)** ; Fonctionnel en aperçu (accès direct) | `pwa-lot-a.spec.ts`, `stabilisation.spec.ts` |
| 4 | Accueil → Explorer | Lien d'accès rapide vers `/app/explorer` | Fonctionnel en aperçu | `pwa-lot-a.spec.ts`, `pwa-lot-c.spec.ts` |
| 5 | Explorer → Santé & Conseils | Rubrique → `/app/sante-conseils` | Fonctionnel en aperçu | `pwa-lot-c.spec.ts` |
| 6 | Recherche → Fiche | Recherche insensible aux accents, filtres thème/type, état vide, ouverture de la fiche | Fonctionnel en aperçu (contenus de démonstration) | `pwa-lot-c.spec.ts` |
| 7 | Fiche → Lecteur de capsule | Lecteur `/lecture`, progression, retour | Fonctionnel en aperçu | `pwa-lot-c.spec.ts` |
| 8 | Accueil → Campagnes | Ouverture de `/app/campagnes` | Fonctionnel en aperçu | `stabilisation.spec.ts` |
| 9 | Campagne → Fiche | Fiche en panneau. L'inscription est **simulée localement** (« Inscription confirmée (simulation locale) ») | **Incomplet / à corriger** (voir P1-03) | Code `PwaActivitiesView.tsx:161` |
| 10 | Annuaire → ONG | 3 fiches de démonstration **sans page détaillée** ni lien vers une page d'organisation | **Incomplet** | Code `PwaShell.tsx:115-140` |
| 11 | ONG → Contacts | Téléphones « (démo) » affichés en texte, sans action | **Incomplet** | Idem |
| 12 | Accueil → Sira | Interface Sira, portrait officiel, badge « Agent de santé Sira de Care4All ». Aucun message n'est envoyé ni généré | Fonctionnel en aperçu (interface seule) | `stabilisation.spec.ts`, `pwa-lot-b.spec.ts` |
| 13 | Profil → Paramètres | `/app/parametres` affiche « Rubrique en préparation » | **Incomplet** | `pwa-lot-a.spec.ts`, code `PwaShell.tsx:300` |
| 14 | Vitrine → Studio | « Découvrir Care4All Studio » → `/studio` | Fonctionnel | `parcours.spec.ts`, `vitrine-hero.spec.ts` |
| 15 | Studio → Choix du profil | `/studio/inscription` : ONG, Expert, Structure | Fonctionnel | `studio.spec.ts` |
| 16 | Studio → Candidature | 5 étapes validées. La soumission répond « service non connecté » : rien n'est envoyé | **Bloqué (backend)** à la soumission | `parcours.spec.ts` |
| 17 | Studio → Suivi | Privé. Profil « ONG en attente » : étapes fictives | Fonctionnel en aperçu | `apercu-profils.spec.ts` |
| 18 | Espace ONG → Éditeur | `/studio/espace/page` : éditeur complet. L'enregistrement répond « service non connecté » | Fonctionnel en aperçu ; enregistrement **bloqué (backend)** | `espace.spec.ts`, `apercu-profils.spec.ts` |
| 19 | Éditeur → Prévisualisation | Modale mobile / tablette / ordinateur | Fonctionnel en aperçu | `espace.spec.ts` |
| 20 | Déconnexion → Reconnexion | **Aucun bouton de déconnexion dans la PWA.** Celui du Studio est désactivé. Le contrat `POST /auth/deconnexion` existe mais n'est appelé nulle part | **Incomplet** (voir P1-02) | `grep deconnexion src/` |

Résumé :
- 4 parcours fonctionnent sans backend dans la version normale : 1, 2, 14 et 15 (vitrine, onboarding, Studio public).
- 9 sont navigables en mode aperçu : 4 à 8, 12, 17, 18 et 19. Pour le n° 18, l'enregistrement attend NestJS.
- 2 s'arrêtent sur l'absence de NestJS : 3 (connexion) et 16 (soumission de candidature).
- 5 sont incomplets dans l'interface : 9, 10, 11, 13 et 20.
