# PWA Care4All — Audit, carte des parcours et plan des lots A à H

*4 décembre 2026. Référence du chantier « PWA de A à Z ». Ce document complète le rapport d'architecture (§17 et §18) et le cahier des charges technique.*

## 1. Audit de l'existant

### 1.1. Écrans PWA déjà présents

| Écran (route) | Fichier | État | Décision |
|---|---|---|---|
| Onboarding (`/app/onboarding`) | `pwa/PwaEntree.tsx` | 4 écrans, progression, glisser, « Passer » ; visuels génériques | **Lot A** : refonte (textes du cahier, panneaux illustrés, version bureau) |
| Connexion / inscription (`/app/connexion`, `/app/inscription`) | `pwa/PwaEntree.tsx` | Validation, chargement, message honnête ; un seul champ « e-mail ou téléphone », pas de prénom/nom, pas d'affichage du mot de passe | **Lot B** : champs du cahier, mot de passe oublié, session expirée |
| Accueil (`/app`) | `pwa/PwaShell.tsx` (bloc `accueil`) | Recherche locale, raccourcis, capsules et campagnes **de démonstration** | **Lot B** : accueil éditorial (sections à la une, près de vous, Sira, acteurs) |
| Santé & Conseils (`/app/sante-conseils`) | `pwa/PwaLearnView.tsx` | Grille de capsules + lecteur à diapositives ; données de `mockData.ts` ; « audio » annoncé sans audio réel | **Lot C** : bibliothèque éditoriale ; retirer toute mention d'audio inexistant |
| Campagnes & Soins (`/app/campagnes`) | `pwa/PwaActivitiesView.tsx` | Filtres animés, mini-calendrier, inscription **locale** simulée | **Lot D** : vue cartes + calendrier, détail, inscriptions via NestJS |
| Annuaire (`/app/annuaire`) | `pwa/PwaShell.tsx` (bloc `annuaire`) | 3 contacts fictifs étiquetés « Démo » | **Lot E** : annuaire, pages ONG / Expert / Structure (`OrganisationPublicPage` réutilisée) |
| Sira (`/app/sira`) | `pwa/PwaSiraView.tsx` | Aperçu honnête « agent non connecté », composants de confirmation conservés | **Lot F** : écran Sira définitif + contrat d'intégration (moteur du collaborateur) |
| Aide & Protection (`/app/aide`) | `pwa/PwaShell.tsx` (bloc `protection`) | Public, sortie rapide (bouton + Échap ×2) | Conservé ; restylé au Lot H |
| Profil (`/app/profil`) | `pwa/PwaShell.tsx` (bloc `profil`) | Préférences locales sans effet, favoris/inscriptions de démonstration | **Lot G** : profil, favoris, notifications, paramètres |
| Lives & Vidéos, Communauté, Explorer, Paramètres | — | **Absents** | Lot A : routes + navigation + états « en préparation » ; contenus aux lots C, F et G |

### 1.2. Éléments à conserver

- Protection des routes (`RouteProtegee`), mode aperçu développeur, client API `src/api/` et contrats Studio.
- Sortie rapide (`lib/quickExit.ts`), Aide & Protection public.
- `SiraPortrait` (portrait et illustrations officielles), `Care4AllBrand`, `EditorialIllustration`.
- Primitives d'animation (`components/motion/primitives.tsx`), champs et boutons d'envoi (`components/forms/Field.tsx`).
- `OrganisationPublicPage` (page publique ONG validée) : réutilisée dans l'annuaire (Lot E).

### 1.3. Défauts relevés

1. Les données de démonstration (`mockData.ts`) sont mêlées aux écrans (accueil, conseils, campagnes, annuaire, profil). Au fil des lots, elles seront remplacées par des appels NestJS ou par des états vides honnêtes.
2. `PwaShell.tsx` concentre la navigation et 4 écrans : il sera découpé lot par lot (la navigation est extraite dès le lot A).
3. Pas de composants communs pour la recherche, les filtres, les onglets, les états vides ou d'erreur, le hors-ligne ou les squelettes : chaque écran recrée les siens.
4. Pas de service worker : l'application est installable (manifest), mais rien n'est mis en cache (Lot H).

## 2. Carte des parcours

```
Vitrine (/)
 └─ Ouvrir Care4All ─► /app (protégé)
      ├─ session valide ──────────────────────────────► Accueil
      ├─ pas de session, première visite ─► Onboarding (4 écrans, « Passer ») ─► Connexion ⇄ Inscription
      └─ pas de session, onboarding déjà vu ─► Connexion (?suite=<page demandée>)
           └─ connexion réussie (NestJS) ─► page demandée (`suite`)
           └─ session expirée ─► Connexion avec message, destination conservée

Navigation (connecté)
 Mobile : Accueil · Conseils · [Sira] · Explorer · Profil
 Bureau : Accueil · Santé & Conseils · Campagnes & Soins · Lives & Vidéos · Communauté · Annuaire Santé · Sira · Profil · Paramètres
 Toujours accessible : Aide & Protection (public) + Sortie rapide

Accueil ─► Conseils ─► Fiche / Capsule (sources, favoris)
       ─► Campagnes ─► Détail ─► Inscription ─► Confirmation | Liste d'attente ─► Mes participations
       ─► Annuaire ─► Page ONG | Expert | Structure ─► Suivre / Campagnes de l'acteur
       ─► Sira ─► Réponse + sources + cartes (campagnes, acteurs) ─► Action avec confirmation
       ─► Lives ─► Fiche ─► Lecteur (direct réel ou replay)
       ─► Communauté ─► Sujet ─► Commentaire / Signalement
Explorer ─► Conseils | Campagnes | Annuaire | Lives | Communauté
Profil ─► Informations · Localité · Participations · Favoris · Organisations suivies · Notifications · Paramètres · Confidentialité · Aide · Déconnexion
Recherche globale (en-tête) ─► résultats (conseils, campagnes, ONG, experts, structures, lives)
```

