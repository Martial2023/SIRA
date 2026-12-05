# Care4All — Rapport de diagnostic, architecture cible et plan de développement

*Version 3 — 3 décembre 2026 • Base analysée : copie locale `d:\Care4All` (prototype React/Vite Phase 1). Le code a depuis évolué par lots : voir `docs/journal-des-lots.md`.*

> **Historique** — v1 (30/11) : diagnostic et architecture cible. v2 (01/12) : intégration du **cadrage définitif** (Direction A, nettoyage, parcours Vitrine/PWA/Studio, routes, animations). v3 (03/12) : **décision backend — NestJS + PostgreSQL remplace Django REST**, API commune Studio/PWA, développement local uniquement (voir **§18**). En cas de divergence, **la section 18 fait foi pour le backend, la section 17 pour le reste** ; les sections 8, 10, 12, 13 et 17.8 ont été mises à jour en conséquence.

**Légende des statuts utilisée dans tout le document**

| Code | Signification |
|---|---|
| ✅ **EXISTE** | Présent et fonctionnel dans le code |
| 🎭 **MAQUETTE** | Présent visuellement, mais simulé (pas de logique, pas de données réelles) |
| 🔒 **VALIDÉ** | Décision produit validée par le cahier des charges |
| 📋 **PRÉVU** | Prévu, non développé |
| 🤝 **À CONFIRMER** | Dépend des collaborateurs (Sira, WhatsApp) ou d'une décision humaine |

---

## 1. Compréhension de Care4All

Care4All est un **écosystème de connexion** en santé communautaire, pas une application de téléconsultation, pas un réseau social, pas une bibliothèque de cours. Sa valeur est de **relier** :

