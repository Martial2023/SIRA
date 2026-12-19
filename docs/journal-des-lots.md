# Journal des lots — Care4All

Référence : `docs/rapport-architecture-care4all.md` (v2, §17.8).

---

## Lot 1 — Sauvegarde (01/12/2026)

- Sauvegarde complète : `D:\Care4All-SAUVEGARDE` (7 657 fichiers, `diff -rq` : identique à l'original).
- Pas de dépôt Git local ; push et intégration au dépôt commun assurés par le porteur du projet.
- Aucun fichier de secret ni module Sira / WhatsApp de collaborateur présent dans le dossier.

## Lot 2 — Stabilisation et fonctions sensibles (01/12/2026)

### Corrections

| # | Problème | Correction | Fichiers |
|---|---|---|---|
| 1 | Écran blanc au démarrage, 6 erreurs TypeScript | Import Motion complété ; code mort retiré | `App.tsx`, `VitrineView.tsx` |
| 2 | Pas d'URL ; « Retour » faisait quitter le site | Écrans reliés à des URL (cible §17.5) ; `useBackOr` revient à l'écran précédent ou à un parent, jamais hors du site ; URL inconnue → vitrine | `routing.ts` (nouveau), `App.tsx`, `PwaShell.tsx`, `PwaSiraView.tsx`, `PwaActivitiesView.tsx`, `StudioView.tsx` |
| 3 | **PWA comprimée à ~230 px sur mobile** (non détecté par l'audit) | Grille explicite à une colonne sur mobile | `PwaShell.tsx` |
| 4 | Navigation mobile masquant le bas des pages | Espace réservé = hauteur de la barre + zone sûre | `PwaShell.tsx` |
| 5 | Bug de saisie Spécialité (« (6 ans) » ajouté à chaque frappe) | Deux champs distincts, labels associés | `StudioView.tsx` |
| 6 | Sira : réponses par mots-clés (sextorsion → collecte de sang…) | Plus aucune réponse générée ; aperçu étiqueté « Agent non connecté » ; orientation vers les rubriques ; faux micro et faux audio retirés ; composants de confirmation conservés pour l'intégration | `PwaSiraView.tsx` |
| 7 | Sortie rapide peu discrète (faux écran météo, bouton « Revenir à Care4All ») | `location.replace` vers une page neutre, titre neutralisé, écran masqué ; raccourci Échap ×2 ; conseil sur l'historique | `lib/quickExit.ts` (nouveau), `PwaShell.tsx` |
| 8 | Admin et banc typographique dans l'application publique | Retirés du bundle (fichiers conservés) ; barre de démonstration supprimée | `App.tsx` |
| 9 | Vitrine → aperçus des dashboards ONG / Structure / Opportunités | Redirigés vers la présentation Studio | `VitrineView.tsx` |
| 10 | Numéro « 138 » non vérifié affiché | Remplacé par un message neutre en attente des contacts vérifiés | `PwaShell.tsx` |

### Outillage ajouté

- Scripts : `npm run typecheck`, `npm test` (Vitest), `npm run test:e2e` (Playwright, Chrome installé, build neuf à chaque exécution).
- Dépendances de développement : `vitest@4.1.12`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@playwright/test` — `npm audit` : 0 vulnérabilité.
- `.gitignore`.

### Résultats

- `tsc -b` : 0 erreur (6 avant).
- Vitest : 17/17.
- Playwright : 31/31 — démarrage sans erreur sur 9 pages, URL, retour, sortie rapide, aucun débordement aux 8 largeurs (320 → 1920 px), contenu pleine largeur et navigation mobile non masquante (320 → 768 px).
- Bundle : 547 → 521 Ko (156 Ko gzip) — l'optimisation est prévue au Lot 3.

### ⚠️ Note d'environnement

Sous Windows, lancer Vitest depuis `D:\Care4All` (lettre majuscule). Depuis `d:\Care4All` (minuscule, cas de VS Code), Vitest charge deux fois ses modules et échoue avec « failed to find the current suite » — sans lien avec le code.

### Toujours simulé à l'issue du lot

Authentification (aucune), inscriptions aux campagnes (état local), favoris et préférences du profil (état local, certaines sans effet), campagnes / contenus / annuaire (données fictives de `mockData.ts`), aperçus de dashboards Studio (publics, sans contrôle d'accès), stepper Expert (aucune soumission), « audio » des capsules, onboarding (3 écrans au lieu de 4).

## Lot 3 — Nettoyage, Direction A et vitrine (01/12/2026)

Sauvegarde `D:\Care4All-SAUVEGARDE` vérifiée avant de commencer (7 657 fichiers).

### Directions B et C supprimées

- `src/theme/directions.ts` (A, B, C + 9 polices candidates) et `src/components/TypographyLab.tsx` (comparateur) supprimés. Ils restent dans la sauvegarde.
- Types `DirectionId` / `DirectionConfig` et espaces `typography` / `admin` retirés de `types/care4all.ts`.
- Prop `direction` retirée de tous les composants. Ils importent le thème unique `src/theme/theme.ts`. Les 36 conditions `direction.id === 'B' | 'C'` sont résolues sur la branche A.
- Tokens : palette officielle dans `theme.ts`, et les mêmes valeurs dans le bloc `@theme` de `index.css` (utilitaires Tailwind `bg-cream`, `text-ink`…). Les anciens violets, turquoises et roses Tailwind ont été remplacés.
- Règle de contraste appliquée : 37 textes turquoise, rose ou orange passent en `ink`. Les icônes gardent leur couleur. Les boutons turquoise et jaune ont un texte `ink`.
- Polices : seulement Plus Jakarta Sans et DM Sans (9 familles auparavant).

### Vitrine

- En-tête : badge « Bénin & Afrique » retiré ; nouveau composant `components/brand/Care4AllBrand.tsx` (symbole + nom en HTML, tailles sm, md, lg, version sombre). Il est utilisé dans l'en-tête, le pied de page et la barre latérale de la PWA. L'en-tête devient plus compact et prend une ombre au défilement.
- **Symbole provisoire** : `public/assets/brand/care4all-symbole.png` est un simple recadrage de la partie graphique du logo actuel, sans retouche. Pour intégrer le symbole officiel, il suffit de remplacer ce fichier. Le logo d'origine est conservé.
- Hero : badges « Direction A — Premium HealthTech » et « Accès libre sans inscription » retirés ; badge unique « Santé communautaire pour tous ». « Découvrir Sira » mène à `#sira`. La carte « Parler » est remplacée par « Rencontrez Sira, l'agent IA de Care4All » avec un lien « En savoir plus » vers `#sira`.
- Section Sira refaite : illustration officielle, trois fonctions (Comprendre, Orienter, Accompagner) et la mention « Sira est en cours d'intégration ». Le libellé « Relais WhatsApp connecté » devient « Sira sur WhatsApp — En préparation ».
- Pied de page : la mention « Prototype Phase 1 (Direction A — Premium HealthTech) » est retirée.

### Animations

`components/motion/primitives.tsx` regroupe les éléments communs : `Reveal`, `Stagger`, `pressable`, `liftable`. Les animations n'utilisent que transform et opacity, et `prefers-reduced-motion` est respecté via `MotionConfig`. Le titre du Hero n'est jamais transparent (déplacement seulement), et il n'y a plus d'animation de route au premier affichage. Le menu mobile est animé et se ferme avec Échap.

### Images et PWA

- Icônes PWA carrées dans `public/icons/` : 192 et 512, versions maskable, apple-touch-icon et favicons. Le manifest est corrigé (`start_url: /app`, nouvelles couleurs, icônes).
- Images de Sira converties en WebP : 358 Ko → 23 Ko (portrait), 68 Ko → 24 Ko (illustration). Les JPEG d'origine sont conservés.

### Autres

- Double bouton « Retour » corrigé sur Sira et Activités en mobile.
- Pastille verte « Sira disponible » retirée des portraits, car elle était trompeuse.

### Résultats

- `tsc -b` : 0 erreur. Vitest : 17/17. Playwright : 51/51 (20 nouveaux tests `e2e/vitrine-lot3.spec.ts`).
- Deux tests du Lot 2 ont été fiabilisés : le test de masquage attend maintenant les polices web (`document.fonts.ready`) et défile de façon instantanée, et le délai par test passe à 60 s. Sans ces corrections, le test de masquage échouait par intermittence, et l'un des tests à 9 pages échouait par délai dépassé.
- Bundle JS : 531 Ko (160 Ko gzip). CSS : 33 Ko.

## Lot 4 — Lisibilité, animations réelles et parcours d'accès (01/12/2026)

### Animations : cause du problème « animations absentes »

`AnimatePresence initial={false}` (ajouté au Lot 3 dans `App.tsx`) bloquait l'état initial de **tous** les composants Motion de la page. Les éléments apparaissaient donc directement, sans animation. Le blocage est retiré et le piège est documenté dans le code.

Vérification dans Chrome, en enregistrant chaque image :
- les mots du titre passent de l'opacité 0 à 1 et remontent de 18 px, en cascade ;
- les sections partent de l'opacité 0 avant le défilement et arrivent à 1 après ;
- les cartes se soulèvent de 6 px au survol.

Ces vérifications sont automatisées dans `e2e/animations.spec.ts`, qui couvre aussi `prefers-reduced-motion` (aucun déplacement).

### Vitrine

- Le Hero apparaît en cascade (badge, titre mot par mot, sous-titre, boutons). L'illustration se construit pièce par pièce (`EditorialIllustration animated`).
- Sections : révélations plus marquées (32 px, 0,6 s) et cartes en cascade.
- Survol : les icônes des cartes s'animent ; flèches et pression sur les boutons.
- FAQ : chevron et contenu animés.
- En-tête : la marque se réduit au défilement.
- Badges harmonisés : 13 px sur mobile et 14 px à partir de 640 px, hauteur d'environ 30 px, bordure. Plus aucun texte de 10 ou 11 px (sauf les libellés de la barre de navigation mobile).
- Liens : « Découvrir Care4All Studio » mène à `/studio` ; « Rejoindre Studio » à `/studio/inscription` ; « Accéder à Sira » à `/app/sira`, via l'authentification.

### Parcours d'accès (aucune connexion simulée)

- `src/lib/auth.ts` : la session est toujours « anonyme » dans la version publique. Les appels au service attendent puis échouent avec `ServiceNonConnecteError` : rien n'est envoyé. La page de retour après connexion est contrôlée, pour empêcher toute redirection vers un autre site.
- PWA : `/app/onboarding` (4 écrans, glisser possible, « Passer », progression animée), puis `/app/connexion` ou `/app/inscription` (validation animée, chargement, message honnête). Tous les écrans `/app/*` exigent une session, sauf **`/app/aide`, qui reste public**.
- Studio :
  - `/studio` : présentation publique ;
  - `/studio/inscription[/ong|/expert|/structure]` : 5 étapes interactives (Profil, Compte, Dossier, Justificatifs, Soumission) plus 3 étapes verrouillées côté serveur ;
  - `/studio/connexion` ;
  - `/studio/suivi` et `/studio/espace/*` : protégés.
  - L'ancien `/studio/apercu/*` n'existe plus.
- Mode aperçu développeur (`npm run dev:apercu`, `npm run build:apercu`) : écrans protégés visibles avec une bannière permanente. Ce mode n'est jamais utilisé par `npm run build`.
- Espaces chargés à la demande : écran de chargement réel. Le fichier JS principal passe de 531 à 469 Ko.

### Correction CSS importante

`* { max-width: 100% }` et les tailles tactiles minimales étaient écrits hors couche CSS. Ils annulaient donc toutes les classes `max-w-*` et `min-h-*` de Tailwind : contenus étirés sur toute la largeur en desktop, cases à cocher de 44 px. Ces règles sont déplacées dans `@layer base`, avec un test de non-régression.

### Résultats

- `tsc -b` : 0 erreur. Vitest : 19/19.
- Playwright : 79/79, sur 2 versions : la version publique (vitrine, parcours, animations, responsive) et la version aperçu (tests de stabilisation des écrans PWA).

## Lot Studio 1 — Landing fidèle à la maquette, espace ONG, éditeur de page (02/12/2026)

### Livré

- **`/studio`** (public), `components/studio/StudioLanding.tsx` et `StudioHeader.tsx` : en-tête de la maquette (logo + pastille « Studio », Accueil, Studio, Profils, Fonctionnement, Avantages, FAQ, Se connecter, Rejoindre Studio) et menu mobile animé. Contenu de la page :
  - Hero : photographie des trois profils, étiquettes HTML positionnées en % de l'image ;
  - bandeau des atouts ; « Pourquoi devenir partenaire ? » ; profils (vers `/studio/inscription/{ong|expert|structure}`) ; 5 étapes ; FAQ ; appel final ; carte « Une question ? ».
- **`/studio/espace`** (protégé) : en-tête (organisation, notifications, menu du membre), barre latérale avec indicateur animé, tiroir mobile.
  - Accueil (maquette mobile) : bannière, carte « Votre page publique » (Modifier ma page, Prévisualiser), 4 modules (campagnes, publications, lives, équipe) et 4 liens secondaires.
  - Modules `/studio/espace/{campagnes|publications|lives|equipe|inscriptions|galerie|notifications|parametres}` : pages « Module en préparation ».
- **`/studio/espace/page`** : éditeur à onglets (Identité, Présentation, Localisation, Contacts, Galerie) avec aperçu en direct mobile/ordinateur (bascule animée). Enregistrer et Soumettre appellent l'API et affichent un message honnête.
- **`OrganisationPublicPage`** : page publique réutilisable, prévue pour la PWA. Badge « Vérifiée » uniquement si `verifiee` vaut vrai (backend) ; états vides explicites.
- **Contrats NestJS** : `src/api/studio/contrats.ts` (DTO, statuts, cycle brouillon → soumis → approuvé → publié, endpoints), `src/api/studio/client.ts`, `src/api/http.ts`. `VITE_API_URL` n'est pas défini : aucune réponse n'est inventée.
- **`RouteProtegee`** (`src/components/RouteProtegee.tsx`) : protection placée autour des transitions animées.
- Les anciennes routes `/studio/espace/{ong,expert,structure,opportunites}` sont supprimées. `StudioView.tsx` (anciens aperçus) n'est plus routé.

### Visuels provisoires

Les photographies et le bâtiment du dashboard sont **extraits de la maquette** (basse résolution, agrandis ×2). Voir `public/assets/studio/LISEZMOI.md`. Pour passer en HD, il suffit de déposer les originaux sous le même nom.

### Tests

- `tsc -b` : 0 erreur. Vitest : 20/20.
- Playwright : 109/109. Nouveaux fichiers : `e2e/studio.spec.ts` (version publique) et `e2e/espace.spec.ts` (version aperçu).
- Une régression a été trouvée et corrigée pendant le lot : la protection de route, placée dans l'écran animé, se relançait pendant l'animation de sortie.

## Lot Studio 1 bis — Fidélité, éditeur, nettoyage, documentation (03/12/2026)

### Fidélité à la maquette (sans refonte)

- **Densité à 1440 px** : conteneur de la maquette (86rem, marges ≈ 64 px), titres latéraux à l'échelle (26 px), espacements resserrés. Page complète : 2 509 → 2 212 px, FAQ comprise.
- **Hero** : coupures du titre identiques à la maquette ; photo proportionnée selon la largeur (50 vw à 1024 px, 56 vw à partir de 1280 px) sans chevaucher le texte.
- **« Comment ça fonctionne ? »** sur deux lignes à 1440 px (vérifié par un test).
- **Étiquettes du Hero sur mobile** : sous 640 px, la photo est cadrée sur sa partie haute et les étiquettes (13 px) se posent dessous. Au-delà, elles restent dans la photo comme sur la maquette.
- **Images** : emplacements à proportions fixes (Hero 845:370, profils 140:139, 142:139 et 192:103, bâtiment 564:480). Un original HD de même nom et même proportion se place sans modifier le CSS (vérifié par un test).

### Éditeur et aperçu

- Indicateur permanent « Brouillon non enregistré » dès la première saisie, toujours affiché après un échec d'enregistrement, et avertissement avant de quitter la page.
- Aperçu en direct marqué « données non enregistrées » ; note équivalente dans la fenêtre d'aperçu.
- Validation des contacts (e-mail, téléphone, liens en https). Champs requis contrôlés avant la soumission, avec ouverture de l'onglet concerné.
- Correctifs : sur mobile, la barre d'onglets forçait la largeur de la carte (contenu coupé à 390 px) ; dans l'aperçu « Ordinateur », le nom de l'organisation passait sous la bannière.

### Nettoyage

- `StudioView.tsx`, son test et `AuthContext.tsx` (connexions de démonstration attribuant des profils « approuvés ») ne sont plus importés nulle part : ils ont été retirés, ainsi que les types `PwaDemoUser` et `StudioSessionUser`.
- Copies identiques (vérifiées par comparaison) dans `D:\Care4All-SAUVEGARDE\archives\2026-12-03-nettoyage-studio\`, avec un LISEZMOI. Ils restent aussi dans le premier commit Git.

### Documentation

- `rapport-architecture-care4all.md` v3 : NestJS + PostgreSQL et API commune dans les §8, 10, 12, 13 et 17.8 ; nouvelle **§18** (décision, historique de l'ancienne recommandation Django, conséquences, points ouverts).
- Nouveaux documents : `docs/cahier-des-charges-technique.md` et `docs/DEVELOPPEMENT.md`.

### Tests

- `tsc -b` : 0 erreur. Vitest : 19/19 (le test de `StudioView` a été retiré avec le composant).
- Playwright : 112/112.
- Nouveau contrôle `e2e/outils.ts` : il détecte le contenu coupé par `overflow-x: clip`, que `scrollWidth` ne voit pas (vérifié avec un débordement simulé). Il s'applique à la vitrine, à la PWA, à Studio et à l'espace ONG aux 8 largeurs.

## Vitrine — amélioration des sections 03, 04, partenaires et 05 (04/12/2026)

- **Badges numérotés 01 à 06** : composant `SectionBadge` et style `badgeSection` (14 px gras, numéro en extra-gras, bordure renforcée), toujours bien plus petits que les titres.
- **Titres de section** : classe `.titre-section` (30 px sur mobile, environ 40 px sur tablette, 48 px sur bureau), césure française et lignes équilibrées.
- **Cause CSS corrigée** : 7 grilles n'avaient pas de colonnes définies sur mobile (`grid lg:grid-cols-12`, dont celle de la section Studio). La colonne implicite pouvait prendre la largeur minimale de son contenu et dépasser l'écran ; elles ont maintenant `grid-cols-1` (colonne rétrécissable). Aucun contenu n'est masqué par `overflow: hidden`.
- **03** : « Apprendre et comprendre sa santé, sans tabou. » ; 4 cartes de thèmes, dont « Autres contenus prévus » ; mention « en cours de préparation » ; bouton « Découvrir les conseils ». Plus de durées ni de diapositives fictives.
- **04** : « Des initiatives de santé plus proches de vous. » ; 4 catégories (dépistage, sensibilisation, don de sang, consultations gratuites ou à tarif réduit) ; bouton « Découvrir les campagnes ». Les campagnes datées de démonstration sont retirées. Les vraies campagnes publiées viendront de NestJS (`src/api/campagnes.ts`, `GET /public/campagnes?statut=publie`) et remplaceront automatiquement les cartes de présentation.
- **Partenaires** : les noms fictifs sont remplacés par les 3 catégories d'acteurs, avec la mention « Les premiers partenaires seront présentés ici après vérification ».
- **05** : « Un espace pour les acteurs qui font avancer la santé. » et nouveau sous-titre. Les 3 catégories et un bouton unique « Découvrir Care4All Studio » mènent tous à `/studio`.
- **Tests** : nouveau fichier `e2e/vitrine-sections.spec.ts` (contenus, liens, absence de contenu fictif, badges, tailles de titres aux 8 largeurs, texte hors écran, y compris avec le texte agrandi à 130 %). Le test d'animation du Hero attend désormais la fin de l'animation, au lieu d'un délai fixe qui échouait par moments.
- **Résultats** : `tsc -b` 0 erreur ; Vitest 19/19 ; Playwright 125/125.

## PWA — Lot A : design system, navigation, onboarding (04/12/2026)

- **Audit et carte des parcours** : `docs/pwa-audit-et-parcours.md` (écrans existants et décisions, parcours de A à Z, flux Studio → PWA, analyse des références, visuels à fournir, endpoints NestJS par lot, plan A à H).
- **Design system** (`src/components/ui/`) : Bouton et BoutonIcone (6 variantes, 3 tailles, désactivé, chargement), Badge, Carte et CarteIllustree, BarreRecherche, PucesFiltre, Onglets (navigation clavier), Accordeon, Modale (focus piégé, Échap, retour du focus, feuille sur mobile), toasts (le succès n'est affiché qu'après confirmation réelle), EtatVide, EtatErreur, BandeauHorsLigne, squelettes, Illustration et CompositionPictos (remplacement sans personnage inventé).
- **Catalogue** `/catalogue` : mode aperçu uniquement.
- **Système de couleurs** (`theme/rubriques.ts`) : violet pour Care4All, jaune pour Comprendre, turquoise pour Se soigner, orange pour Participer, rose pour Se protéger, neutre pour Personnel.
- **Navigation** (`pwa/PwaNavigation.tsx`) :
  - barre mobile flottante à 5 entrées (Accueil, Conseils, Sira au centre, Explorer, Profil), zones sûres respectées ;
  - barre latérale à 9 rubriques groupées, avec Aide & Protection et Sortie rapide toujours visibles ;
  - en-tête mobile avec retour, aide et sortie rapide.
- **Nouvelles routes** `/app/explorer`, `/app/lives`, `/app/communaute`, `/app/parametres` : état « Rubrique en préparation ».
- **Onboarding** : les 4 écrans du cahier ; panneau coloré par famille, séparation courbe, badge d'étape, bouton rond ; glisser, flèches du clavier, reprise de l'étape dans la session ; version bureau en deux colonnes ; illustration officielle de Sira pour l'écran 4. Les écrans 1 à 3 attendent leurs illustrations (`src/assets-registre.ts`).
- **Écran de lancement** : « La santé plus proche de chacun », affiché seulement pendant le chargement réel.
- **Résultats** : `tsc -b` 0 erreur ; Vitest 19/19 ; Playwright 144/144. Correction après captures : marque sur pastille blanche dans l'onboarding (le « 4 » turquoise était invisible sur le panneau turquoise).

## PWA — Lot B : authentification et accueil éditorial (05/12/2026)

- **API d'authentification** (`src/api/auth.ts`) : inscription, connexion, déconnexion, mot de passe oublié, `GET /moi`. Messages d'erreur distincts : service non connecté, réseau, identifiants incorrects, e-mail non vérifié, compte existant, trop de tentatives, erreur serveur (testés).
- **Session** (`src/lib/session.tsx`) : vérifiée auprès de NestJS à l'ouverture (états vérification, connecté, expirée, anonyme, aperçu). L'écran de lancement s'affiche pendant la vérification ; une session expirée mène à la connexion avec un message, la destination étant conservée. Aucune session n'est simulée.
- **Connexion** : e-mail, mot de passe avec bouton afficher / masquer, lien « Mot de passe oublié ? », message de session expirée.
- **Inscription** : prénom, nom, e-mail, mot de passe robuste et confirmation, deux consentements distincts (conditions, confidentialité). Documents ouverts dans une fenêtre sans perdre la saisie. Écran « Vérifiez votre adresse e-mail » après une création réelle. Aucune donnée de santé demandée.
- **Mot de passe oublié** (`/app/mot-de-passe-oublie`) : réponse identique que l'adresse existe ou non.
- **Accueil éditorial** (`pwa/PwaAccueil.tsx`) :
  - salutation (prénom réel uniquement), notifications (aucune notification inventée), avatar, recherche ;
  - Hero violet et jaune ; accès rapides asymétriques ;
  - À la une ; Près de vous (localité choisie, aucune géolocalisation automatique) ; carte Sira ; initiatives à venir en cartes de jour colorées ; À découvrir ; acteurs de santé.
- **Données** (`src/api/pwa.ts`, `useDonnees`) : API NestJS d'abord. Sinon, données de démonstration marquées « Démonstration » en mode aperçu uniquement (`src/data/demo-pwa.ts`, acteurs génériques « … exemple »), et états vides en version publique.
- **Design system** : les visuels des cartes illustrées se placent en bas à gauche (ils recouvraient les titres sur mobile) ; la consigne d'un champ disparaît quand une erreur s'affiche.
- **Tests** : Vitest 25/25 (6 nouveaux sur les erreurs d'authentification). Nouveau fichier `e2e/pwa-lot-b.spec.ts` ; tests d'authentification réécrits. Délai des vérifications Playwright porté à 10 s (chargement à la demande sous charge).

## PWA — Lot C : Explorer et Santé & Conseils (05/12/2026)

- **Explorer** (`pwa/PwaExplorer.tsx`) :
  - 5 rubriques en « tickets » colorés qui se chevauchent sur mobile, et en grille éditoriale asymétrique sur ordinateur (Santé & Conseils en grande carte) ;
  - couleurs des familles ; illustrations originales par rubrique (`IllustrationsRubriques.tsx`, sans personnage), entrée en cascade et réaction au survol ;
  - Lives et Communauté marqués « En préparation ».
- **Contrats NestJS** (`src/api/contenus.ts`) : liste filtrée des contenus publiés (`q`, `theme`, `type`), fiche par slug, favoris (`/moi/favoris/contenus`). Champ `relecture` : un contenu n'est présenté comme relu que si le serveur le dit. Thèmes et teintes dans `theme/themes-sante.ts`.
- **Bibliothèque** (`/app/sante-conseils`) :
  - recherche fonctionnelle (insensible aux accents, mots-clés, tous les mots exigés), tuiles de thèmes, onglets de type, compteur annoncé aux lecteurs d'écran ;
  - cartes illustrées, états vide, d'erreur et de chargement.
- **Fiche** (`/app/sante-conseils/:slug`) : en-tête illustré, type, durée, date de mise à jour, relecture ou avertissement de démonstration, sections d'article ou programme de la capsule, sources, mention « ne remplace pas un avis médical », contenus du même thème, état introuvable.
- **Lecteur de capsules** (`…/:slug/lecture`) :
  - plein écran façon stories : barres de progression, boutons Précédent / Suivant, flèches du clavier, zones tactiles, balayage ;
  - sources dans une fenêtre, écran de fin (Relire, Retour à la bibliothèque) ;
  - pas de défilement automatique.
- **Favoris** : l'état ne change qu'après confirmation du serveur ; sinon un message honnête s'affiche (rien n'est enregistré).
- **Démonstration** (`src/data/demo-contenus.ts`) : 9 contenus sur 8 thèmes, mode aperçu uniquement, sans relecture, sources « à confirmer », signalés comme non relus partout.
- **Défaut corrigé** : un appui sur Échap pour fermer la fenêtre des sources fermait aussi le lecteur. La modale marque maintenant la touche comme traitée.
- **Nettoyage** : `PwaLearnView.tsx` remplacé, archivé dans `D:\Care4All-SAUVEGARDE\archives\2026-12-05-lot-c\`.
- **Tests** : Vitest 31/31 (recherche, filtres, requêtes, routes). Playwright 173/173 sur la suite complète. Après la retouche d'Explorer sur mobile, les tests des Lots C et A (25/25) ont été relancés.

## Vitrine — finition des sections 03, 04 et 05 (06/12/2026)

- **03 Santé & apprentissage** : grand bouton « Découvrir les conseils » retiré. Badge, titre, description et 4 cartes inchangés. Aucune illustration officielle par thème n'existe encore : les pictogrammes actuels sont conservés.
- **04 Campagnes & activités** : grand bouton « Découvrir les campagnes » retiré. Les 4 catégories, la note sur les campagnes publiées et les blocs Don de sang / Prévention VBG sont inchangés ; aucune campagne fictive.
- **05 Care4All Studio** : l'illustration abstraite du cadre est remplacée par une photographie des trois acteurs de santé (ONG, expert, structure sanitaire). **Visuel provisoire** : `public/assets/studio/hero-equipe.webp` (extrait de la maquette Studio), en attendant le visuel définitif. Tout est réglé par la constante `VISUEL_STUDIO` de `VitrineView.tsx` (chemin, dimensions, proportions du cadre, cadrage, fond).
- Le composant `EditorialIllustration` (variante `studio`) est conservé.
- Tests : `e2e/vitrine-sections.spec.ts` mis à jour (boutons retirés, visuel chargé et non rogné à 320, 390, 768 et 1440 px).

## Vitrine — Hero fidèle à la maquette validée et animations (06/12/2026)

- **Source** : maquette du Hero (capture composite) + visuel indépendant de la photographie (1536 × 1024). Le visuel contenait un faux damier de transparence incrusté : il a été détouré (fond réellement transparent).
- **Calques** (`public/assets/vitrine/hero/`) : `photo.webp` (+ `photo-800.webp` pour mobile) et 6 calques isolés (éclat, bulles prévention, don de sang, cœur, calendrier, communauté). Superposés, ils reconstituent l'image d'origine à l'identique ; sous chaque bulle, la photographie est complétée par un remplissage flou, visible seulement pendant l'entrée. Aucun moustique.
- **Cartes** : illustrations des 4 cartes extraites de la maquette (basse définition, bords fondus sur la teinte exacte de chaque carte).
- **Composants** : `src/components/vitrine/HeroVisuel.tsx` (révélation circulaire de la photographie, bulles en cascade, profondeur au pointeur, flottement lent sur 3 bulles), `src/components/vitrine/HeroCartes.tsx` (cascade au défilement, soulèvement au survol). Textes et boutons : vrais éléments React dans `VitrineView.tsx`.
- **En-tête et Hero** : conteneur de 1280 px de contenu (comme la maquette) ; navigation avec état actif de la section visible (soulignement animé), menu mobile inchangé (déjà animé).
- **Accessibilité** : le titre animé mot par mot contient désormais de vraies espaces (avant : « Comprendresasanté » pour les lecteurs d'écran). prefers-reduced-motion : visuel complet sans animation.
- L'ancienne composition du Hero (illustration éditoriale + carte « Rencontrez Sira ») est retirée de la page ; `EditorialIllustration` est conservé. Copie de l'ancien fichier : `D:\Care4All-SAUVEGARDE\avant-finition-03-05\VitrineView-avant-hero.tsx`.
- Tests : `e2e/vitrine-hero.spec.ts` (contenu, actions, cartes, calques, animations, mouvement réduit, état actif, responsive 320 → 1920 px).

## Vitrine — ergonomie des actions du Hero (06/12/2026)

- Retour : le lien « Découvrir Care4All Studio » et le bouton « Installer l'application » ne semblaient pas cliquables.
- Curseur « main » rétabli pour tous les boutons (Tailwind 4 l'avait retiré) : règle globale dans `src/index.css`. Les boutons désactivés affichent un curseur « interdit ».
- Lien Studio : zone de clic de 48 px, fond au survol, flèche masquée sur ordinateur pour éviter un retour à la ligne à 1440 px. Bouton d'installation : bordure blanche, 44 px de haut.
- Test : chaque action du Hero a un curseur « main » et une hauteur d'au moins 44 px (`e2e/vitrine-hero.spec.ts`).

## Audit global et mode aperçu consolidé (06/12/2026)

- **Audit** : 5 documents dans `docs/` (`AUDIT-GLOBAL-CARE4ALL.md`, `ETAT-AVANCEMENT-CARE4ALL.md`, `PARCOURS-ET-ROUTES-CARE4ALL.md`, `ENVIRONNEMENT-TEST-CARE4ALL.md`, `ROADMAP-CARE4ALL.md`) et des planches de captures (`docs/captures-audit/`).
- **Mode aperçu** (amélioration de `dev:apercu`, pas un second système) :
  - profils fictifs choisis dans la bannière « MODE APERÇU — DONNÉES FICTIVES » ;
  - redirections simulées par profil ;
  - organisation et suivi Studio fictifs ;
  - prototype de modération sur `/apercu/moderation` ;
  - activation limitée aux hôtes locaux ou privés.
- **Correction trouvée par l'audit** : le build publié contenait du code d'aperçu inactif (imports différés inconditionnels). Les imports sont maintenant conditionnés ; le nouveau contrôle `npm run verifier:public` le garantit.
- **Correction** : l'option « Modérateur (démonstration) » faisait échouer un test du Lot C (texte « Démonstration » ambigu). Elle est renommée « Modérateur (prototype) ».
- **Tests** :
  - Vitest 37/37 ;
  - Playwright 189/200 sur la suite complète : 11 dépassements de délai dus à la charge, tous réussis lancés seuls ;
  - fichiers concernés 86/86 ;
  - `verifier:public` OK.

## Backend NestJS, authentification et base Neon (08–11/12/2026)

- **Backend unique** `api/` (NestJS 11 + Prisma 6 + PostgreSQL) : comptes, sessions serveur (cookie HttpOnly, SameSite=Lax, empreinte du jeton en base), Argon2id, anti-CSRF, limitation des tentatives, droits Studio contrôlés par NestJS (appartenance, statut, rôle), modération, OpenAPI (`/api/docs`), passerelle Sira honnête (503 `SIRA_NON_CONNECTE`).
- **Base provisoire Neon** (région Frankfurt), **une seule base** `care4all_db` :
  - schéma `public` : développement ;
  - schéma `care4all_test` : tests, vidé à chaque lancement.
  Les tests refusent toute autre cible avant d'écrire. `scripts/configurer-neon.ps1` écrit `api/.env` et `api/.env.test` à partir de l'adresse copiée dans Neon, sans jamais l'afficher. Cible finale : Railway (voir Lot R de la feuille de route).
- **Comptes de test fictifs** (`npm run db:preparer`) : citoyen, ONG en attente, deux ONG approuvées (isolement A/B), expert, structure, modérateur. Aucun administrateur. Mot de passe dans `api/COMPTES-TEST.local.md`, ignoré par Git.
- **Frontend branché** : connexion PWA et Studio sur un compte commun, déconnexion réelle (profil, paramètres, menu Studio), écran « Réessayer » si le serveur ne répond pas, suivi de candidature réel, éditeur de page chargé et enregistré sur le serveur.
- **Corrections trouvées par les tests sur vraie base** :
  - éditeur de page : sur une connexion lente, « Enregistrer » partait sans identifiant d'organisation, et une saisie rapide pouvait écraser le brouillon ou être écrasée par lui. L'éditeur est désormais verrouillé (« Chargement du brouillon enregistré… ») jusqu'au chargement complet ;
  - serveur : une base momentanément injoignable arrêtait l'API au démarrage. L'API démarre désormais et `/api/sante` répond 503 `BASE_INJOIGNABLE` ;
  - délais de connexion à la base portés à 30 s (réveil de Neon).
- **Tests** :
  - unitaires API 21/21 ;
  - e2e API sur Neon 19/19 ;
  - Playwright React → NestJS → Neon 14/14 ;
  - Vitest 42/42 ;
  - `verifier:public` OK.
  Délais des tests élargis (base distante, connexion lente) ; aucune assertion affaiblie.
- **Constat d'environnement** : l'horloge du poste avait environ une minute de retard sur le serveur Neon. Le test d'expiration de session est rendu insensible à ce décalage.

## Audit d'intégration Sira (11/12/2026)

Audit uniquement, sans modification du code. Livrables :

- `AUDIT-INTEGRATION-SIRA-CARE4ALL.md`
- `CAPACITES-SIRA.md`
- `CONTRATS-API-SIRA.md`
- `PARCOURS-SIRA-PWA.md`
- `ROADMAP-INTEGRATION-SIRA.md`

Constats principaux :

- L'API Sira est en ligne ; l'OpenAPI 3.1 a été récupéré (12 opérations).
- La clé `X-API-Key` est exigée : 401 vérifié sans clé ou avec une clé invalide. Care4All n'a pas encore de clé, donc aucune réponse de Sira n'a pu être testée.
- L'annuaire de Sira est en mode `seed` : ses données ne viennent pas de Care4All.
- Dans NestJS, les routes `/public/campagnes`, `/public/contenus` et `/public/annuaire` attendues par la PWA n'existent pas (404).
- Les campagnes et l'annuaire de la PWA restent des fixtures étiquetées « Démo ».

Tests pendant l'audit :

| Suite | Résultat |
|---|---|
| Unitaires API | 21/21 |
| e2e API sur Neon (`care4all_test`) | 19/19 |
| Vitest | 42/42 |

Les requêtes sur Neon ont toutes été en lecture seule. L'horloge du PC retarde de 71 s.

## Lot S2 — données publiques (11/12/2026) — en attente de validation

Détail : `LOT-S2-DONNEES-PUBLIQUES.md`.

Ce qui a été fait :

- La migration additive `20261211000000_campagnes_annuaire_contenus` a été appliquée sur `care4all_test`, puis sur `public`. Le script de retour arrière a été préparé mais n'a pas été exécuté.
- Seed : « 8 comptes de test prêts ».

Résultats des tests :

| Suite | Résultat |
|---|---|
| Unitaires API | 23/23 |
| e2e API S2 (`care4all_test`) | 15/15 |
| Vitest | 45/45 |
| `tsc -b`, `npm run build`, `verifier:public` | OK |
| Playwright existant (aperçu et public) | 168 réussis, 32 en échec |
| Relance des 32 échecs (`--last-failed`) | 7 réussis, 25 en échec |
| Playwright intégration S2 (`e2e-integration/donnees-publiques.spec.ts`) | non concluant |

- **Playwright existant** : les 25 échecs restants sont tous des dépassements du délai de 60 s, dont 20 sur `page.goto`. Aucune assertion n'a échoué.
- **Playwright intégration S2** : quatre tentatives ont échoué sur le réseau (délais de démarrage, P1017, P1001). Ce test est à relancer quand la connexion sera stable.

Anomalies :

- La valeur `new_value` a été ajoutée hors migration à l'énumération `RoleMembre` de `public`. Elle n'est pas utilisée ; une décision est à prendre.
- L'endpoint des favoris de contenus est absent.
- `prisma generate` doit être relancé une fois le serveur de développement arrêté (DLL verrouillée).

## Référentiel Bénin / Togo — préparation (11/12/2026) — en attente de validation

Détail : `REFERENTIEL-ORGANISATIONS-BENIN-TOGO.md`. **Aucune écriture dans Neon.**

Ce qui a été préparé :

- 7 fiches de référence publique : ABMS, ABPF, ONG RACINES, ATBEF, Espoir Vie-Togo, AST Togo, ASI-TOGO. Les sources sont les sites officiels, vérifiés le 11/12/2026. Les données sont dans `api/prisma/referentiel/organisations-benin-togo.json`.
- La migration proposée est hors de `prisma/migrations` : `api/prisma/propositions/20261212000000_referentiel_public/`.
- Script d'import idempotent, en simulation par défaut : `npm run referentiel:simuler`.

Code modifié :

- Contrat : `origine`, `source`, `DOMAINES_ANNUAIRE`.
- API : filtre `pays`.
- PWA : filtres pays, domaine et nom ; libellé « Référence publique ».

Vérifications :

| Vérification | Résultat |
|---|---|
| Vitest | 45/45 |
| Unitaires API | 23/23 |
| `tsc` (frontend et API) | OK |
| Aperçu du rendu | 10 captures, API interceptée |

La simulation sur Neon (lecture seule) n'a pas abouti, car la base était injoignable (P1001). Elle est à relancer.

## Relais WhatsApp — Sira sur WhatsApp (05/12 → 09/12/2026)

Branche `feat/whatsapp`. Service Python (FastAPI) dans `services/whatsapp/`, comme prévu au §8.3 du rapport d'architecture. Mode d'emploi complet : `services/whatsapp/README.md`.

### Livré

- **Canal WhatsApp** par Evolution API 2.3.8 (gratuite, connexion par QR code), avec Postgres et Redis dans `docker-compose.yml`. Ports ouverts sur `127.0.0.1` uniquement.
- **Échanges en langage naturel**, sans menu numéroté : présentation au premier message, réponses en un seul message, 3 fiches au maximum.
- **Filtre d'urgence sans IA**, appliqué avant toute réponse ; en cas de doute, il alerte. Réponse fixe avec le 112 (SAMU-Bénin) et le 118 (sapeurs-pompiers), d'après la liste ARCEP v1.1 du 01/06/2026. Message dédié en cas de risque suicidaire.
- **Réponses mécaniques** sur les données de démonstration de l'app (annuaire, campagnes, thèmes), signalées « exemple fictif ». Liens vers les routes existantes : `/app/annuaire`, `/app/campagnes`, `/app/sante-conseils` et `/app/aide`.
- **Branchement sur l'API Sira** de l'équipe IA (`POST /v1/chat`, en-tête `X-API-Key`). Une urgence signalée par l'API est remplacée par la réponse d'urgence fixe ; les `referrals` deviennent des fiches. Le format §10.3 reste disponible (`SIRA_BRAIN_FORMAT=care4all-10.3`).
- **Toujours une réponse** : message de secours en cas de panne, de délai dépassé (20 s par défaut) ou de réponse invalide.
- **Confidentialité** : le numéro n'est jamais transmis (référence anonyme HMAC) ; nos logs ne contiennent ni texte, ni numéro, ni secret ; les logs d'Evolution, qui contiennent les messages en clair, sont désactivés ; Evolution n'enregistre ni messages ni contacts.
- **Outils** : discussion dans le terminal (`uv run python -m sira_whatsapp.cli`) et création de l'instance avec son QR code (`uv run python -m sira_whatsapp.setup_instance`).

### Relecture

Relecture complète de la branche par un relecteur indépendant. Corrigé ensuite : des formulations d'urgence non détectées (« il ne respire pas », fièvre de 39 °C ou plus, eau de javel, morsure de serpent, accident…), une alerte de l'IA perdue si le reste de sa réponse était invalide, des adresses écrites dans les logs, et des messages sans réponse (photo à vue unique, localisation, contact).

### Résultats

- pytest 258/258.
- Test réel sur téléphone le 09/12/2026, avec les réponses mécaniques : fonctionne.

### Points à valider en équipe

- **Clé d'accès** de l'API Sira pour ce service.
- **Format d'échange** : l'API Sira ne suit pas le §10.3 du rapport d'architecture. Mettre à jour le rapport, ou aligner l'API.
- **Canal officiel** : l'API Sira contient aussi un webhook pour l'API officielle de Meta, non utilisé pour l'instant. À choisir pour un vrai lancement (pas de risque de bannissement, mais vérification de l'entreprise par Meta).
- **Déploiement** (Railway envisagé) et **notes vocales** : voir les limites dans le README.
- **Relecture par un professionnel de santé** des expressions et textes d'urgence ; confirmation des numéros d'urgence.


## Formulaires, candidatures Studio, e-mails et onboarding (11–12/12/2026)

Ce qui a été fait :

- **Tests de tous les formulaires** (`npm run test:e2e:formulaires`, API simulée fidèle à NestJS). Trois bugs ont été corrigés :
  - le 202 vide de « mot de passe oublié » était lu comme une erreur ;
  - l'écran affirmait à tort qu'un e-mail avait été envoyé ;
  - le lien de réinitialisation n'avait pas de page.
- **Candidature Studio réelle** (`POST /api/studio/candidatures`) : compte, organisation « soumise », adhésion et justificatifs privés, en une seule transaction. Détail dans `CANDIDATURES-ET-EMAILS.md`.
- **E-mails transactionnels** par SMTP : confirmation d'adresse, renvoi du lien, réinitialisation, accusé de réception de candidature. L'envoi est désactivé tant qu'aucun fournisseur n'est configuré, et il est obligatoire en production.
- **Onboarding** : trois visuels des maquettes validées, recadrés pour chaque écran.
- **Migration additive** `20261212100000_candidatures_emails` : appliquée sur `care4all_test` uniquement. **Elle n'est pas appliquée sur `public`.**

Résultats des tests :

| Suite | Résultat |
|---|---|
| e2e API sur `care4all_test` | 44/44 |
| Unitaires API | 28/28 |
| Formulaires | 53/53 |
| Vitest | 45/45 |
| Parcours publics (`parcours`, `studio`) | 49/49 |
| Build et `verifier:public` | OK |
| Intégration Playwright React → NestJS → Neon | 4 réussis, 11 en échec, 5 non exécutés |

Les échecs d'intégration ne proviennent pas du code. Neon est devenu injoignable au milieu de l'exécution (« Can't reach database server », délai de connexion dépassé), et GitHub était injoignable au même moment. Ces tests sont à relancer sur une connexion stable.

## Confirmation automatique des comptes de test après 10 s (12/12/2026)

Mécanisme de développement uniquement, en attendant un fournisseur SMTP. Détail : `CANDIDATURES-ET-EMAILS.md` §3.

Fonctionnement :

- Activation explicite par `CONFIRMATION_TEST_AUTO_SECONDES`.
- Refus au démarrage en production, et sur toute base qui n'est pas une base de développement ou de test.
- Seules les adresses réservées aux tests sont éligibles.
- Le serveur enregistre la date d'éligibilité dans Neon (`Utilisateur.confirmationTestLe`, migration additive `20261212200000_confirmation_test`) et la vérifie lui-même : à l'appel de `POST /auth/confirmation-test` (identifiants exigés) et à chaque connexion.
- Les écrans « Compte créé — confirmation de test en cours » et « Réessayer » sont exclus de la version publique (vérifié par `verifier:public`).
- Aucun e-mail n'est envoyé. Les rôles et les statuts Studio ne changent pas.

Résultats des tests :

| Suite | Résultat |
|---|---|
| e2e « confirmation de test » sur Neon `care4all_test` | 8/8 |
| Unitaires API | 34/34 |
| Formulaires | 59/59 |
| Vitest | 45/45 |
| Build et `verifier:public` (9 marqueurs) | OK |

La suite e2e « confirmation de test » couvre :

- l'adresse non confirmée avant 10 s ;
- la connexion refusée avant le délai quand la vérification est exigée ;
- la confirmation après 10 s, persistée dans Neon ;
- la connexion, la déconnexion et la reconnexion ;
- la confirmation à la connexion sans passer par l'écran ;
- les permissions inchangées ;
- l'adresse ordinaire jamais confirmée ;
- la candidature Studio, qui reste « soumise ».

Les autres suites e2e (auth, candidatures, données publiques) n'ont pas pu être relancées. Neon coupait la connexion à chaque tentative : les erreurs réseau (« Can't reach database server ») correspondent exactement aux échecs. Ces mêmes suites passaient 44/44 plus tôt dans la journée.

## Migrations appliquées sur Neon `public` (développement) et liste fermée des domaines de test (12/12/2026)

Application validée sous conditions par le porteur du projet. Les conditions ont été vérifiées avant toute écriture :

| Condition | Résultat |
|---|---|
| Neon accessible et stable | 12 requêtes sur 12 réussies, connexions poolée et directe |
| `public` réservé au développement | `care4all_db` en `NODE_ENV=development` : 8 comptes de test `@care4all.test` et 5 organisations fictives seulement ; aucune base de production n'existe |
| Contenu des deux migrations | Additif uniquement : `CREATE TABLE`, `ADD COLUMN` sans défaut, index et contraintes sur les nouvelles tables ; aucun `DROP`, `DELETE`, `UPDATE` ni `TRUNCATE` |
| Sauvegarde | `D:\Care4All-SAUVEGARDE\neon-public-avant-migrations-20261212.dump` (`pg_dump`, schéma `public`), vérifiée table par table : 10 tables, nombres de lignes identiques à la base |
| Migrations précédentes sur `public` | 2 sur 2 terminées, aucune annulée |
| Les deux migrations sur `care4all_test` | Terminées, objets présents, tests e2e réussis |

Migrations appliquées sur `public`, dans l'ordre : `20261212100000_candidatures_emails`, puis `20261212200000_confirmation_test`. Après application :

- les tables et colonnes sont présentes ;
- les 8 comptes et les 5 organisations sont identiques à la sauvegarde ;
- `prisma migrate status` indique un schéma à jour.

Vérification fonctionnelle sur `public` (API dédiée, vérification d'e-mail exigée) : 18 contrôles sur 18 réussis.

- Création d'un compte `@care4all.test` : adresse non confirmée et connexion refusée avant 10 s ; adresse confirmée et persistée après 10 s.
- Connexion, déconnexion et reconnexion ; permissions inchangées.
- Une adresse `gmail.com` n'est jamais confirmée automatiquement.
- Candidatures ONG, Expert et Structure : statut « soumis », justificatif privé, espace Studio refusé (403).
- Dans le navigateur, « Suivi de candidature » s'affiche avec le tableau de bord verrouillé.

Données de vérification créées dans `public` : comptes et organisations repérés par « mxjihw3s », tous en `@care4all.test` et marqués « (fictive) ».

Correction : la liste des domaines éligibles est désormais fermée à `care4all.test`, `example.com`, `example.net` et `example.org`, en correspondance exacte, sans sous-domaine. `CONFIRMATION_TEST_DOMAINES` est refusé.

Anomalies trouvées et corrigées pendant ces vérifications :

- **Fuite des réglages de développement vers les tests.** Prisma charge automatiquement `api/.env` pour les variables absentes. La confirmation automatique, activée en développement, s'appliquait donc aussi à l'API de test, et le test d'intégration A échouait. Correction : les tests (jest `setupFiles` et serveur Playwright d'intégration) définissent ces variables vides, et une variable vide vaut « non définie » dans la configuration.
- **Lien partagé perdu après connexion.** La route protégée ne conservait que le chemin, pas `?campagne=…` ni `?fiche=…`. Le test d'intégration 9 échouait. Correction : l'adresse complète est conservée (`App.tsx`).

Tests après correction :

| Suite | Résultat |
|---|---|
| e2e API sur Neon `care4all_test` | 53/53 (4 suites), sans erreur réseau |
| Intégration React → NestJS → Neon | 20/20 |
| Mode aperçu | 92/92 |
| Version publique | 106/108, puis 108/108 |
| Formulaires | 59/59 |
| Unitaires API | 34/34 |
| Vitest | 45/45 |
| Build et `verifier:public` | OK |

Pour la version publique, les 2 échecs du premier passage étaient des délais de chargement (`page.goto`). Relancés seuls, ces tests passent.

## Référentiel public, campagnes signalées, contenus « phase de test » et badge Sira (12/12/2026)

- **Sira** : le badge devient « Agent de santé Sira de Care4All ». Les réponses automatiques ne sont toujours pas branchées, et chaque envoi l'indique honnêtement.
- **Développement** : `npm run dev` est relié à l'API locale grâce à `.env.development`, qui ne contient pas de secret. La commande `npm run dev:complet` lance l'API et Vite ensemble.
- **Migration `20261213000000_referentiel_public`** : appliquée sur `care4all_test`, puis sur `public` après sauvegarde. Détail dans `docs/REFERENTIEL-ORGANISATIONS-BENIN-TOGO.md` §10.
- **Import dans `public`** : 19 fiches de référence publique, 1 campagne signalée et 13 contenus en phase de test.
- **PWA** :
  - campagne signalée : « Care4All n'est pas l'organisateur », source et date de consultation, aucun bouton d'inscription ;
  - contenu en phase de test : bandeau et badge « En cours de relecture médicale ».
- **Correctif** : les déclencheurs SQL se résolvaient dans `public` au lieu du schéma de test. Ils figent désormais leur `search_path`.
- **Tests** :
  - API e2e : 59/59 (6 nouveaux tests sur le référentiel) ;
  - intégration React → NestJS → Neon : 20/20 ;
  - formulaires : 59/59 ;
  - suite principale : 187 réussis et 13 en délai dépassé sous charge, qui passent tous en relance seule (13/13) ;
  - Vitest : 45/45 ;
  - build et vérification de la version publique : OK.
- **Données de test dans `public`** : compte `captures@care4all.test`, créé pour les captures d'écran.

## Communauté et console d'administration (12/12/2026)

Détail complet dans `docs/COMMUNAUTE-ET-ADMINISTRATION.md`.

### Communauté

- Questions et réponses par thème, sous pseudonyme obligatoire.
- Publication directe ; masquage automatique à 3 signalements.
- Coordonnées refusées dans les messages : numéro, e-mail, lien.
- Badge « Professionnel vérifié » pour les membres d'une organisation Studio approuvée.
- Bandeau d'aide permanent : 114, 1014 et 1011.
- La rubrique n'est plus marquée « En préparation ».

### Console d'administration

- Application séparée sur `/admin/`, absente de `dist/`.
- `verifier:public` contrôle 3 marqueurs supplémentaires.
- Onglets : candidatures, pages, campagnes, contenus santé (relecture de la phase de test), communauté et références publiques.

### Base de données

Migration `20261213100000_communaute` :

- appliquée sur `care4all_test` ;
- appliquée sur `public` après sauvegarde `D:\Care4All-SAUVEGARDE\neon-public-avant-communaute-20261212.dump`.

### Correctifs trouvés pendant la vérification en navigateur

- La modale du pseudonyme était imbriquée dans le formulaire de question. Cela provoquait un envoi natif et un rechargement de page : elle est maintenant rendue hors du formulaire.
- Après le choix du pseudonyme, l'action rejouée affiche désormais ses erreurs.
- Le pseudonyme ne peut plus reprendre le prénom ou le nom sans accent : « Aicha » est refusé pour « Aïcha ».

### Tests mis à jour

Deux tests e2e affirmaient « Communauté en préparation ». Ils vérifient désormais l'état réel de la rubrique, sans service connecté.

## Voix de Sira (15/12/2026)

- **Notes vocales** : enregistrées au micro, avec minuteur, niveau sonore, annulation et réécoute. Elles sont au format accepté par Sira et durent 2 minutes au maximum. Tant que Sira n'est pas connectée, rien n'est envoyé ni enregistré.
- **Écoute** : bouton « Écouter » sur chaque message de Sira, et lecture automatique facultative. La lecture utilise la voix de l'appareil, en privilégiant une voix locale.
- **Pas de dictée par le navigateur** : elle enverrait l'audio de santé à un service tiers. La transcription reviendra à Sira.
- **Tests** :
  - Vitest : 50/50 (5 nouveaux tests sur la voix) ;
  - vérification dans Chrome avec un micro simulé ;
  - build et contrôle de la version publique : OK.
- **Outillage** : sous Windows, lancer Vitest depuis `D:\Care4All` (lettre de lecteur en majuscule). Avec `d:\`, Vitest se charge deux fois et tous les tests échouent avec « failed to find the current suite ».

## Sira branchée sur son API (18/12/2026)

D'après la documentation Swagger de l'API Sira (OpenAPI 1.0.0) et les conseils d'intégration de l'équipe Sira.

- **API Care4All** (`api/src/sira/`) : `GET /sira/etat`, `POST /sira/reveil`, `POST /sira/messages`, `POST /sira/voix`, `GET /sira/taches/:id`, `GET|DELETE /sira/conversation`.
  - Mode asynchrone (`/v1/chat/async`, `/v1/chat/voice/async`, suivi des tâches) ; `/v1/warmup` à l'ouverture ; `warming` traité comme un réveil, pas comme une panne.
  - Clé dans `api/.env` uniquement (`SIRA_API_URL`, `SIRA_API_KEY`, HTTPS obligatoire hors localhost). Jamais renvoyée au navigateur.
  - Identifiant pseudonyme envoyé à Sira ; une tâche n'est lisible que par son auteur ; détails d'erreur internes masqués.
- **PWA** : conversation réelle (voir `docs/PARCOURS-SIRA-PWA.md`), orientations de démonstration signalées, numéros d'urgence non vérifiés non affichés.
- **Non modifié** : moteur Sira et WhatsApp (variables `WHATSAPP_*` propres au déploiement de Sira).
- **Tests** :
  - API : `test/sira.e2e-spec.ts` (11 tests, faux serveur Sira local) ; suite e2e complète 80/80 ;
  - Vitest : 54/54 (`PwaSiraView.test.tsx` réécrit avec une API Sira simulée) ;
  - Playwright : 88/88 (parcours, lots A et B, stabilisation) et formulaire Sira ;
  - build et contrôle de la version publique : OK.
- **Essai réel sur Sira (staging, clé de test dans `api/.env`, non commitée)** :
  - état `pret` après réveil ; question écrite : 15 s ; suite de conversation : 13 s ; urgence détectée : 19 s ; note vocale en français : 59 s, transcription exacte et réponse audio (mp3) ; historique puis effacement : OK ;
  - orientations toutes marquées `demo: true`, sources renvoyées.
- **Ajout** : mise en forme du texte de Sira (gras, listes) ; marques retirées avant la lecture à voix haute.
- **Signalé à l'équipe Sira (moteur non modifié)** :
  - sans orientation dans `referrals`, le texte de la réponse cite une structure (« Centre de Santé de la Mère et de l'Enfant, Gbegamey »), en double, présentée comme « structure partenaire » / « ressource Care4All » ;
  - « Bonjour, je suis Sira » répété à chaque message d'une même conversation ;
  - orientations parfois sans rapport (« Et est-ce gratuit ? » → campagnes vaccination, hypertension, moustiquaires).

## Sira : page des langues et panne d'hébergement (19/12/2026)

- Page Sira : retrait des mentions « en cours d'évaluation » / « phase pilote » et des étiquettes « Écrit et vocal » / « Vocal uniquement ». Le fon et l'éwé restent proposés par note vocale (le champ écrit l'indique).
- Le 18/12 vers 19 h 50, l'API Sira de staging répond 404 « modal-http: workspace … is disabled » sur toutes ses routes : l'espace d'hébergement Modal de l'équipe Sira est désactivé. Essais réels par langue (fr, en, fon, éwé) en attente de sa réactivation.
- Correctif : un 404 non JSON (hébergeur) est désormais traité comme une indisponibilité (`SIRA_INJOIGNABLE`) au lieu de créer une tâche vide. Test ajouté (12/12 sur `sira.e2e-spec.ts`). Vitest 55/55, build et contrôle public : OK.

## Fiches santé de l'équipe Sira et annuaire de démonstration (19/12/2026)

- **19 fiches santé** ajoutées à `api/prisma/referentiel/contenus-sante.json` (32 au total) : phase de test, affichées « En cours de relecture médicale », chaque source pointe vers la page OMS correspondante (adresses vérifiées).
- **Annuaire de démonstration** (données FICTIVES de l'équipe Sira : 25 professionnels, 14 structures, 8 campagnes), à la demande de l'équipe, pour les tests :
  - nouvelle origine `demonstration` (migrations `20261219000000` et `20261219000100`, retour arrière dans `prisma/retour-arriere/`) ;
  - garde-fous en base : jamais « vérifiée », aucune source officielle, aucun membre, campagnes fermées aux inscriptions ;
  - aucun contact importé ; jamais servies en production ; exclues de la file de modération Studio ;
  - affichage : étiquette « Exemple fictif (démo) » sur les cartes de l'annuaire, la fiche (avec avertissement), les campagnes et l'accueil.
  - Commandes (dans `api/`) : `npm run demo:simuler`, puis `CONFIRMER_IMPORT_DEMO=oui npm run demo:importer` ; retrait complet : `CONFIRMER_IMPORT_DEMO=oui npm run demo:retirer`.
- **Ordre pour remplir une base** : `npm run db:deploy`, `npm run db:seed`, `CONFIRMER_IMPORT_REFERENTIEL=oui npm run referentiel:importer`, `CONFIRMER_IMPORT_DEMO=oui npm run demo:importer`.
- **Tests** : `test/demonstration.e2e-spec.ts` (6 tests), `src/api/activites.test.ts` (2 tests). Import essayé deux fois sur la base de test (idempotent).

## Studio : approbation automatique pendant la phase de test (19/12/2026)

- Pas encore d'équipe de vérification : avec `APPROBATION_STUDIO_AUTO_SECONDES=60` (interdit en production), une candidature Studio est approuvée automatiquement 60 s après son dépôt.
- La date est enregistrée dans le dossier au dépôt (`approbationAutoLe`) : seules les candidatures déposées pendant que le réglage est actif sont concernées. Le serveur approuve à la relecture de la session (note « Approuvée automatiquement (phase de test…) ») ; une décision de la modération prise avant l'échéance l'emporte.
- Écran « Suivi de candidature » : encadré « Phase de test » avec décompte (1:00 → 0:00), puis ouverture automatique du tableau de bord. Si la personne se connecte après l'échéance, elle arrive directement sur son tableau de bord.
- À retirer avant le pilote (vérification humaine).
- Tests : `api/test/approbation-test.e2e-spec.ts` (2), `configuration.spec.ts` (2), `src/components/studio/StudioSuivi.test.tsx` (2).
