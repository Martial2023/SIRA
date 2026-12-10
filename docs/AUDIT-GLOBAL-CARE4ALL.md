# Care4All — Audit global

> Date : 6 décembre 2026 · Branche `dev` · Projet `D:\Care4All` · Aucun commit, push ni déploiement.
> Documents associés : `ETAT-AVANCEMENT-CARE4ALL.md` (matrice), `PARCOURS-ET-ROUTES-CARE4ALL.md`, `ENVIRONNEMENT-TEST-CARE4ALL.md`, `ROADMAP-CARE4ALL.md`.
> Captures : `docs/captures-audit/planche-390.webp` et `planche-1440.webp` (23 écrans, mode aperçu).

---

## 1. Résumé général

Care4All est aujourd'hui **un frontend avancé sans backend**.

- **Ce qui est construit et testé** :
  - le site vitrine complet, dont le nouveau Hero ;
  - la présentation publique de Care4All Studio, le choix du profil et les candidatures en plusieurs étapes ;
  - l'espace Studio : tableau de bord, éditeur de page publique, prévisualisation ;
  - la PWA des lots A, B et C : onboarding, authentification (interface), accueil, Explorer, Santé & Conseils avec fiches et lecteur, Sira (interface), Aide & Protection ;
  - la protection des routes et le mode aperçu.
- **Ce qui ne fonctionne pas encore** : tout ce qui exige un serveur. Connexion, inscription, candidature, enregistrement, favoris, inscriptions aux campagnes, Sira. **NestJS n'existe pas**, ni dans ce projet ni ailleurs sur le disque.
- **Ce qui n'est pas commencé** :
  - côté PWA : Lives & Vidéos, Communauté, Paramètres, notifications, mode hors ligne ;
  - les 8 modules secondaires de l'espace Studio ;
  - l'administration réelle et WhatsApp.
- **Ce qui est à corriger** : trois écrans privés de la PWA (Campagnes, Annuaire, Profil) contiennent des données de démonstration codées en dur, **y compris dans la version publiée**. On y trouve une inscription « confirmée » en simulation locale et un favori pré-rempli. Ces écrans sont protégés, donc inaccessibles aujourd'hui sans backend, mais ils doivent être corrigés avant de brancher de vrais comptes.

---

## 2. Environnement constaté

