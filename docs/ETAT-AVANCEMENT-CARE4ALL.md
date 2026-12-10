# Care4All — État d'avancement

> Audit global du 6 décembre 2026. Chaque ligne a été vérifiée dans le code et, quand c'est indiqué, par un test automatisé.
> **Aucun pourcentage n'est donné** : sans backend, un écran « fini » côté interface ne dit rien de la fonction réelle. Le statut décrit ce qu'un utilisateur peut réellement faire.

Statuts :
- **Terminé et vérifié** : complet pour son périmètre et testé, sans dépendance au backend.
- **Fonctionnel en démonstration** : l'interface marche avec des données fictives ; il faudra brancher NestJS.
- **Partiellement développé** : une partie de l'écran ou du parcours manque.
- **En attente de backend** : l'interface est prête ; l'action finale exige NestJS.
- **Non commencé** · **Bloqué** · **À corriger**.

Colonnes : *Données réelles* = provient d'un serveur. *Backend connecté* = un appel réseau réel existe et aboutit. Aujourd'hui, **aucune ligne n'a de backend connecté** : NestJS n'existe pas.

---

## 1. Site vitrine

| Module | Écran présent | UI fonctionnelle | Données réelles | Backend connecté | Tests | Statut |
|---|---|---|---|---|---|---|
| En-tête, logo, navigation active, menu mobile | Oui | Oui | Sans objet | Sans objet | `vitrine-hero`, `vitrine-lot3` | Terminé et vérifié (symbole provisoire) |
| Hero (photo, bulles animées, 3 actions, installation) | Oui | Oui | Sans objet | Sans objet | `vitrine-hero` (contenu, animations, mouvement réduit, 320–1920 px) | Terminé et vérifié — **en attente de votre validation visuelle** |
| 4 cartes Apprendre / Participer / Trouver de l'aide / Échanger | Oui | Oui (« Échanger » sans lien : communauté en préparation) | Sans objet | Sans objet | `vitrine-hero` | Terminé et vérifié |
| Mission, Sira, Santé & Apprentissage, Campagnes, Studio (05), FAQ, pied de page | Oui | Oui | Textes éditoriaux | Sans objet | `vitrine-sections`, `vitrine-lot3`, `animations` | Terminé et vérifié (visuel 05 provisoire) |
| Campagnes publiées sur la vitrine | Oui | Oui | Non | Non (`GET /public/campagnes`) | `vitrine-sections` | En attente de backend (présente les fonctionnalités) |

## 2. PWA