- des **populations** (Bénin et Togo d'abord, usage mobile, connexion limitée, littératie variable, plusieurs langues),
- à des **acteurs vérifiés** (ONG, experts, structures sanitaires),
- via des **objets partagés** : contenus de prévention, campagnes et soins, Lives, communauté,
- avec **Sira**, un agent IA transversal qui oriente, recherche et prépare des actions confirmées — sans jamais diagnostiquer ni prescrire.

Positionnement 🔒 : « Care4All, le trait d'union entre les communautés et les acteurs de la santé. »
Slogan 🔒 : « La santé accessible, là où vous êtes. » — **absent du code actuel**.

Le principe structurant est la **confiance** : rien n'est présenté comme réel s'il ne l'est pas, rien n'est accordé sans vérification humaine, et rien de sensible ne repose sur le frontend.

---

## 2. Distinction exacte entre les six composantes

| Composante | Public | Rôle | Ce qu'elle ne doit PAS faire | État actuel |
|---|---|---|---|---|
| **Vitrine** | Tout visiteur | Présenter mission, écosystème, PWA, Sira, Studio, FAQ ; orienter vers les entrées | Donner accès à un espace privé ; montrer des campagnes/partenaires/stats inventés ; afficher un lien admin | 🎭 Existe, mais **viole plusieurs règles** (voir §5) |
| **PWA** | Population | Conseils, campagnes & soins, annuaire, Lives, communauté, Sira, profil | Exiger l'installation ; exposer des fonctions personnelles sans compte | 🎭 Partielle (5 onglets sur ~9 rubriques) |
| **Studio** | ONG, experts, structures | Page publique de présentation + candidature + dashboards après approbation | Laisser un visiteur ou un candidat en attente entrer dans un dashboard | 🎭 Les dashboards sont **ouverts à tous** |
| **Administration** | Modérateurs, admins | Vérifier, approuver, modérer, journaliser | Être atteignable depuis une interface publique ; être livrée dans le bundle public | 🎭 Livrée **dans le même bundle** que la vitrine |
| **Sira** | Utilisateurs connectés (PWA), WhatsApp à terme | Agent IA : expliquer, rechercher, présenter, préparer des actions confirmées | Diagnostiquer, prescrire, agir sans confirmation, décider sur mots-clés | 🎭 Simulation par mots-clés ; 🤝 vrai agent développé par un collaborateur |
| **WhatsApp** | Population | Canal supplémentaire vers la même intelligence Sira | Être présenté comme opérationnel ; être assimilé à un compte Care4All | 🤝 Développé par un collaborateur ; **la vitrine le présente déjà comme « connecté »** |

**Règle d'architecture qui en découle** : vitrine, PWA, Studio et admin sont des *interfaces* ; le backend NestJS est la *seule source de vérité* pour les droits ; Sira est un *service* consommé par les canaux (PWA, WhatsApp), jamais dupliqué.

---

## 3. Acteurs et permissions

L'**authentification** (qui es-tu ?) est commune. L'**autorisation** (que peux-tu faire ?) est attribuée par le serveur, par application et par organisation.

| Acteur | Vitrine | PWA publique | PWA personnelle (Sira, inscriptions, favoris, communauté écriture) | Studio : candidature & suivi | Studio : dashboard | Admin |
|---|---|---|---|---|---|---|
| Visiteur anonyme | ✔ | ✔ | ✘ (invité à se connecter) | Découvrir uniquement | ✘ | ✘ |
| Utilisateur connecté | ✔ | ✔ | ✔ | Peut démarrer une candidature | ✘ | ✘ |
| Candidat Studio (en attente / complément demandé) | ✔ | ✔ | ✔ | ✔ (son dossier seulement) | ✘ | ✘ |
| Professionnel approuvé (expert) | ✔ | ✔ | ✔ | ✔ | ✔ selon habilitations | ✘ |
| Membre d'organisation | ✔ | ✔ | ✔ | — | ✔ lecture / contribution selon rôle | ✘ |
| Gestionnaire d'organisation | ✔ | ✔ | ✔ | ✔ | ✔ + gestion équipe, soumission campagnes | ✘ |
| Modérateur | — | — | — | — | — | ✔ files de validation, modération |
| Administrateur autorisé | — | — | — | — | — | ✔ rôles, suspension, audit (MFA obligatoire) |

Invariants 🔒 :
- compte personnel ≠ accès Studio ; compte Studio ≠ dashboard ; approbation pro ≠ droits admin ;
- un statut `suspendu` ou `révoqué` coupe immédiatement les droits côté serveur ;
- les justificatifs ne sont lisibles que par le candidat et les modérateurs habilités (URLs signées, jamais publiques).

---

## 4. Cas d'utilisation et parcours de bout en bout

| Cas | Parcours cible | Écart avec le prototype |
|---|---|---|
| **V1** Découverte | Vitrine → mission → écosystème → PWA → Sira → Studio → choix | Ordre globalement respecté ; manque la section « écosystème et acteurs » explicite et le slogan |
| **V2** Utiliser Care4All | « Ouvrir Care4All » → accueil public PWA → contenus libres → connexion demandée pour une action personnelle | Aucune authentification n'existe ; Sira et les inscriptions sont libres |
| **V3** ONG rejoint | Vitrine → « Découvrir Studio » → présentation → candidature ONG → compte → dossier → soumission → attente | La vitrine envoie **directement** vers « Studio ONG » et « Studio Structure » (dashboards) ; seule l'inscription Expert existe |
| **S1–S3** Inscriptions | Parcours dédiés ONG (12 étapes), Expert (10), Structure (9) | Expert seulement, en maquette, avec un bug de saisie ; ONG et Structure absents |
| **S4** Campagne | Brouillon → soumission → modération → publication PWA → inscriptions → suivi Studio | Absent (seul l'affichage PWA de campagnes fictives existe) |
| **S5** Contenu éducatif | Création → références → validation éditoriale/médicale → publication → profil auteur → indexation Sira | Absent |
| **S6** Live | Préparation → soumission → approbation → annonce PWA → diffusion via service réel → replay | Absent (un Live apparaît comme « activité ») |
| **Sira A–E** | Voir §8 du cahier des charges | A, B, C, D simulés par mots-clés ; **E (urgence) non géré** ; D peut être mal routé (bug d'ordre des mots-clés) |

---

## 5. État réel du code existant

### 5.1. Inventaire

- **Stack** ✅ : React 19.1, Vite 6.4, TypeScript 5.8 (strict), Tailwind 4.1, Motion 12, lucide-react, react-router-dom 7 (installé, **non utilisé**).
- **Taille** : ~5 300 lignes, 16 fichiers source, une seule application, **aucune route**, navigation par état React (`space`, `pwaTab`, `studioRole`).
- **Git** : ❌ la copie locale **n'est pas un dépôt Git**. Je n'ai **pas** accès au dépôt GitHub commun ; je ne sais donc pas si cette copie est à jour ou si elle diverge du travail de l'équipe.
- **Backend, API, tests, lint, README, service worker** : ❌ aucun.

### 5.2. Vérification des 13 points de l'audit antérieur (re-vérifiés sur la copie actuelle)

| # | Constat | Présent ? | Preuve |
|---|---|---|---|
| 1 | Import Motion incorrect | ✔ Confirmé | `src/App.tsx:2` importe seulement `MotionConfig` ; `AnimatePresence`/`motion` utilisés l.199-240 |
| 2 | Build TS / démarrage | ✔ Confirmé | `tsc -b` : 6 erreurs ; le bundle Vite produit plante au chargement (écran blanc) |
| 3 | Barre A/B/C inaccessible | ✔ Confirmé | `onToggleDevBar` jamais branché (`VitrineView.tsx:42`). **Conformément au cahier des charges, elle ne sera pas réactivée mais supprimée.** |
| 4 | Sortie rapide peu discrète | ✔ Confirmé | Titre d'onglet et URL inchangés, texte « Écran neutre de sortie rapide activé », bouton « Revenir à Care4All », retour navigateur ramène à l'espace VBG |
| 5 | Sira par mots-clés fragiles | ✔ Confirmé | `PwaSiraView.tsx:92` : « sextorsion à Cotonou » → réponse collecte de sang ; « dépression » → réponse VBG ; aucune gestion d'urgence |
| 6 | Pas de routes | ✔ Confirmé | `BrowserRouter` sans `Routes` ; 7 boutons `window.history.back()` font quitter le site |
| 7 | Manifest / PWA incomplet | ✔ Confirmé | Icône déclarée 512×512, réelle **819×1024** non carrée (573 Ko) ; pas d'icône 192 ; pas de service worker |
| 8 | Nav mobile masque le contenu | ✔ Confirmé | `PwaShell` : barre fixe ~64 px, conteneur avec `pb-safe` = 8 px |
| 9 | Bug saisie Expert | ✔ Confirmé | `StudioView.tsx:377` : chaque frappe ajoute « (6 ans) » |
| 10 | Images / bundle | ✔ Confirmé | JS 547 Ko (162 Ko gzip) en un bloc ; **9 familles Google Fonts** chargées ; ~1 Mo d'images non redimensionnées |
| 11 | Accessibilité | ✔ Confirmé | `<div onClick>` non focusables, labels non associés (Studio, Admin), `min-height:44px` appliqué aux cases à cocher, `* {max-width:100%}` global |
| 12 | Admin dans le bundle public | ✔ Confirmé | `AdminSeparateView` importé statiquement dans `App.tsx` |
| 13 | Pas de tests ni Git | ✔ Confirmé | — |

### 5.3. Écarts supplémentaires découverts en confrontant le code au cahier des charges

| Écart | Où | Règle violée |
|---|---|---|
| **La palette du code n'est pas la palette validée** (violet `#5B21B6` au lieu de `#673AB7`, turquoise `#0D9488` au lieu de `#16B5B5`, fond `#F7F7FB` au lieu de crème `#FAF6EE`, etc. — **toutes** les couleurs diffèrent) | `theme/directions.ts`, `index.css`, `index.html`, manifest | §3 identité validée |
| Directions B et C encore présentes dans le code et le comparateur Typo (9 polices) | `directions.ts`, `TypographyLab.tsx` | §3 : direction A seule |
| Badge « Direction A — Premium HealthTech » affiché au public dans le hero et le footer | `VitrineView.tsx:214`, `:797` | Vitrine institutionnelle |
| Vitrine → accès direct aux dashboards ONG / Structure et à « Opportunités » | `VitrineView.tsx:690-692`, `:820` | V3, §2.1 |
| Campagnes simulées et « Partenaires [Démo] » affichés sur la vitrine | `VitrineView.tsx:567`, `:648` | §2.1, §14 |
| « Relais WhatsApp connecté à Sira », « Connecteur API préparé » | `VitrineView.tsx:477-485` | §2.6, §14 |
| FAQ : « premières interactions avec Sira accessibles sans inscription » | `mockData.ts:420` | §5.9 : Sira nécessite un compte au MVP |
| Sira qualifiée de « guide conversationnelle » / « chatbot » implicite | Vitrine, PWA | §1.1 : présenter comme **agent IA** |
| Libellés « Apprendre » et « Activités » | PWA, vitrine | §5.4, §5.5 : « Santé & Conseils », « Campagnes & Soins » |
| Nav mobile : Accueil/Apprendre/Sira/Activités/Profil | `PwaShell.tsx:122` | §5.1 : Accueil/Conseils/Sira/Explorer/Profil |
| Contexte géographique « Bénin & Afrique » | Partout | §1.3 : Bénin **et Togo** |
| Bouton « Retour » dans l'en-tête de la vitrine | `VitrineView.tsx:86` | Sans objet sur une page d'entrée |
| `AuthContext.tsx` (159 lignes) écrit mais jamais monté | `context/` | Code mort réutilisable en Phase 2 |
| Préférences Profil sans effet (contraste, notifications) | `PwaShell.tsx:653` | §14 : ne pas simuler de capacité |

### 5.4. Ce qui est absent (📋)

Authentification, onboarding réel, Lives & Vidéos, Communauté, Paramètres, pages publiques d'acteurs, candidatures ONG et Structure, publication de campagnes/contenus/Lives, modération, signalements, journaux d'audit réels, backend, API, intégration Sira et WhatsApp, service worker, tests.

---

## 6. Éléments de design validés à conserver

**À conserver tels quels** 🔒
- Logo `care4all-logo.png` et les trois visuels officiels de Sira (`sira-official.jpg`, `sira-full-turquoise.jpg`, `sira-full-traditional.jpg`) — à **optimiser** (WebP/AVIF, tailles multiples), jamais remplacer.
- Composant `SiraPortrait` (portrait officiel exclusif, repli texte, aucun robot).
- Illustrations éditoriales SVG en aplats (`EditorialIllustrations.tsx`) — zéro dégradé, conforme.
- Typographies Plus Jakarta Sans + DM Sans.
- Grammaire de la direction A : cartes à filet net + ombre portée pleine sans flou, rayons 16-24 px, hiérarchie titre serrée (`tracking -0.03em`), courbe de mouvement `[0.22, 1, 0.36, 1]`.
- Principes UX déjà bien posés : confirmation explicite avant action, récapitulatif avant engagement, historique Sira désactivé par défaut, sortie rapide visible, mentions « pas de diagnostic », vérification humaine affichée.
- Typographie fluide (`clamp`), safe areas, `MotionConfig reducedMotion="user"`.

**À migrer vers la palette validée** (tokens uniques, un seul fichier) :

| Token | Valeur validée |
|---|---|
| `primary` violet | `#673AB7` |
| `turquoise` | `#16B5B5` |
| `rose` corail | `#E94E91` |
| `orange` | `#F39924` |
| `yellow` | `#F5C84B` |
| `bg` crème | `#FAF6EE` |
| `surface` | `#FFFFFF` |
| `ink` | `#25232B` |
| `muted` | `#625C6B` |
| `tint-violet` lavande | `#F2ECFA` |
| `tint-turquoise` | `#DDF5F2` |
| `tint-rose` | `#FCE5EF` |
| `tint-orange` | `#FFF0DA` |

⚠️ **Point d'accessibilité à valider** (calculs de contraste WCAG) :

| Combinaison | Contraste | AA texte normal (4,5:1) |
|---|---|---|
| Blanc sur violet `#673AB7` | ≈ 7,3:1 | ✔ |
| `#625C6B` sur crème | ≈ 5,9:1 | ✔ |
| Blanc sur rose `#E94E91` | ≈ 3,5:1 | ✘ (gros texte seulement) |
| Blanc sur turquoise `#16B5B5` | ≈ 2,5:1 | ✘ |
| Blanc sur orange `#F39924` | ≈ 2,2:1 | ✘ |
| Turquoise `#16B5B5` en texte sur blanc | ≈ 2,5:1 | ✘ |
| Texte `#25232B` sur turquoise | ≈ 6,1:1 | ✔ |
| Texte `#25232B` sur orange | ≈ 6,9:1 | ✔ |
| Texte `#25232B` sur jaune | > 8:1 | ✔ |
| Texte `#25232B` sur rose | ≈ 4,4:1 | ✘ de justesse (✔ gros texte / gras ≥ 14 pt) |

→ **Règle d'usage retenue (v2) — aucune nouvelle couleur, l'identité reste intacte :**
- **Violet** : seule couleur portant du **texte blanc** (boutons principaux) et seule couleur de **texte/lien coloré** sur fond clair.
- **Turquoise, orange, jaune** : surfaces, boutons secondaires, badges, illustrations — **toujours avec texte `#25232B`**.
- **Rose corail** : surfaces, icônes, accents ; texte `#25232B` uniquement en gras ≥ 14 pt (titres de carte, boutons) ; jamais de petit texte sur rose plein (utiliser le rose pâle `#FCE5EF`).
- Petits textes colorés (statuts, catégories) : pastille de fond pâle + texte `#25232B` + icône colorée.
- Textes secondaires `#625C6B` : ✔ sur blanc (6,4:1), crème (5,9:1) et lavande (5,5:1).

**À retirer progressivement** : directions B et C, comparateur A/B/C, `TypographyLab` (outil interne), polices non retenues (Bricolage, Figtree, Outfit, Lexend, Manrope, Sora, Urbanist), badges « Direction A » publics.

---

## 7. Problèmes techniques à corriger (priorisés)

| Priorité | Correction | Phase |
|---|---|---|
| P0 | Import Motion (App ne démarre pas) ; erreurs TS | 1 |
| P0 | Supprimer la barre A/B/C, les directions B/C, figer la direction A avec la palette validée | 1 |
| P0 | Introduire React Router : URLs réelles, retour navigateur cohérent, remplacement de `history.back()` par des liens explicites | 1 |
| P0 | Retirer de la vitrine : accès directs aux dashboards, campagnes/partenaires fictifs, mention WhatsApp « connecté », badge Direction | 1 |
| P0 | Sortie rapide : `location.replace()` vers une page externe neutre, aucune trace dans l'historique, pas de texte révélateur ; raccourci clavier (Échap ×2) | 1 |
| P0 | Sira simulée : supprimer la logique de mots-clés décisionnelle ; afficher clairement « aperçu d'interface — agent non connecté » ; préparer le contrat d'API (§10) | 1 (UI) / 5 (agent) |
| P1 | Padding bas mobile ; bug de saisie Expert | 1 |
| P1 | Manifest : icônes carrées 192/512 + maskable, `theme_color` validé ; service worker (shell hors ligne, jamais de données sensibles en cache) | 1-2 |
| P1 | Admin hors du bundle public (application séparée) | 1 (retrait) / 4 (app) |
| P1 | Polices : 2 familles, sous-ensembles latin + latin-ext (diacritiques fon/yoruba à vérifier), `font-display: swap`, auto-hébergement envisagé | 1 |
| P1 | Images : WebP/AVIF, 3 tailles, `srcset`, `loading="lazy"` | 1 |
| P1 | Code-splitting par route (`React.lazy`) | 1 |
| P2 | Accessibilité : cartes cliquables en `<a>`/`<button>`, labels liés, focus visible, retrait des règles CSS globales abusives, contrôle des contrastes | 1-2 |
| P2 | ESLint, Prettier, Vitest + Testing Library, Playwright (parcours), CI GitHub Actions | 1 |
| P2 | Libellés : Santé & Conseils, Campagnes & Soins, nav mobile validée, Bénin & Togo, slogan, « agent IA » | 1-2 |

---

## 8. Architecture technique cible recommandée

### 8.1. Vue d'ensemble

```
                ┌───────────── Canaux ─────────────┐
 Vitrine (SSG)  PWA (SPA)   Studio (SPA)   Admin (SPA, domaine séparé, MFA)   WhatsApp 🤝
      │             │            │               │                              │
      └─────────────┴── HTTPS / REST (NestJS) ───┴──────────────┐               │
                                                                 ▼               ▼
                                   ┌────── Backend NestJS — API REST commune ───────┐
                                   │ Identité & sessions • Autorisations (RBAC)     │
                                   │ Organisations • Candidatures • Documents privés│
                                   │ Contenus • Campagnes • Inscriptions • Lives    │
                                   │ Communauté • Modération • Signalements • Audit │
                                   │ API « outils Sira » (scopées par utilisateur)  │
                                   │ Passerelle canaux (PWA / WhatsApp)             │
                                   └───────┬───────────────────────┬────────────────┘
                                           ▼                       ▼
                                     PostgreSQL           Service Sira 🤝 (stack de l’équipe IA)
                                     Stockage objets      Orchestrateur (Qwen ?) + outils
                                     privé (justificatifs) spécialisés (MedGemma ?) + garde-fous
```

Principes :
1. **Le backend décide, les fronts affichent.** Toute permission, transition de statut et action Sira est vérifiée côté serveur.
2. **Sira n'accède jamais à la base directement** : elle appelle des *outils* exposés par le backend, avec le jeton de l'utilisateur, donc limités à ses droits.
3. **Les canaux sont des adaptateurs** : PWA et WhatsApp envoient/reçoivent des messages normalisés ; la logique est unique.
4. **Couche de sécurité avant le modèle** : classification des situations sensibles (urgence, VBG, santé mentale, mineurs) par un composant dédié, testé, et non par un ordre de mots-clés.
5. **Une seule API pour tous les canaux** : PWA, Studio et Admin consomment la même API NestJS (`/api/v1`) ; seuls les rôles et autorisations diffèrent (voir §18).

### 8.2. Frontends

| Application | Rendu recommandé | Raison |
|---|---|---|
| Vitrine | Pré-rendu statique (Vite + pré-rendering, ou Astro 🤝) | Référencement, chargement rapide en faible bande passante |
| PWA | SPA React + service worker | Hors ligne partiel, installation facultative |
| Studio | SPA React | Outil de travail authentifié |
| Admin | SPA React **déployée séparément** (sous-domaine dédié, accès restreint, MFA) | Isolation exigée §2.4 |

Toutes partagent un paquet **`@care4all/ui`** (tokens validés, `SiraPortrait`, illustrations, composants de base) et un paquet **`@care4all/api-client`** (types générés depuis le schéma OpenAPI exposé par NestJS ; amorce actuelle : `src/api/` du prototype).

### 8.3. Structure de dépôt proposée (monorepo pnpm) — 🤝 à confronter au dépôt réel

```
care4all/
├─ apps/
│  ├─ vitrine/
│  ├─ pwa/
│  ├─ studio/
│  └─ admin/
├─ packages/
│  ├─ ui/            # design system direction A
│  ├─ api-client/    # client typé généré (OpenAPI)
│  └─ config/        # tsconfig, eslint, tailwind partagés
├─ backend/          # NestJS + PostgreSQL — API commune PWA / Studio / Admin
├─ services/
│  ├─ sira-agent/    # 🤝 code du collaborateur IA, intégré tel quel
│  └─ whatsapp/      # 🤝 code du collaborateur WhatsApp, intégré tel quel
└─ docs/             # contrats d'API, ADR, ce rapport
```

Migration progressive : le prototype actuel devient d'abord `apps/web` (vitrine + PWA + Studio par routes), puis est découpé quand l'authentification existe. On ne déplace **pas** les dossiers des collaborateurs sans accord.

---

## 9. Modèles de données principaux

```
User ─1:1─ Profile (langue, pays, préférences accessibilité, consentements)
User ─1:N─ ConsentRecord (type, version, accordé/retiré, date)
User ─1:N─ ChannelIdentity (canal=whatsapp, identifiant haché, lié_explicitement: bool)

Organization (type: ONG | STRUCTURE, nom, description, zones, coordonnées publiques,
              statut_vérification)
Organization ─1:N─ Membership ─N:1─ User   (rôle: gestionnaire | membre | intervenant)
ExpertProfile ─1:1─ User (profession, spécialité, n° d'ordre, statut_vérification)

Application (candidature : demandeur User, type ONG|EXPERT|STRUCTURE,
             statut: brouillon → soumis → en_vérification → complément_demandé
                     → approuvé | refusé ; suspendu/révoqué ensuite)
Application ─1:N─ Document (fichier privé, type, URL signée à durée courte)
Application ─1:N─ ReviewDecision (modérateur, décision, motif, date)

Category / Tag
Content (article | capsule ; auteur = Organization ou ExpertProfile ;
         statut éditorial: brouillon → soumis → revue_médicale → publié | rejeté ;
         sources[], pays[], langue)
Content ─1:N─ Slide

Campaign (type: dépistage | sensibilisation | collecte_sang | prévention |
          consultation_gratuite | soins_tarif_réduit | autre ;
          organisateur Organization ; lieu, géolocalisation, dates,
          tarification, conditions, capacité, inscription_autorisée ;
          statut: brouillon → soumis → approuvé → publié → clos)
Campaign ─1:N─ Registration ─N:1─ User (statut: confirmée | annulée | présente)

Live (organisateur, intervenants[], sujet, date, fournisseur_diffusion,
      statut: brouillon → soumis → approuvé → programmé → en_cours → terminé)
Live ─0:1─ Replay/Video (autorisation_publication)
LiveQuestion (auteur, texte, statut_modération)

Post (communauté ; auteur ; thème ; officiel: bool ; statut_modération)
Post ─1:N─ Comment ; Post/Comment ─1:N─ Reaction
Report (signalement : objet polymorphe, motif, statut, traité_par)

Favorite (User, Content)
SiraConversation (User, canal, conservation selon consentement, expiration)
SiraActionIntent (User, type_action, paramètres, statut: proposée → confirmée
                  → exécutée | annulée | expirée, résultat serveur)

AuditLog (acteur, action, objet, avant/après, IP, date) — append-only
```

Un acteur (Organization ou ExpertProfile) apparaît dans l'annuaire, sur ses campagnes, contenus et Lives **par relation**, jamais par copie (§5.6).

---

## 10. API et contrats entre modules

### 10.1. API REST publique et authentifiée (NestJS, versionnée `/api/v1`, schéma OpenAPI généré par `@nestjs/swagger`)

| Domaine | Exemples d'endpoints | Accès |
|---|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/otp/verify`, `GET /me` | Public / connecté |
| Contenus | `GET /contents?category=&q=&country=`, `GET /contents/{slug}` | Public |
| Campagnes | `GET /campaigns?type=&city=&from=&free=`, `GET /campaigns/{id}` | Public |
| Inscriptions | `POST /campaigns/{id}/registrations`, `DELETE /registrations/{id}`, `GET /me/registrations` | Connecté |
| Annuaire | `GET /directory?kind=ong|expert|structure`, `GET /actors/{slug}` | Public (champs publics seulement) |
| Lives | `GET /lives?status=`, `GET /lives/{id}`, `POST /lives/{id}/questions` | Public / connecté |
| Communauté | `GET/POST /posts`, `POST /posts/{id}/comments`, `POST /reports` | Lecture publique 🤝 / écriture connectée |
| Studio | `POST /studio/applications`, `PATCH …/{id}`, `POST …/{id}/documents`, `POST …/{id}/submit`, `GET /studio/me` | Connecté (propriétaire) |
| Studio pro | `/studio/orgs/{id}/campaigns|contents|lives|team` | Approuvé + rôle dans l'org |
| Admin | `/admin/applications`, `/admin/moderation/queue`, `/admin/decisions`, `/admin/audit` | Modérateur / admin, MFA |

### 10.2. Contrat « outils Sira » (backend ⇄ service agent) — 🤝 à co-écrire avec le développeur IA

```
POST /sira/tools/search_contents    { query, category?, locale }      → [ContentSummary]
POST /sira/tools/search_campaigns   { query?, city?, type?, from? }    → [CampaignSummary]
POST /sira/tools/search_actors      { query?, kind?, city? }           → [ActorSummary]
POST /sira/tools/propose_action     { type: "register_campaign", params } → { intent_id, summary }
GET  /sira/tools/emergency_resources { country }                       → [VerifiedResource]
```

Règles :
- appels authentifiés au nom de l'utilisateur (jeton délégué, portée limitée) ;
- **aucun outil n'exécute d'action engageante** : `propose_action` crée un `SiraActionIntent` ; l'exécution n'a lieu que lorsque **l'utilisateur** confirme via `POST /me/action-intents/{id}/confirm` depuis l'interface ; le résultat renvoyé est le statut serveur réel ;
- ressources d'urgence et contacts VBG : table administrée et vérifiée par pays (Bénin, Togo), jamais générées par le modèle.

### 10.3. Contrat de canal (PWA / WhatsApp ⇄ Sira) — 🤝 à aligner avec le développeur WhatsApp

```
Entrée  : { channel: "pwa"|"whatsapp", channel_user_ref, care4all_user_id?, locale,
            message: { type: "text"|"audio", content }, conversation_id? }
Sortie  : { messages: [ { type: "text"|"cards"|"action_proposal"|"safety_notice",
                          content, sources[], intent_id? } ], conversation_id }
```

`care4all_user_id` n'est renseigné que si l'utilisateur a **explicitement** lié son numéro WhatsApp à son compte (§2.6).

---

## 11. Risques liés aux travaux parallèles

| Risque | Conséquence | Mitigation |
|---|---|---|
| Cette copie locale n'est pas dans Git et peut diverger du dépôt commun | Écraser ou dupliquer le travail d'autrui | **Cloner le dépôt GitHub et y travailler exclusivement** avant toute correction |
| Contrats Sira/WhatsApp non écrits | Intégration impossible ou réécriture tardive | Rédiger §10.2 et §10.3 ensemble, en premier, sous forme d'ADR + schéma OpenAPI |
| Choix de modèles IA (Qwen, MedGemma) non confirmés | Hypothèses fausses côté backend | L'interface outils est indépendante du modèle |
| Deux implémentations de Sira (simulation front + agent réel) | Confusion sur ce qui est opérationnel | Simulation front explicitement étiquetée, supprimée à l'intégration |
| Identité WhatsApp ↔ compte | Fuite de données de santé | Liaison explicite, révocable, journalisée |
| Modifications concurrentes du design | Dérive de la direction A | Tokens uniques dans `packages/ui`, revue design obligatoire sur PR |
| Absence de tests | Régressions silencieuses | CI bloquante avant fusion |

---

## 12. Organisation Git recommandée

- `main` : protégée, toujours déployable ; fusion uniquement par PR approuvée + CI verte.
- Branches courtes : `feat/…`, `fix/…`, `chore/…`, `docs/…` (une fonctionnalité = une branche).
- Branches longues tolérées pour les modules collaborateurs (`feat/sira-agent`, `feat/whatsapp`) avec rebase régulier.
- `CODEOWNERS` : `services/sira-agent/` → développeur IA ; `services/whatsapp/` → développeur WhatsApp ; `packages/ui/` → responsable design. Toute PR touchant ces dossiers requiert leur revue.
- CI GitHub Actions : typecheck, lint, tests unitaires, build de chaque app ; Playwright sur les parcours clés à partir de la Phase 2 ; tests du backend NestJS (Jest + Supertest sur une base PostgreSQL de test). *Phase actuelle : développement local uniquement ; la CI sera activée lorsque le porteur du projet ouvrira le dépôt commun.*
- Messages de commit conventionnels ; `docs/adr/` pour chaque décision d'architecture.
- `.gitignore` : `node_modules/`, `dist/`, `*.tsbuildinfo`, `.env*`, fichiers de justificatifs de test.

---

## 13. Plan de développement en six phases

Ordre du cahier des charges **conservé**, avec deux ajustements justifiés :

1. **Le backend démarre en Phase 2** (pas plus tard) : l'authentification de la Phase 2 en dépend, et le contrat Sira doit exister tôt pour que les collaborateurs avancent en parallèle.
2. **Les contrats Sira/WhatsApp sont rédigés en Phase 1** (documents seulement), même si l'intégration reste en Phase 5.

| Phase | Contenu |
|---|---|
| **1 — Audit, stabilisation, architecture, vitrine** | Rattachement au dépôt Git ; corrections P0/P1 ; retrait B/C et comparateur ; palette validée ; React Router ; vitrine conforme §2.1 (slogan, écosystème, plus d'accès privés, plus de fictif présenté comme réel) ; admin retiré du bundle public ; sortie rapide sûre ; Sira simulée étiquetée ; manifest + icônes ; polices/images ; ESLint/Vitest/CI ; ADR d'architecture ; contrats §10 en brouillon |
| **2 — Comptes et PWA publique** | Backend NestJS + PostgreSQL (User, Profile, Consent, auth, OTP 🤝) ; onboarding ; navigation mobile validée (Accueil/Conseils/Sira/Explorer/Profil) et sidebar desktop ; Accueil ; Profil & Paramètres réels ; service worker ; responsive 320→1920 |
| **3 — Services publics** | Santé & Conseils (recherche, filtres, capsules, sources, favoris) ; Campagnes & Soins (catégories, localité, dates, tarifs, inscriptions) ; Annuaire et pages publiques d'acteurs |
| **4 — Studio et validation** | Page publique Studio ; candidatures ONG/Expert/Structure ; documents privés ; app Admin séparée avec MFA ; décisions et audit ; dashboards ; publication campagnes et contenus avec circuit de validation |
| **5 — Sira, Lives, communauté** | Intégration de l'agent de l'équipe via les contrats ; interface conversationnelle réelle ; ActionIntents ; Lives (fournisseur de diffusion 🤝), replays ; communauté + modération + signalements ; canal WhatsApp 🤝 |
| **6 — Intégration et finalisation** | Tests de bout en bout, audit sécurité (OWASP, permissions), performance (budget bande passante), accessibilité (WCAG 2.2 AA), documentation, déploiement, démonstration complète |

---

## 14. Tests et critères d'acceptation par phase

| Phase | Critères d'acceptation |
|---|---|
| 1 | `npm run build` et `tsc` sans erreur ; CI verte ; app démarre sans erreur console ; chaque écran a une URL et le retour navigateur fonctionne ; aucune trace de directions B/C ; palette = tokens validés ; vitrine sans lien vers dashboard/admin ni contenu fictif présenté comme réel ; sortie rapide : aucune entrée d'historique ramenant à Care4All, titre neutre ; bundle initial vitrine < 150 Ko gzip, 2 familles de polices ; manifest valide (Lighthouse « installable ») ; aucun contenu masqué par la nav à 320/360/390/430 px |
| 2 | Inscription/connexion/déconnexion testées (unitaires + Playwright) ; un visiteur anonyme ne peut pas ouvrir Sira ni s'inscrire (vérifié **côté API**, pas seulement UI) ; consentements enregistrés et révocables ; suppression de compte effective ; navigation clavier complète ; Lighthouse accessibilité ≥ 95 |
| 3 | Recherche/filtres testés ; inscription à une campagne refusée si capacité atteinte ou inscription non autorisée ; aucune donnée privée d'acteur exposée par l'API publique (tests de sérialisation) ; fonctionnement en 3G simulée |
| 4 | Matrice de permissions testée exhaustivement (§3) ; un candidat en attente obtient 403 sur tout endpoint de dashboard ; justificatifs inaccessibles sans URL signée valide ; chaque décision génère un AuditLog ; admin inaccessible depuis le domaine public ; MFA obligatoire |
| 5 | Jeux de tests de sécurité Sira (cas A à E + variantes, fautes, langues) validés par un référent médical ; aucune action exécutée sans confirmation utilisateur ; ressources d'urgence correctes par pays ; historique respectant le consentement ; liaison WhatsApp explicite |
| 6 | Parcours V1-V3, S1-S6 et Sira A-E passent de bout en bout ; tests de pénétration sans faille critique ; WCAG 2.2 AA ; documentation d'exploitation ; démonstration validée |

---

## 15. Décisions nécessitant une validation humaine

> Mise à jour v2 : ✅ = tranché par le cadrage définitif ; ⏳ = toujours ouvert. Les nouvelles questions ouvertes sont en §17.9.

1. ⏳ **Accès au dépôt GitHub** : URL et droits ; confirmer que je dois travailler dans le dépôt et non dans cette copie locale. *(Bloquant pour le Lot 1.)*
2. ✅ **Accessibilité des couleurs** : pas de nouvelles couleurs ; règle d'usage en §6.
3. ✅ **Vitrine et PWA** : une seule application à routes (`/`, `/app`, `/studio`) — §17.5 ; l'admin reste séparée.
4. ✅ **Prototype pendant la transition** : la barre de démo et les raccourcis sont supprimés ; aucune démo cliquable publique.
5. ✅ **Sira avant l'intégration** : compte requis ; aucun simulateur présenté comme connecté ; aucune « réflexion » simulée (§17.6-D). Forme exacte de l'écran : voir §17.9.
6. **Accord grammatical de Sira** : le cahier des charges dit « un agent IA » ; le prototype dit « elle ». Choisir et appliquer partout.
7. **Langues** : liste cible pour le Togo (éwé, kabiyè… ?) et calendrier de validation linguistique.
8. **Contacts officiels d'urgence et VBG** par pays (le « 138 » du prototype n'est pas vérifié) et référent médical pour valider les contenus.
9. **Fournisseur d'OTP SMS**, de diffusion Live, d'hébergement et de stockage des justificatifs (localisation des données au regard du cadre béninois et togolais).
10. **Modèles IA** (Qwen, MedGemma) et hébergement du service Sira — 🤝 développeur IA.
11. **Communauté** : lecture publique sans compte, ou réservée aux connectés ?
12. **Section Opportunités / appels à projets** présente dans le prototype Studio mais absente du cahier des charges : la conserver ?
13. **Outil interne Typographie & glyphes** : le retirer ou le garder hors production pour tester les diacritiques ?

---

## 16. Ordre d'exécution proposé

> **Remplacé en v2 par le plan en 6 lots du §17.8.** Version initiale conservée ci-dessous pour mémoire.

1. **Toi** : me donner l'accès au dépôt GitHub (ou confirmer que `d:\Care4All` doit devenir le dépôt) et répondre aux décisions 1, 3, 4, 5.
2. **Moi** : inspecter le dépôt réel, comparer avec cette copie, mettre à jour ce rapport si nécessaire.
3. Créer la branche `fix/phase1-stabilisation` : import Motion, erreurs TS, padding mobile, bug Expert — petites corrections sans risque, une PR.
4. Branche `chore/tooling` : ESLint, Vitest, CI, `.gitignore`.
5. Branche `refactor/direction-a` : suppression B/C et comparateur, tokens validés, 2 polices, images optimisées.
6. Branche `feat/routing` : React Router, URLs, code-splitting, admin retiré du bundle.
7. Branche `fix/vitrine-conformite` : contenu conforme §2.1, slogan, écosystème, libellés.
8. Branche `fix/sortie-rapide-et-sira-mock` : sortie rapide sûre, Sira simulée étiquetée sans logique de mots-clés.
9. Branche `feat/pwa-manifest` : icônes, manifest, service worker minimal.
10. Avec les collaborateurs : ADR d'architecture + brouillons des contrats §10.2 et §10.3.
11. Revue de fin de Phase 1 par rapport aux critères du §14, puis lancement de la Phase 2.

---

## 17. Cadrage définitif v2 — Design A, parcours, routes, animations

### 17.1. Décisions confirmées 🔒

| Sujet | Décision |
|---|---|
| Direction artistique | **A — Premium HealthTech, seule et définitive.** B, C et tous les sélecteurs sont supprimés. |
| Identité | Plus Jakarta Sans + DM Sans ; palette du §6 ; assets officiels Care4All et Sira ; aucun dégradé ; style éditorial illustré, jamais un dashboard SaaS générique. |
| Vitrine | Portail institutionnel : mission, vision, écosystème, PWA, Sira, Santé & Conseils, Campagnes & Soins, Lives & Vidéos, Communauté, Annuaire, Studio, perspectives, FAQ. Slogan « La santé accessible, là où vous êtes. » **Deux actions principales seulement** : *Ouvrir Care4All* et *Découvrir Care4All Studio*. Aucun accès direct à un espace privé. |
| Studio | Landing professionnelle publique → candidature (profil → compte → infos pro → justificatifs → récapitulatif → soumission) → vérification → approbation → espace privé + page publique. Avant approbation : **suivi du dossier uniquement**. |
| Personnalisation ONG | Logo, bannière, couleur d'accent **encadrée** (choix dans une liste fermée compatible avec la Direction A et les contrastes), description, domaines, contacts publics, localisation, membres, campagnes, publications, Lives/vidéos/replays. |
| PWA | Ouverture navigateur ; installation facultative ; **4 écrans d'onboarding** ; puis Créer un compte / Se connecter / Explorer (si mode visiteur). Sira et inscriptions personnelles : **compte obligatoire** (MVP). |
| Navigation | Mobile : Accueil — Conseils — **Sira** (centre, portrait officiel) — Explorer — Profil. Desktop : Accueil, Santé & Conseils, Campagnes & Soins, Lives & Vidéos, Communauté, Annuaire Santé, Sira, Profil, Paramètres. |
| Animations | **Composante officielle du design.** Motion for React (déjà installé, v12.43) ; pas de nouvelle bibliothèque. |
| Admin | Privée, séparée, hors de l'application publique. |
| Git | Dépôt GitHub commun, branche dédiée, jamais de fusion directe dans `main`. |

### 17.2. Composants existants à conserver

| Composant / fichier | Conserver | Adaptation nécessaire |
|---|---|---|
| `SiraPortrait.tsx` | ✔ intégralement (portrait officiel exclusif, repli « SIRA ») | Retirer la prop `direction` ; lire les tokens ; images optimisées (`srcset`) |
| `EditorialIllustrations.tsx` (5 SVG en aplats) | ✔ | Supprimer les 10 branches B/C ; tokens A ; `role="img"` + titre quand l'illustration porte du sens |
| Assets `public/assets/*` | ✔ jamais remplacés | Déclinaisons WebP/AVIF 64/256/768 px ; icônes PWA carrées dérivées du logo |
| `PwaLearnView.tsx` (capsules, diapositives, favoris, audio) | ✔ base de **Santé & Conseils** | Renommage, recherche/filtres, données via API |
| `PwaActivitiesView.tsx` (filtres, fiche, consentement explicite) | ✔ base de **Campagnes & Soins** | Nouvelles catégories (§5.5 du cahier), localité, tarification ; inscription réelle via API |
| `PwaSiraView.tsx` : bulles, sources, carte « récapitulatif avant action », confirmation/annulation, réglages langues & historique | ✔ composants d'interface | **Supprimer `handleSend` à mots-clés** ; brancher sur le contrat §10.3 ; langues non validées affichées comme telles |
| `PwaShell.tsx` : sidebar, nav mobile avec Sira centrale, Profil (favoris, inscriptions, préférences, suppression), espace Protection | ✔ découpé en layout + pages | Nouvelle nav, padding bas, sortie rapide réécrite |
| `StudioView.tsx` : stepper Expert, `STATUS_LABELS`, cartes ONG/Expert/Structure | ✔ base du parcours de candidature | Bug de saisie ; parcours ONG et Structure à créer ; dashboards déplacés derrière `/studio/espace` |
| `VitrineView.tsx` : hero, Mission/Problème/Solution, Sira, Apprendre, FAQ accordéon, menu mobile, footer | ✔ structure éditoriale | Contenu à mettre en conformité (§17.3) ; nouvelles sections Écosystème, Lives, Communauté, Annuaire, Perspectives |
| `AdminSeparateView.tsx` (file d'examen, décisions, journal) | ✔ comme **maquette de référence** pour la future app Admin | **Retiré de l'application publique** ; déplacé hors du bundle |
| `AuthContext.tsx` | ✔ forme de l'API (`useCareAuth`) | Profils démo et `loginStudioCustom` (authentification simulée) **supprimés** ; client branché sur le backend |
| `mockData.ts` | ✔ **uniquement comme jeux de test** | Déplacé dans `src/__fixtures__/` ; jamais importé par une page publique |
| `types/care4all.ts` | ✔ partiellement (statuts, entités) | Retirer `DirectionId`, `DirectionConfig`, `SpaceId` ; à terme générés depuis l'OpenAPI |
| `index.css` : typographie fluide, safe areas, reduced-motion, focus visible | ✔ | Retirer `* {max-width:100%}` et le `min-height` global ; tokens Tailwind 4 `@theme` |

### 17.3. Éléments A/B/C et de démonstration à retirer

| Élément | Emplacement | Dépendances vérifiées |
|---|---|---|
| Barre noire (sélecteur A/B/C, raccourcis Vitrine/PWA/Studio/Typo/Admin, upload portrait Sira, bandeau « Direction ») | `App.tsx:85-195` | Seuls consommateurs : `showDevBar`, `directionId`, `fileInputRef`, `handlePortraitUpload`, `siraPortraitUrl` — tous supprimables |
| État `showDevBar` et prop `onToggleDevBar` | `App.tsx:24, 215` ; `VitrineView.tsx:33, 42` | Aucune autre utilisation |
| Upload local du portrait de Sira (`siraPortraitUrl` / `customUrl`) | `App.tsx`, passé à 4 composants | Les assets officiels sont présents ; la prop devient inutile |
| Directions B et C | `theme/directions.ts:59-168` | Référencées uniquement via `DIRECTIONS[directionId]` dans `App.tsx` |
| `FONT_CANDIDATES` et `TypographyLab` (« Typo & Glyphes ») | `directions.ts:171-253`, `TypographyLab.tsx` | Uniquement `App.tsx:236` ; fichier **conservé hors app** si l'outil interne de test des diacritiques est retenu (§15 point 13) |
| **36 tests `direction.id === …`** | 9 fichiers (Illustrations 10, Sira 6, Vitrine 6, Typo 3, Learn 3, Shell 3, Studio 2, Portrait 2, Activities 1) | Remplacés par les valeurs fixes de la Direction A |
| Prop `direction` (`DirectionConfig`) transmise partout | ~25 appels | Remplacée par des **tokens statiques** (Tailwind `@theme` + `ui/tokens.ts`) : supprime le prop drilling |
| Champs `code`, `name`, `tagline`, `fontPairLabel`, `rationale`, `motion.label` | `DirectionConfig` | Affichés seulement dans la barre de démo et en vitrine (l.214, 797) |
| 7 familles de polices non retenues | `index.html` | Utilisées seulement par B, C et TypographyLab |
| Badge public « Direction A — Premium HealthTech » | `VitrineView.tsx:214, 797` | — |
| Accès directs aux dashboards (`studioRole: 'ong' / 'structure' / 'opportunites'`) | `VitrineView.tsx:690-692, 820` ; sidebar Studio | Deviennent des ancres de la landing Studio |
| Authentification simulée (MFA « 482910 », `loginStudioCustom`, profils démo, « OTP vérifié ») | `AdminSeparateView.tsx`, `AuthContext.tsx`, `StudioView.tsx:356` | Retirée ; formulaires réels en attente du backend |
| Fictif présenté comme réel en vitrine (campagnes, partenaires, « WhatsApp connecté », « Connecteur API préparé ») | `VitrineView.tsx:477-485, 567, 648` | Remplacé par des présentations de fonctionnalités, sans chiffres ni noms |
| Boutons « Retour » `window.history.back()` | 7 occurrences | Liens de route explicites |

**Sauvegarde préalable obligatoire** : commit de l'état actuel sur une branche `archive/prototype-phase1` + tag `prototype-phase1`, avant toute suppression.

### 17.4. Bugs à corriger (re-vérifiés le 01/12 — code inchangé depuis l'audit)

| # | Bug | Fichier | Lot |
|---|---|---|---|
| 1 | Import `AnimatePresence`/`motion` manquant → écran blanc ; 6 erreurs TS | `App.tsx:2`, `VitrineView.tsx:42,48` | 2 |
| 2 | Sortie rapide non discrète | `PwaShell.tsx:64-95` | 2 |
| 3 | Routage Sira par mots-clés (sextorsion → collecte de sang ; dépression → VBG) ; pas de gestion d'urgence | `PwaSiraView.tsx:78-144` | 2 (retrait) / 6 (agent réel) |
| 4 | Admin dans le bundle public | `App.tsx:10, 238` | 2 |
| 5 | Nav mobile masquant le bas des pages | `PwaShell.tsx:131` | 2 |
| 6 | Saisie Spécialité qui duplique « (6 ans) » | `StudioView.tsx:377` | 2 |
| 7 | Retour navigateur quittant le site ; pas d'URL | Global | 4 |
| 8 | Manifest : icône 819×1024 déclarée 512×512, pas de 192 ni maskable, `theme_color` ancien violet | `public/manifest.webmanifest` | 3 |
| 9 | 9 polices, images non optimisées, bundle unique 547 Ko | `index.html`, `public/assets` | 3-4 |
| 10 | Accessibilité : `<div onClick>`, labels non liés, CSS globales abusives | Plusieurs | 3 puis continu |
| 11 | Préférences Profil sans effet (contraste, notifications) | `PwaShell.tsx:653` | 3 (masquer) / 6 (réel) |

### 17.5. Routes à créer

Une seule application React Router (`createBrowserRouter`), chargement paresseux par zone (`/`, `/app`, `/studio`). L'admin n'en fait **pas** partie.

| Route | Écran | Accès | Origine |
|---|---|---|---|
| `/` | Vitrine | Public | `VitrineView` refondu |
| `/app` | Accueil PWA (→ `/app/onboarding` à la première visite) | Public | Accueil de `PwaShell` |
| `/app/onboarding` | 4 écrans | Public | Onboarding existant (3 écrans) étendu |
| `/app/connexion` | Connexion | Public | **Nouveau** |
| `/app/inscription` | Création de compte | Public | **Nouveau** |
| `/app/sante-conseils` · `/:slug` | Bibliothèque · capsule/article | Public | `PwaLearnView` |
| `/app/campagnes` · `/:id` | Campagnes & Soins · fiche | Public ; inscription = compte | `PwaActivitiesView` |
| `/app/lives` · `/:id` | Lives & Vidéos · détail/replay | Public ; questions = compte | **Nouveau** |
| `/app/communaute` · `/:postId` | Fil · publication | Lecture : ⏳ §17.9 ; écriture = compte | **Nouveau** |
| `/app/annuaire` · `/:slug` | Annuaire · page publique d'acteur | Public | Annuaire démo étendu |
| `/app/explorer` | Hub mobile (Campagnes, Lives, Communauté, Annuaire) | Public | **Nouveau — ajout proposé** : l'onglet « Explorer » de la nav mobile doit pointer quelque part |
| `/app/sira` | Conversation Sira | **Compte** (sinon → `/app/connexion?suite=/app/sira`) | `PwaSiraView` |
| `/app/profil` | Profil, inscriptions, favoris | **Compte** | Profil existant |
| `/app/parametres` | Langue, accessibilité, notifications, confidentialité, sécurité | **Compte** | **Nouveau — ajout proposé** : prévu dans la nav desktop, absent de la liste des routes |
| `/app/aide` | Aide & Protection (VBG, sextorsion) | Public | Espace Protection existant — **ajout proposé** : doit rester accessible **sans compte** et en un geste |
| `/studio` | Landing professionnelle | Public | **Nouveau** (éléments de la présentation `StudioView`) |
| `/studio/connexion` | Connexion Studio | Public | **Nouveau** |
| `/studio/inscription` · `/:type` · `/:type/etape/:n` | Choix du profil · parcours ONG / Expert / Structure | Compte (créé dans le parcours) | Stepper Expert existant ; ONG et Structure **nouveaux** |
| `/studio/suivi` | Suivi du dossier | Candidat | Étape 8 du stepper existant |
| `/studio/espace/*` | Espace professionnel (profil, campagnes, contenus, Lives, équipe, paramètres…) | **Approuvé uniquement** | Aperçus dashboards existants |
| `*` | Page 404 illustrée | Public | **Nouveau** |

Les gardes de route côté front (`RequireAuth`, `RequireApproved`) servent **uniquement** l'ergonomie ; chaque donnée reste protégée par l'API (403). URL stables et partageables, retour navigateur correct, défilement restauré (`ScrollRestoration`).

### 17.6. Stratégie d'animations avec Motion

#### Fondations (module `ui/motion`)

**Tokens** — source unique, garantie de cohérence vitrine / PWA / Studio :

| Token | Valeur | Usage |
|---|---|---|
| `duration.micro` | 0,15 s | Survol, pression, bascule, case cochée |
| `duration.base` | 0,25 s | Changement de page, menu/sidebar, filtres |
| `duration.editorial` | 0,45 s | Apparitions de sections, hero, illustrations |
| `ease.standard` | `[0.22, 1, 0.36, 1]` | Courbe signature de la Direction A (déjà présente dans le prototype) |
| `ease.exit` | `[0.4, 0, 1, 1]` | Sorties, plus courtes que les entrées |
| `distance.sm / md / lg` | 8 / 16 / 24 px | Déplacements courts uniquement |
| `stagger` | 0,06 s (≈ 6 éléments animés max par groupe) | Listes, grilles de cartes |
| `spring.indicator` | stiffness 500, damping 40 | Indicateur d'onglet actif — **sans rebond visible** |

**Primitives réutilisables** (aucune animation écrite « à la main » dans les pages) :

| Primitive | Rôle | API Motion |
|---|---|---|
| `<Reveal>` | Apparition d'un bloc à l'entrée dans la fenêtre, **une seule fois** | `whileInView`, `viewport={{ once: true, amount: 0.2 }}` |
| `<Stagger>` / `<StaggerItem>` | Entrée décalée des enfants d'une section | `variants` + `staggerChildren` |
| `<PageTransition>` | Fondu glissé entre routes (sortie ~150 ms, entrée ~250 ms) | `AnimatePresence` + clé = `pathname` |
| `<ActiveIndicator>` | Pastille de l'onglet actif (nav mobile, sidebar, filtres) | `layoutId` |
| `<Sheet>` | Menu mobile, sidebar, panneaux | `AnimatePresence` + `x` / `opacity` |
| `<StepTransition>` | Onboarding, candidatures Studio, capsules — sens avant/arrière | `custom={sens}` + variants |
| `<Progress>` | Barres de progression | `scaleX` (pas `width`) |
| `<Collapse>` | FAQ, catégories, champs conditionnels | hauteur animée courte, contenu toujours dans le DOM |
| `<Feedback>` | Confirmation (inscription réelle, soumission, publication) | coche dessinée `pathLength` + fondu |
| `<Pressable>` | Retour tactile des boutons et cartes | `whileTap={{ scale: 0.98 }}` ; survol `y: -2` sur les cartes seulement |

#### Application par zone

| Zone | Animations retenues | Garde-fous |
|---|---|---|
| **A. Vitrine** | Hero : titre → paragraphe → CTA en décalé, illustration révélée juste après ; chaque section = un `<Reveal>` + `<Stagger>` sur ses cartes ; survol boutons/cartes ; menu mobile `<Sheet>` ; header qui se compacte et prend son filet après ~24 px de défilement ; transitions entre grandes parties par aplats colorés qui glissent à l'entrée | **Hero visible dès le premier rendu**, même avant l'exécution du JS (§17.7) ; un seul déclenchement par section ; rien ne bouge en continu |
| **B. Onboarding** | `<StepTransition>` horizontal ; illustration qui précède le texte de ~60 ms ; points de progression `layoutId` ; balayage tactile (`drag="x"`) | Suivant/Passer **cliquables pendant la transition** ; « Passer » toujours visible ; pas de blocage `mode="wait"` sur les contrôles |
| **C. Navigation PWA** | `<ActiveIndicator>` ; `<PageTransition>` ; résultats de recherche en décalé court ; chips de filtres animées ; états vides illustrés avec une seule entrée douce | Transition de page ≤ 250 ms ; consultation rapide jamais ralentie |
| **D. Sira** | Message utilisateur depuis la droite, réponse depuis la gauche ; cartes de résultats en décalé ; transition carte → fiche campagne ; `<Feedback>` à la confirmation | **Indicateur de traitement lié à la vraie requête** (affiché pendant l'appel, retiré à la réponse ou à l'erreur) ; **aucune animation de « réflexion »** tant que le backend n'est pas branché ; aucun délai artificiel |
| **E. Campagnes & contenus** | Catégories en décalé ; ouverture de fiche (expansion depuis la carte ou panneau) ; `<StepTransition>` entre diapositives ; changement de mois du calendrier en glissement horizontal ; `<Feedback>` après inscription **confirmée par le serveur** | La confirmation n'apparaît qu'après la réponse API |
| **F. Communauté** | Réaction : léger `scale` de l'icône ; commentaires entrants en fondu ; ouverture de publication ; filtres animés ; résultat de modération en fondu + message | Jamais d'animation sur un texte en cours de lecture |
| **G. Studio** | Hero professionnel (même grammaire que la vitrine) ; cartes ONG/Expert/Structure avec état sélectionné animé ; `<StepTransition>` ; `<Progress>` ; champs conditionnels en `<Collapse>` ; messages de validation ; squelettes de chargement des espaces ; `<Sheet>` sidebar ; modales de confirmation ; statut brouillon → soumis → publié en fondu croisé | Les erreurs de formulaire n'entraînent aucun déplacement du bouton de soumission (espace réservé) |

#### Mouvement réduit (`prefers-reduced-motion`)

- Conserver `<MotionConfig reducedMotion="user">` (déjà en place) : Motion désactive alors les animations de position et d'échelle mais **garde les fondus d'opacité**, donc les changements d'état restent perceptibles.
- `useReducedMotion()` dans les primitives : distances à 0, pas de décalage, pas de compactage animé du header, pas de défilement doux, balayage remplacé par les boutons.
- Règle CSS globale existante conservée pour les transitions Tailwind.
- Test systématique dans les deux modes (critère 5 du §17.10).

### 17.7. Impacts potentiels sur les performances et mesures

| Risque | Impact | Mesure |
|---|---|---|
| Poids de Motion (composant `motion` complet) | Plusieurs dizaines de Ko par zone | `LazyMotion` + composants `m` ; fonctionnalités `domAnimation` par défaut ; `domMax` (nécessaire à `layoutId` et au balayage) **chargé à la demande** dans la PWA et Studio. Gain mesuré au Lot 5 (`rollup-plugin-visualizer`, outil de développement uniquement). |
| Contenu invisible avant hydratation (`initial={{ opacity: 0 }}`) | Sur connexion lente, la vitrine resterait **blanche** jusqu'au chargement du JS — inacceptable pour le public cible | Hero et premier écran **jamais masqués** au rendu initial ; révélations réservées aux sections sous la ligne de flottaison, une fois le JS chargé |
| Décalages de mise en page (CLS) | Contenu qui saute | Animer uniquement `opacity` et `transform` ; `width`/`height` sur toutes les images ; espace réservé aux erreurs et squelettes |
| Animation de `height: auto` | Recalculs de mise en page | Limitée aux petits blocs, ≤ 250 ms |
| Ombres, flou, filtres animés | Coût GPU, batterie | Interdits en animation : les ombres pleines de la Direction A restent fixes, seule la carte se translate |
| Nombreux observateurs de défilement | Batterie, saccades | Un `<Reveal>` par section, pas par élément ; `once: true` |
| Header lié au défilement | Re-rendus à chaque image | `useScroll` + `useMotionValueEvent` avec seuil : un seul changement d'état |
| Images et illustrations | Poids principal | WebP/AVIF, `srcset`, `loading="lazy"` sous la ligne de flottaison, SVG inline pour les illustrations éditoriales |
| Polices | 9 familles aujourd'hui | 2 familles, graisses limitées, sous-ensembles latin + latin-ext (diacritiques fon/yoruba à vérifier), `font-display: swap`, préchargement des fichiers critiques |
| Code | Bundle unique de 547 Ko | Découpage par zone et par route (`lazy`) |

**Budgets proposés** (à valider au Lot 3 ; mesurés en 4G lente simulée, mobile milieu de gamme) :

| Indicateur | Vitrine | PWA (première vue) |
|---|---|---|
| JS initial (gzip) | ≤ 120 Ko | ≤ 170 Ko |
| LCP | ≤ 2,5 s | ≤ 3 s |
| CLS | ≤ 0,05 | ≤ 0,05 |
| INP | ≤ 200 ms | ≤ 200 ms |
| Images au-dessus de la ligne de flottaison | ≤ 150 Ko | ≤ 100 Ko |

### 17.8. Plan des modifications par lots

Chaque lot = une branche, une ou plusieurs PR vers une branche d'intégration (`develop` ou équivalent du dépôt), **jamais** directement dans `main`. Chaque PR : build, typecheck, lint et tests verts ; captures aux 8 largeurs ; vérification en mouvement réduit.

| Lot | Branche(s) | Contenu | Prérequis | Livrable vérifiable |
|---|---|---|---|---|
| **1 — Sauvegarde, dépôt, audit** | `archive/prototype-phase1` (+ tag) | Clonage du dépôt commun ; comparaison avec cette copie ; identification des modules Sira/WhatsApp ; sauvegarde du prototype ; mise à jour de ce rapport en cas d'écarts | **URL et accès GitHub** | Rapport d'écarts ; tag de sauvegarde |
| **2 — Bloquants et fonctions sensibles** | `fix/lot2-stabilisation` | Import Motion et erreurs TS ; padding mobile ; bug Expert ; **sortie rapide sûre** ; **retrait du routage Sira par mots-clés** (écran conforme §17.6-D) ; admin retiré de l'app publique ; authentification simulée retirée | Lot 1 | App qui démarre ; `npm run build` vert ; aucun accès admin public |
| **3 — Nettoyage et Direction A** | `refactor/lot3-direction-a` | Suppression barre de démo, B/C, sélecteurs, 36 branches conditionnelles, prop `direction` ; tokens `@theme` (palette validée + règle de contraste) ; 2 polices ; images et icônes PWA optimisées ; manifest ; ESLint + Vitest + CI | Lot 2 | Aucune trace de B/C (`grep`) ; contrastes AA ; budgets mesurés |
| **4 — Routes et parcours d'entrée** | `feat/lot4-routes`, `feat/lot4-vitrine`, `feat/lot4-studio-landing`, `feat/lot4-onboarding` | React Router (§17.5) ; vitrine conforme (nouvelles sections, slogan, 2 CTA) ; landing Studio ; onboarding 4 écrans ; écrans connexion/inscription (UI en attente du backend) ; nouvelle navigation PWA ; 404 | Lot 3 ; maquettes et illustrations (§17.9) | Toutes les URL fonctionnent ; retour navigateur correct ; aucun lien vers un espace privé depuis `/` |
| **5 — Système d'animations** | `feat/lot5-motion` | Tokens et primitives `ui/motion` ; `LazyMotion` ; application à la vitrine, puis à la PWA et à Studio au fil des pages | Lot 4 (vitrine) | Critères §17.10 validés sur la vitrine, puis sur chaque page livrée |
| **6 — Fonctionnalités, intégrations, qualité** | Une branche par fonctionnalité | Backend NestJS + PostgreSQL et authentification ; Santé & Conseils, Campagnes & Soins, Annuaire, pages d'acteurs ; candidatures ONG/Expert/Structure, suivi, espaces pro ; admin séparée ; Lives, Communauté ; intégration Sira et WhatsApp **avec leurs auteurs** ; tests E2E, responsive, performance, accessibilité | Lots 1-5 ; contrats §10 validés | Critères §14 par phase |

Correspondance avec les phases du §13 : Lots 1 à 5 ≈ Phase 1 (+ amorce de la navigation de la Phase 2) ; Lot 6 = Phases 2 à 6.

### 17.9. Questions encore ouvertes

1. ⏳ **Dépôt GitHub** : URL et accès (bloquant pour le Lot 1). *Mise à jour 03/12 : dépôt Git local initialisé par le porteur, qui gère lui-même les push.*
2. ⏳ **Maquettes validées** (Studio, onboarding, vitrine) — *mise à jour 03/12 : maquettes de la landing Studio et du dashboard ONG reçues et intégrées ; photographies HD originales encore attendues* : le cadrage demande une fidélité « à la maquette validée », mais aucune maquette n'est présente dans le projet (seuls le logo et 3 visuels de Sira existent). Fichiers Figma, PNG ou PDF à fournir.
3. ⏳ **Illustrations de l'onboarding et du hero Studio** : illustrations officielles à venir (personnages africains représentatifs), ou illustrations éditoriales SVG existantes en attendant ?
4. ⏳ **Mode visiteur** dans la PWA au MVP (consultation sans compte de Santé & Conseils, Campagnes, Annuaire) ? *Recommandé : oui — conforme au cas V2 et à l'accès libre à l'information.*
5. ⏳ **Connexion/inscription avant le backend** : formulaires visibles mais désactivés (« Ouverture prochaine »), ou masqués ?
6. ⏳ **Écran Sira avant l'intégration de l'agent** : aperçu d'interface étiqueté « agent non connecté », ou présentation de Sira sans zone de saisie ?
7. ⏳ **Routes ajoutées** `/app/explorer`, `/app/parametres`, `/app/aide` : à confirmer.
8. ⏳ **Couleurs d'accent des ONG** : proposition = les 5 couleurs de marque, avec la règle de contraste du §6.
9. ⏳ Points 6 à 13 du §15 (accord grammatical de Sira, langues du Togo, contacts d'urgence par pays, fournisseurs, modèles IA, communauté publique, Opportunités, outil Typographie).

### 17.10. Critères de validation des animations (chaque livraison UI)

| # | Critère | Vérification |
|---|---|---|
| 1 | Les animations renforcent la hiérarchie visuelle | Revue design : l'ordre d'apparition suit l'ordre de lecture |
| 2 | Fluidité mobile et desktop | Profil Performance Chrome, CPU ralenti ×4 : pas d'image > 50 ms pendant les animations |
| 3 | Interactions immédiatement utilisables | Clic sur un CTA pendant son entrée → action exécutée |
| 4 | Aucun contenu inaccessible pendant l'animation | Lecteur d'écran et clavier pendant les transitions ; rien de masqué sans JS au-dessus de la ligne de flottaison |
| 5 | `prefers-reduced-motion` respecté | Émulation DevTools + test Playwright dédié : aucun déplacement, changements d'état visibles |
| 6 | Performances sur appareils modestes | Lighthouse mobile ; budgets §17.7 ; test sur un vrai Android d'entrée de gamme |
| 7 | Cohérence vitrine / PWA / Studio | Toutes les animations passent par les tokens et primitives `ui/motion` (revue de code : aucune durée ou courbe codée en dur) |
| 8 | Direction A respectée | Revue design : palette, typographies, aplats, aucun dégradé |

**Définition de « terminé » pour une page** : fonctionnelle **et** conforme visuellement **et** transitions validées (critères 1-8) **et** responsive aux 8 largeurs (320, 360, 390, 430, 768, 1024, 1440, 1920) **et** accessible (clavier, contrastes, labels, mouvement réduit) **et** acceptable en connexion lente.

---

## 18. Décision d'architecture backend — NestJS + PostgreSQL (03/12/2026) 🔒

### 18.1. Décision

| Élément | Choix retenu |
|---|---|
| Frontend | **React + TypeScript + Vite** (Tailwind CSS, Motion for React, React Router) — prototype actuel conservé, **pas de migration vers Next.js** |
| Backend métier | **NestJS** (TypeScript) |
| Base de données | **PostgreSQL** |
| API | **Une API REST commune** (`/api/v1`) pour la PWA, Studio et l'Admin ; schéma OpenAPI généré par `@nestjs/swagger` |
| Authentification | Sessions par cookies HTTP-only posés par NestJS ; rôles et autorisations vérifiés côté serveur (RBAC + appartenance à une organisation) ; MFA obligatoire pour l'Admin |
| Fichiers privés (justificatifs) | Stockage objet privé, accès par URL signée de courte durée, jamais exposés dans une page publique |
| Environnement | **Développement local uniquement** (VS Code + Claude Code). Aucun déploiement ; push GitHub effectués par le porteur du projet |

### 18.2. Historique de la décision

- **v1 et v2 du rapport (30/11 et 01/12/2026)** : le backend recommandé était **Django REST Framework + PostgreSQL**, avec des tests `pytest`.
- **02/12/2026** : le porteur du projet a fixé **NestJS + PostgreSQL** comme backend métier, en écartant explicitement Django et Next.js.
- Les sections 8, 10, 12, 13 et 17.8 ont été mises à jour. Le modèle de données (§9), les endpoints (§10.1) et les principes d'architecture (§8.1) restent valables : seul le framework change.

### 18.3. Conséquences

1. **Langage unique TypeScript** côté frontend et backend : les DTO pourront être partagés (paquet `@care4all/contrats` ou génération depuis l'OpenAPI). Amorce actuelle : `src/api/studio/contrats.ts`.
2. **ORM à choisir** 🤝 : Prisma ou TypeORM. À décider avant la création du module `backend/`.
3. **Tests backend** : Jest + Supertest sur une base PostgreSQL de test.
4. **Sira et WhatsApp** : aucun changement pour les collaborateurs. Le backend expose les « outils Sira » (§10.2) et la passerelle de canaux (§10.3) ; la technologie du service Sira reste celle de l'équipe IA.
5. **Cycle de publication Studio → PWA**, porté par l'API commune :
   - l'organisation crée un **brouillon** dans Studio ;
   - elle le **soumet** ;
   - un administrateur habilité l'**approuve** ou le **refuse** (avec audit) ;
   - le contenu **publié** apparaît automatiquement dans Campagnes & Soins, sur la page publique de l'organisation et dans la recherche.
6. **Frontend prêt** :
   - client `src/api/http.ts` : `VITE_API_URL`, cookies, erreurs typées ;
   - contrats Studio ;
   - protection des routes (`RouteProtegee`).
   - Sans `VITE_API_URL`, chaque appel échoue explicitement (`ServiceNonConnecteError`) : aucune réponse ni connexion n'est simulée.

### 18.4. Points ouverts

- 🤝 ORM (Prisma ou TypeORM), hébergement futur de PostgreSQL et du stockage objet.
- 🤝 Fournisseur OTP (SMS) et d'e-mails transactionnels.
- 🤝 Structure définitive du dépôt (monorepo §8.3 ou dépôts séparés), à décider avec le porteur.