| Élément | Valeur |
|---|---|
| Node.js / npm | 22.18.0 / 11.6.4 |
| Frontend | React 19.1, TypeScript 5.8, Vite 6.3, Tailwind CSS 4.1, Motion 12, React Router 7.6, lucide-react |
| Tests | Vitest 4 (jsdom), Playwright 1.65 (Chrome), 2 projets : `publique` (build normal) et `apercu` (build d'aperçu) |
| Backend NestJS | **Absent** (aucun `@nestjs/*`, aucun dossier `api/`, rien dans `D:\`) |
| PostgreSQL / ORM / migrations | **Absents** |
| Ancien backend | `D:\Projet_santé_backend\care4all_api` : **Django** (apps accounts, campaigns, chatbot, discussions, education, screenings, notifications_app ; SQLite vide). Hors architecture cible : non utilisé, non modifié |
| Autres projets sur le disque | `D:\Projet_santé` (Next.js), `D:\Projets_santé_front` (Flutter), `D:\CARE4ALL-prototype` (HTML) : anciens prototypes, non utilisés |
| Sira | `D:\Sira_agent` : agent Python + Google Gemini (examiné en lecture seule, voir §6) |
| WhatsApp | Aucun code |
| Sauvegarde | `D:\Care4All-SAUVEGARDE` (sauvegardes avant chaque lot) |

---

## 3. État des modules (synthèse)

La matrice complète, ligne par ligne, est dans `ETAT-AVANCEMENT-CARE4ALL.md`.

| Domaine | Terminé et vérifié | Fonctionnel en démonstration | En attente de backend | À corriger | Non commencé |
|---|---|---|---|---|---|
| Vitrine | En-tête, Hero, cartes, sections, FAQ, pied de page | — | Campagnes publiées | — | — |
| PWA | Lancement, onboarding, Explorer, protection des routes, manifest | Accueil, Santé & Conseils, fiche, lecteur | Inscription, connexion, oubli, favoris, Sira | Campagnes, Annuaire, Profil | Déconnexion, notifications, Lives, Communauté, Paramètres, calendrier, hors ligne |
| Studio | Présentation, choix du profil | Suivi, tableau de bord, éditeur, prévisualisation | Candidature, connexion, enregistrement de page | Gestion d'erreur de l'espace | 8 modules secondaires, déconnexion |
| Administration | — | Prototype de modération (aperçu) | — | — | Application réelle |
| Backend / Sira / WhatsApp | — | — | — | — | NestJS, PostgreSQL, intégration Sira, WhatsApp |

### 3.1. Vérifications demandées sur la vitrine

| Point | Résultat |
|---|---|
| Hero fidèle à la maquette validée (photo de la jeune femme et bulles) | Oui (`vitrine-hero.spec.ts`, comparaison faite au lot Hero). En attente de votre validation |
| Aucune icône de moustique | Vérifié : aucun pictogramme moustique dans `src/` |
| Logo officiel | Le nom est composé en HTML aux couleurs du logo. Le **symbole est provisoire** : c'est un recadrage du logo complet (`Care4AllBrand.tsx`) |
| Textes et boutons en vrais composants React | Oui (titres, actions, cartes testés par rôle et par nom accessible) |
| Animations actives | Oui (`animations.spec.ts`, `vitrine-hero.spec.ts` : enregistrement de l'animation et mouvement réduit) |
| Pas de débordement mobile | Oui, de 320 à 1920 px |
| Badges de sections petits, lisibles, contrastés | Oui (contrastes vérifiés au lot sections) |
| Aucun accès exposé aux espaces privés | Oui : aucun lien vers `/studio/espace`, `/app/*` privé ou une administration depuis la vitrine |

### 3.2. Vérifications demandées sur le Studio

Tous les écrans existent et s'affichent. En version normale, l'espace d'une organisation n'est **jamais** accessible sans session : redirection vers `/studio/connexion`, vérifiée par `parcours.spec.ts` et `securite-apercu.spec.ts`. En mode aperçu, il n'est ouvert qu'aux profils fictifs « approuvés ».

---

## 4. Problèmes classés

Format : description, fichiers, preuve, gravité, solution, dépendances, tests.

### P0 — Bloquant ou risque de sécurité critique

**Aucun P0 ouvert.**

Un P0 a été trouvé **et corrigé pendant l'audit** :

- **Description** : après la consolidation du mode aperçu, le build publié contenait du code d'aperçu : la bannière et le prototype de modération comme fichiers séparés, et les profils fictifs dans `index.js`. Ce code n'était pas activable, car `MODE_APERCU` valait `false`, mais il était livré.
- **Cause** : des `lazy(() => import(...))` inconditionnels, et deux branches non conditionnées par `MODE_APERCU` (`RouteProtegee.tsx`, `prenomSession`).
- **Correction** : les imports et les branches sont maintenant conditionnés par `MODE_APERCU`.
- **Preuve** : le nouveau script `npm run verifier:public` a d'abord signalé 8 marqueurs dans le build, puis **0** après la correction.

### P1 — Fonction essentielle incomplète ou défaillante

| Id | Description | Fichiers | Preuve | Solution | Dépendances | Tests |
|---|---|---|---|---|---|---|
| P1-01 | Données de démonstration codées en dur dans des écrans privés de la **version publiée** : activités de Campagnes, 3 contacts de l'Annuaire (téléphones « démo »), préférences du Profil | `PwaActivitiesView.tsx`, `PwaShell.tsx:115-140`, `data/mockData.ts` | `SIMULATED_ACTIVITIES` est importé sans condition. Les chaînes `[Démo]` sont présentes dans `dist/assets` | Même schéma que Santé & Conseils : API, sinon démonstration en aperçu seulement, sinon état vide honnête | Contrats `/public/campagnes`, `/public/annuaire` (déjà définis) | Étendre `verifier:public` à `SIMULATED_ACTIVITIES` et « [Démo] » ; e2e version publiée |
| P1-02 | **Pas de déconnexion** : aucun bouton dans la PWA ; celui du Studio est désactivé ; `POST /auth/deconnexion` n'est jamais appelé | `PwaShell.tsx`, `StudioEspace.tsx:227`, `api/auth.ts:44` | `grep deconnexion src/` | Bouton dans Profil et Studio, appel du contrat, retour à `/` | N1 (pour l'effet réel) | e2e : message « service non connecté » sans backend |
| P1-03 | **Inscription à une campagne simulée** : « Inscription confirmée (simulation locale) », puis « Inscrit (démo) » | `PwaActivitiesView.tsx:161,183,234` | Code ; contraire à la règle « ne jamais simuler une inscription enregistrée » | Bouton qui appelle un futur `POST /moi/inscriptions` et affiche « service non connecté » | N2 | e2e : aucune confirmation sans backend |
| P1-04 | **Favori pré-rempli** dans le Profil (« Don de sang volontaire ») | `PwaShell.tsx:45` | Capture `pwa-profil-390` : « Mes favoris Apprendre (1) » | État initial vide ; brancher `/moi/favoris/contenus` | N2 | e2e Profil : 0 favori sans backend |
| P1-05 | Connexion et candidature Studio **sans contrat d'API** : `appelConnexionStudio` et `appelCandidatureStudio` échouent toujours, même avec `VITE_API_URL` | `lib/auth.ts:46-50` | Code | Définir `POST /studio/auth/connexion` et `POST /studio/candidatures` (multipart pour les pièces) dans `api/studio/contrats.ts` | N1, N3 | Tests de contrats |
| P1-06 | `StudioEspace` reste sur « chargement » si l'API renvoie une autre erreur que « non connecté » (500, 403, réseau) | `StudioEspace.tsx:78-84` | Le `catch` ignore toute autre erreur | État « indisponible » et bouton « Réessayer » ; 403 → `/studio/suivi` ou connexion | — | Test unitaire avec une erreur 500 |
| P1-07 | NestJS absent : aucune fonction réelle possible | — | §2 | Lot N1 (voir la feuille de route) | Décisions D2 à D4 | Tests backend |

### P2 — UX/UI, performance, qualité

| Id | Description | Fichiers | Preuve | Solution | Tests |
|---|---|---|---|---|---|
| P2-01 | **Suite Playwright instable sous charge** : 11 dépassements de délai (60 s) sur 200 tests, jamais les mêmes ; tous passent lancés seuls | `playwright.config.ts` (`fullyParallel`, workers par défaut, 2 builds) | Référence : 180 réussis / 11 échecs. Final : 189 / 11. Relance des échecs : 10/10 puis 11/11 | Limiter `workers` (par exemple 4) ou séparer les deux projets en CI | Suite complète deux fois de suite sans échec |
| P2-02 | Paquet principal lourd : `index.js` 493 Ko (157 Ko gzip) | Vite | Sortie de `npm run build` | Découpage par espace (vitrine, PWA, Studio) avec `lazy` | Mesure du poids de `/` |
| P2-03 | Le symbole de l'en-tête est servi en PNG de 167 Ko alors qu'un WebP de 55 Ko existe | `Care4AllBrand.tsx:10` | Inventaire des assets | `<picture>` avec le WebP, ou WebP seul | Visuel inchangé |
| P2-04 | Aucun service worker : pas de mode hors ligne ni de mise en cache | — | Absence de `sw.js` / plugin PWA | `vite-plugin-pwa` (pré-cache de l'interface, pas des données sensibles) | Lighthouse PWA |
| P2-05 | Rôle non vérifié côté frontend pour l'espace Studio : un compte citoyen connecté verrait l'écran avant le refus du serveur | `RouteProtegee.tsx`, `session.tsx` | Code | Ajouter le rôle à `GET /moi`, puis rediriger en fonction | N1 | e2e avec session simulée en test |
| P2-06 | Annuaire sans page de détail ni lien vers les pages publiques d'organisations ; contacts non cliquables | `PwaShell.tsx` | Parcours 10–11 | Relier au composant `OrganisationPublicPage` existant | N3 |
| P2-07 | « Sortie rapide » : page de destination non choisie | `PwaShell.tsx` (`quickExit`) | Lot B | Décision D8 | e2e existant |

### P3 — Améliorations facultatives

| Id | Description | Preuve | Solution |
|---|---|---|---|
| P3-01 | Assets non utilisés dans `public/` : `care4all-logo.png` (559 Ko), `sira-official.jpg` (348 Ko), `sira-full-*.jpg` (66 et 81 Ko), `care4all-symbole-192.png`, `care4all-symbole.webp` | Inventaire (référencés nulle part, sauf en commentaire) | Les déplacer vers un dossier `sources/` hors `public/` (**avec votre accord** : aucune suppression faite) |
| P3-02 | Salutation tronquée en aperçu : « Bonsoir, Aïcha (fic… » à 390 px | Capture `pwa-accueil-390` | Afficher « (fictif) » sur une seconde ligne en aperçu |
| P3-03 | Champ « Code MFA de démonstration » sans libellé associé (prototype de modération, aperçu seulement) | Audit UI : 8 anomalies, toutes sur cet écran | Ajouter `aria-label` lors du lot M |
| P3-04 | Liens « Créer un compte » / « Se connecter » de 18 à 20 px de haut | Audit UI | Conforme (liens dans une phrase, exemptés du critère WCAG 2.5.8). Agrandir la zone de clic serait un plus |
| P3-05 | Visuels Studio et pictogrammes des cartes du Hero en basse résolution (extraits de maquette) | Inventaire | Fournir les originaux (D9) |

---

## 5. Résultats des tests (exacts, 6 décembre 2026)

| Vérification | Commande | Résultat |
|---|---|---|
| TypeScript | `npx tsc -b` | **OK** (0 erreur) |
| Tests unitaires | `npx vitest run` | **37 / 37** (5 fichiers ; référence avant audit : 31 / 31, 4 fichiers) |
| Build normal | `npm run build` | **OK** (10,8 s) |
| Absence du mode aperçu dans le build | `npm run verifier:public` | **OK** : 0 marqueur sur 7 (après correction du P0) |
| Playwright, référence avant modifications | `npx playwright test` | 180 réussis, 11 échecs (dépassements de délai) |
| Playwright, final | `npx playwright test` | **189 réussis, 11 échecs** (dépassements de délai) |
| Relance des 11 échecs, seuls | `npx playwright test --last-failed` | **11 / 11 réussis** |
| Fichiers touchés par l'audit | `npx playwright test e2e/apercu-profils e2e/securite-apercu e2e/espace e2e/stabilisation e2e/pwa-lot-c e2e/studio` | **86 / 86** |
| Audit UI (débordements, h1, alt, noms accessibles, libellés, erreurs JS) | Script Playwright, 23 écrans × 8 largeurs (320 à 1920 px) | **184 contrôles, 0 débordement, 0 erreur JavaScript, 1 h1 par écran, 0 image sans alt, 0 bouton sans nom**. 8 anomalies, toutes le même champ sans libellé (P3-03) |
| Manifest | Lecture + `vitrine-lot3.spec.ts` | `start_url /app`, `display standalone`, `lang fr`, 4 icônes (192/512, any + maskable), couleurs de thème |
| Backend | — | Pas de backend, donc pas de test |

### Classement des échecs

| Échec | Cause | Catégorie |
|---|---|---|
| 11 dépassements de délai, différents à chaque exécution | Machine saturée : 8 cœurs, `fullyParallel`, deux builds servis | **Problème d'environnement** (P2-01) |
| `pwa-lot-c` « recherche fonctionnelle » (référence, puis relance) | La nouvelle option « Modérateur (démonstration) » de la bannière correspondait au sélecteur `getByText('Démonstration')` | **Bug applicatif introduit par l'audit, corrigé** : libellé renommé « Modérateur (prototype) ». Le test n'a pas été modifié |
| `apercu-profils` : attente de « Approuvé » | Le libellé réel est « Organisation vérifiée » | **Bug de test** (nouveau test), corrigé avant la première exécution |

Aucun test existant n'a été modifié pour obtenir un résultat favorable.

---

## 6. Sira et WhatsApp (lecture seule)

### 6.1. Sira

**Côté Care4All** :
- Interface `PwaSiraView.tsx` : portrait officiel, présentation en 3 étapes, langues, état « Agent non connecté ».
- Aucune réponse n'est générée. Les messages ne sont ni envoyés ni enregistrés.
- **Aucun contrat d'API Sira n'existe** dans `src/api`.

**Dépôt `D:\Sira_agent`** (non modifié) :
- Bibliothèque Python qui utilise `google-genai` (Gemini). Point d'entrée : `sira_agent(message, profil_id, historique) -> {"texte", "historique"}`.
- 12 outils : FAQ santé, triage, recherche d'expert, d'ONG et de centre, campagnes, don de sang, VBG, histoires, quiz, profil, recommandation.
- Les données viennent de **listes statiques** dans `config.py`.
- Il y a un mode hors ligne par arbres de décision.
- **Il n'y a pas de serveur HTTP** : rien que NestJS puisse appeler aujourd'hui.

**Questions à poser à l'équipe IA** :
1. Exposez-vous une API HTTP (FastAPI ?), ou NestJS doit-il lancer le module Python ? Avec quel format de requête et de réponse, et quels codes d'erreur ?
2. Les outils pourront-ils appeler l'API NestJS (données réelles, identité de l'utilisateur) au lieu de `config.py` ?
3. Comment les urgences et les situations de VBG sont-elles détectées et escaladées ? Qui les a validées médicalement ?
4. Où l'historique est-il conservé, et pour combien de temps ? Le consentement est-il recueilli ?
5. Fichier de dépendances : `requirements.py` est vide (un `requirements.txt` est attendu). Version de Python ?
6. Remarque technique : `historique: list = []` est un argument par défaut mutable. L'historique pourrait se mélanger entre utilisateurs si le module tourne dans un serveur.
7. La clé Gemini est dans un `.env` local (non ouvert pendant l'audit). Où sera-t-elle gérée en production ?

### 6.2. WhatsApp

Aucun code, aucun contrat, aucune dépendance, ni dans Care4All ni dans `Sira_agent`. La vitrine ne présente plus WhatsApp comme connecté (corrigé lors d'un lot précédent).

**Questions** : quel fournisseur (WhatsApp Cloud API ou intermédiaire) ? quel numéro ? quel calendrier ? qui en est responsable ?

---

## 7. Mode aperçu (consolidé pendant l'audit)

Le mode `dev:apercu` existait déjà avec une session d'aperçu unique. Il a été **amélioré, pas recréé**. Les changements sont petits, isolés, testés et documentés :

- **Profils fictifs** : Développeur, Visiteur, Citoyen, ONG en attente, ONG approuvée, Expert, Structure, Modérateur. Ils sont choisis dans la bannière « MODE APERÇU — DONNÉES FICTIVES ».
- **Redirections simulées par profil** (`src/apercu/profils.ts`). Elles s'ajoutent aux protections normales et ne les remplacent pas.
- **Organisation fictive dans l'espace Studio, étapes de suivi fictives** (toujours marquées « (fictif) »).
- **Prototype de modération** routé seulement en aperçu (`/apercu/moderation`).
- **Garde-fou supplémentaire** : l'aperçu exige aussi un hôte local ou privé.
- **Nouveau contrôle** `npm run verifier:public`.
- **Nouveaux tests** : `apercu-profils.spec.ts` (8 tests), `securite-apercu.spec.ts` (1 test), `profils.test.ts` (6 tests).

Détails, commandes et limites : `ENVIRONNEMENT-TEST-CARE4ALL.md`.

---

## 8. Images et assets

| Catégorie | Fichiers |
|---|---|
| Utilisés, corrects | Photo du Hero (`photo.webp` 107 Ko 1536×1024 + `photo-800.webp`), 6 bulles WebP (5–6 Ko), portraits de Sira WebP (384 et 600 px), icônes PWA |
| Utilisés, trop lourds | `brand/care4all-symbole.png` 167 Ko (WebP de 55 Ko disponible) |
| Utilisés, provisoires ou basse résolution | Symbole Care4All (recadrage) ; `studio/hero-equipe.webp` (section 05 et Studio) ; `studio/profil-*.webp` (280 à 384 px) ; `studio/espace-batiment.webp` ; pictogrammes des cartes du Hero (125 à 158 px) |
| Non utilisés | `care4all-logo.png` 559 Ko ; `sira-official.jpg` 348 Ko ; `sira-full-turquoise.jpg` 66 Ko ; `sira-full-traditional.jpg` 81 Ko ; `brand/care4all-symbole-192.png` ; `brand/care4all-symbole.webp`. Ce sont des originaux : à conserver hors `public/` |
| Dupliqués | Les JPG de Sira et leurs WebP (originaux + versions optimisées : normal) |
| Manquants | 3 illustrations d'onboarding (`assets-registre.ts` = `null`) ; illustrations officielles des thèmes Santé & Conseils et Explorer ; symbole officiel ; visuel définitif de la section Studio |

Conversions proposées : symbole en WebP (et SVG si la source vectorielle existe) ; AVIF pour la photo du Hero (environ −30 %), avec repli WebP ; aucun original écrasé.

---

## 9. Risques techniques majeurs

1. **Backend inexistant** : tout le parcours réel dépend d'un projet qui n'a pas démarré. Le frontend continue d'avancer sans validation des données.
2. **Données fictives livrées** dans la version publiée (P1-01, P1-03, P1-04) : risque de présenter de faux contacts de santé ou de fausses inscriptions à de vrais utilisateurs dès que l'authentification sera branchée.
3. **Intégration Sira non définie** : l'agent actuel n'est pas exposé, s'appuie sur des données statiques et sa gestion des urgences n'est pas validée.
4. **Contenus de santé** : aucun circuit de relecture médicale n'est défini (D7).
5. **Tests instables** sous charge : un vrai échec peut se perdre parmi les faux (P2-01).
6. **Deux anciens backends ou fronts** (Django, Next.js, Flutter) sur le disque : risque de confusion sur la cible. À clarifier (D3).

---

## 10. Modifications faites pendant l'audit

| Fichier | Modification |
|---|---|
| `src/apercu/profils.ts`, `src/apercu/BandeauApercu.tsx`, `src/apercu/profils.test.ts` | Nouveaux : profils fictifs, bannière, tests |
| `src/lib/auth.ts` | `MODE_APERCU` exige aussi un hôte local (`hoteLocal()`) |
| `src/lib/session.tsx` | Session d'aperçu avec profil ; prénom fictif suffixé « (fictif) » |
| `src/components/RouteProtegee.tsx` | Redirections simulées (aperçu seulement) |
| `src/routing.ts`, `src/types/care4all.ts` | Route `/apercu/moderation` (aperçu seulement) |
| `src/App.tsx` | Bannière et modération chargées seulement en aperçu |
| `src/components/studio/espace/StudioEspace.tsx`, `src/components/studio/StudioPublic.tsx` | Organisation et suivi fictifs (aperçu seulement) |
| `scripts/verifier-build-public.mjs`, `package.json` | Script `verifier:public` |
| `e2e/apercu-profils.spec.ts`, `e2e/securite-apercu.spec.ts`, `playwright.config.ts` | Nouveaux tests |
| `docs/*` | Les 5 documents de l'audit, les captures, le journal |

Aucune suppression de fichier. Aucune modification de `Sira_agent` ni des autres projets. Aucun commit.