| Module | Écran présent | UI fonctionnelle | Données réelles | Backend connecté | Tests | Statut |
|---|---|---|---|---|---|---|
| Écran de lancement | Oui | Oui | Sans objet | Sans objet | `pwa-lot-a` | Terminé et vérifié |
| Onboarding (étapes, Passer, reprise, redirection) | Oui | Oui | Sans objet | Sans objet | `pwa-lot-a`, `parcours` | Terminé et vérifié — 3 illustrations officielles manquantes |
| Inscription | Oui | Oui (validation locale) | — | Non (`POST /auth/inscription`) | `pwa-lot-a` | En attente de backend |
| Connexion (`suite`, session expirée) | Oui | Oui | — | Non (`POST /auth/connexion`) | `pwa-lot-a`, `parcours` | En attente de backend |
| Mot de passe oublié | Oui | Oui | — | Non | `pwa-lot-a` | En attente de backend |
| Déconnexion | **Non** | — | — | Contrat seulement | Aucun | **Partiellement développé** (P1-02) |
| Protection des routes | Oui | Oui | — | `GET /moi` prévu | `parcours`, `securite-apercu`, `routing.test` | Terminé et vérifié côté frontend |
| Accueil (en-tête, recherche, accès rapides, campagnes, organisations, Sira, contenus) | Oui | Oui | Non | Non (`/public/contenus`, `/public/campagnes`, `/public/annuaire`) | `pwa-lot-b`, `stabilisation` | Fonctionnel en démonstration (aperçu) ; vide en version publiée |
| Notifications | Non | — | — | Pas de contrat | Aucun | Non commencé |
| Explorer (5 rubriques colorées) | Oui | Oui | Sans objet | Sans objet | `pwa-lot-a`, `pwa-lot-c` | Terminé et vérifié |
| Santé & Conseils — bibliothèque, recherche, filtres | Oui | Oui | Non | Non (`GET /public/contenus`) | `pwa-lot-c` | Fonctionnel en démonstration (aperçu seulement) |
| Santé & Conseils — fiche, sources, avertissement | Oui | Oui | Non | Non | `pwa-lot-c` | Fonctionnel en démonstration |
| Lecteur de capsule | Oui | Oui | Non | Non | `pwa-lot-c` | Fonctionnel en démonstration |
| Favoris | Oui (bouton) | Message honnête, rien n'est enregistré | — | Non (`/moi/favoris/contenus`) | `pwa-lot-c` | En attente de backend |
| Campagnes & Soins — liste, filtres, fiche | Oui | Oui | **Non : `SIMULATED_ACTIVITIES` codé en dur, aussi en version publiée** | Non | `stabilisation` | **À corriger** (P1-01) |
| Campagnes — inscription / participations | Oui | « Inscription confirmée (simulation locale) » | Non | Non | Aucun | **À corriger** (P1-03 : inscription simulée) |
| Calendrier des campagnes | Non | — | — | — | — | Non commencé |
| Annuaire — ONG, experts, structures | Oui (3 fiches) | Lecture seule | **Non : contacts « [Démo] » codés en dur** | Non | `pwa-lot-b` (navigation) | **À corriger** (P1-01) |
| Pages publiques d'organisations (depuis l'annuaire) | Composant présent (Studio) | Non relié à l'annuaire | Non | Non (`/public/organisations/:slug`) | `espace` (aperçu Studio) | Partiellement développé |
| Sira — interface, portrait officiel, état « non connecté » | Oui | Oui (aucune réponse générée) | — | Non (pas de contrat) | `pwa-lot-b`, `stabilisation` | En attente de backend + équipe IA |
| Lives & Vidéos | Rubrique « en préparation » | — | — | — | `pwa-lot-a` | Non commencé |
| Communauté (publications, réactions, commentaires, signalements) | Rubrique « en préparation » | — | — | — | `pwa-lot-a` | Non commencé |
| Profil — préférences, favoris, inscriptions | Oui | Préférences **locales de démonstration**, favori « Don de sang volontaire » **pré-rempli**, « Suppression de compte (démo) » | Non | Non | `stabilisation` | **À corriger** (P1-01) |
| Profil — ONG suivies, notifications | Non | — | — | — | — | Non commencé |
| Paramètres | Rubrique « en préparation » | — | — | — | `pwa-lot-a` | Non commencé |
| Aide & Protection, sortie rapide | Oui (public) | Oui (Échap ×2) | Textes | Sans objet | `stabilisation` | Fonctionnel — destination de sortie à valider (D8) |
| Mode hors ligne / service worker | Non | — | — | — | — | Non commencé (manifest présent) |
| Manifest et icônes | Oui | `start_url /app`, 4 icônes dont 2 maskable | — | — | `vitrine-lot3` + contrôle manuel | Terminé et vérifié |

## 3. Care4All Studio