**Flux Studio → PWA :**
1. Une ONG approuvée crée une campagne dans Studio ; NestJS enregistre le brouillon.
2. L'ONG la soumet ; un administrateur l'approuve ; elle passe au statut « publiée ».
3. Elle devient visible dans Campagnes & Soins, sur la page de l'ONG, dans la recherche et dans les outils de Sira.
4. Un citoyen s'inscrit : l'inscription apparaît dans « Mes participations » et dans l'espace de l'ONG.

Une seule source de données : aucune copie de la campagne entre Studio et la PWA.

## 3. Références visuelles reçues

Le cahier mentionne six références ; **cinq images** ont été reçues. Elles guident l'esprit, sans copie (marques, illustrations et textes exclus).

| Référence | Ce que l'on retient | Où |
|---|---|---|
| Onboarding à panneau coloré supérieur, illustration généreuse, séparation courbe, badge « Step 03 », bouton rond | Panneau d'illustration en aplat, courbe organique, badge d'étape, bouton rond | Onboarding (Lot A) |
| Agenda à cartes de jours très colorées et grande typographie de date | Cartes de jour colorées, date en grand | Calendrier des campagnes (Lot D) |
| Applications événements et bien-être pastel, formes organiques, titres expressifs, cartes asymétriques | Accès rapides asymétriques, pastilles organiques, titres expressifs | Accueil (Lot B) |
| Menu en larges bandes de couleur | Bandes pleine largeur, une couleur par rubrique | Explorer (Lot C) |
| Application d'apprentissage à cartes « tickets » empilées et classement coloré | Cartes de thèmes empilées, progression colorée | Santé & Conseils (Lot C) |

**Traduction en Direction A :**
- Couleurs : la palette officielle uniquement, sans dégradé. Chaque couleur porte un sens : violet pour Care4All et l'accueil, turquoise pour les campagnes et les soins, rose pour l'aide et le don de sang, orange pour la communauté et l'action, jaune pour les conseils.
- Typographie : Plus Jakarta Sans et DM Sans.

## 4. Visuels nécessaires (à fournir)

| Emplacement | Contenu attendu | Fichier |
|---|---|---|
| Onboarding 1 | Communauté africaine chaleureuse | `public/assets/onboarding/01-bienvenue.webp` |
| Onboarding 2 | Jeune personne découvrant des contenus éducatifs | `public/assets/onboarding/02-apprendre.webp` |
| Onboarding 3 | Campagne communautaire en Afrique de l'Ouest | `public/assets/onboarding/03-agir.webp` |
| Onboarding 4 | Sira (illustration officielle existante) | déjà disponible |
| Explorer, Accueil, Conseils | Une illustration par rubrique | lots B et C |

Format recommandé : WebP 1200 × 1200 px, fond transparent ou plein dans la teinte de l'écran. Tant qu'un fichier manque, une **composition graphique de remplacement** (formes et pictogrammes, sans personnage inventé) s'affiche. Il suffit de déclarer le fichier dans `src/assets-registre.ts`.

## 5. Contrats API NestJS par lot (prévisionnel)

| Lot | Endpoints |
|---|---|
| B | `POST /auth/inscription`, `POST /auth/connexion`, `POST /auth/deconnexion`, `POST /auth/mot-de-passe/oubli`, `GET /moi` (erreur 401 = session expirée) |
| B, C | `GET /public/contenus?une=1`, `GET /public/contenus?theme=&q=`, `GET /public/contenus/:slug` |
| D | `GET /public/campagnes?ville=&categorie=&du=&au=&gratuit=&organisateur=`, `GET /public/campagnes/:id`, `POST /campagnes/:id/inscriptions`, `DELETE /inscriptions/:id`, `GET /moi/inscriptions` |
| E | `GET /public/annuaire?type=&ville=&q=`, `GET /public/organisations/:slug` (déjà typé : `OrganisationPublique`), `POST /organisations/:id/abonnement` |
| F | `POST /sira/conversations`, `POST /sira/conversations/:id/messages` (moteur du collaborateur), `GET /public/lives?statut=`, `GET /communaute/sujets`, `POST /communaute/signalements` |
| G | `GET/PATCH /moi`, `GET /moi/favoris`, `GET /moi/abonnements`, `GET /moi/notifications`, `PATCH /moi/preferences`, `GET /recherche?q=&types=` |

## 6. Plan des lots

| Lot | Contenu | Statut |
|---|---|---|
| **A** | Design system (composants et états), catalogue, navigation mobile et bureau, nouvelles routes, écran de lancement, onboarding illustré | **En cours** |
| B | Connexion, inscription, mot de passe oublié, session expirée ; accueil éditorial | À venir |
| C | Explorer ; Santé & Conseils (bibliothèque, fiches, lecteur de capsules) | À venir |
| D | Campagnes (cartes, calendrier, filtres, détail, inscription, participations) | À venir |
| E | Annuaire ; pages ONG, Expert et Structure | À venir |
| F | Sira (interface définitive), Lives & Vidéos, Communauté | À venir |
| G | Profil, favoris, notifications, recherche globale | À venir |
| H | Responsive, animations, accessibilité, service worker et hors-ligne, tests | À venir |
