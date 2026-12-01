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