| Module | Écran présent | UI fonctionnelle | Données réelles | Backend connecté | Tests | Statut |
|---|---|---|---|---|---|---|
| Présentation `/studio` | Oui | Oui | Sans objet | Sans objet | `studio`, `parcours` | Terminé et vérifié (visuels provisoires) |
| Choix du profil | Oui | Oui | Sans objet | Sans objet | `studio` | Terminé et vérifié |
| Candidatures ONG / Expert / Structure (5 étapes) | Oui | Oui (validation par étape) | — | **Aucun contrat d'API : `appelCandidatureStudio` échoue toujours** | `parcours`, `studio` | En attente de backend (P1-05) |
| Connexion Studio | Oui | Oui | — | **Aucun contrat d'API : `appelConnexionStudio` échoue toujours** | `parcours` | En attente de backend (P1-05) |
| Suivi de candidature | Oui | Oui (étapes fictives en aperçu) | Non | Non | `apercu-profils` | Fonctionnel en démonstration |
| Tableau de bord de l'espace | Oui | Oui | Non | Non (`GET /studio/moi`) | `espace`, `apercu-profils` | Fonctionnel en démonstration — erreurs non gérées (P1-04) |
| Éditeur de page publique | Oui | Oui | Non | Non (`PUT /studio/organisations/:id/page`) | `espace` | En attente de backend |
| Prévisualisation mobile / tablette / ordinateur | Oui | Oui | Non | Sans objet | `espace` | Fonctionnel en démonstration |
| Campagnes, Publications, Lives, Équipe, Inscriptions, Galerie, Notifications, Paramètres | Écran « Module en préparation » | — | — | — | `espace` | Non commencé |
| Déconnexion Studio | Bouton désactivé | — | — | — | — | Partiellement développé (P1-02) |

## 4. Administration, mode aperçu et intégrations

| Module | Écran présent | UI fonctionnelle | Données réelles | Backend connecté | Tests | Statut |
|---|---|---|---|---|---|---|
| Prototype de modération (`/apercu/moderation`) | Oui (aperçu seulement) | Oui, données 100 % fictives | Non | Non | `apercu-profils` | Fonctionnel en démonstration (maquette) |
| Administration réelle (domaine séparé, MFA) | Non | — | — | — | — | Non commencé |
| Mode aperçu et profils fictifs | Oui | Oui | Fictives par définition | Jamais | `apercu-profils`, `securite-apercu`, `profils.test`, `verifier:public` | Terminé et vérifié |
| Catalogue du design system (`/catalogue`) | Oui (aperçu) | Oui | — | — | `pwa-lot-a`, `securite-apercu` | Terminé et vérifié |
| Backend NestJS | **Non** | — | — | — | — | Non commencé |
| PostgreSQL | **Non** | — | — | — | — | Non commencé |
| Sira (agent IA) | Dépôt séparé `D:\Sira_agent` (Python + Gemini, non modifié) | Bibliothèque Python, sans API HTTP | Listes statiques dans `config.py` | Non relié à Care4All | `tests/test_sira.py` (non exécuté : projet des collaborateurs) | Bloqué : contrat d'intégration à définir (D5) |
| WhatsApp | Aucun code trouvé | — | — | — | — | Non commencé |

---

## 5. Fonctionnalités réelles et simulées

**Réellement fonctionnelles sans backend** (version publiée) :
- La vitrine complète.
- Le Studio public : présentation, choix du profil, candidature jusqu'à l'envoi.
- L'onboarding, Explorer et Aide & Protection avec la sortie rapide.
- La validation des formulaires et la protection des routes.

**Simulées en mode aperçu uniquement** (absentes de la version publiée, vérifié par `verifier:public`) :
- Les sessions et profils fictifs.
- Les contenus Santé & Conseils, l'accueil PWA et les organisations Studio.
- Le suivi de candidature et la modération.

**Simulées aussi dans la version publiée** (à corriger, derrière des routes privées aujourd'hui inaccessibles sans backend) :
- Les activités de Campagnes et leur « inscription confirmée (simulation locale) ».
- Les 3 contacts de l'Annuaire.
- Les préférences du Profil, un favori pré-rempli et la « Suppression de compte (démo) ».

## 6. Dépendances principales

| Fonction | Dépend de |
|---|---|
| Connexion, inscription, déconnexion, session | NestJS Auth (N1) |
| Contenus, favoris | NestJS N2 + circuit de relecture médicale (D7) |
| Campagnes, annuaire, pages d'organisations | NestJS N2 / N3 |
| Candidature et espace Studio | NestJS N3 + stockage des pièces + modération |
| Sira | Contrat avec l'équipe IA (D5) + NestJS |
| WhatsApp | Sira + fournisseur (D6) |
| Illustrations définitives | Fourniture des visuels (D9) |
