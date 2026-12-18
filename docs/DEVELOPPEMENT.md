# Care4All — Instructions de développement

Pile : **React + TypeScript + Vite** (frontend, ce dépôt), **NestJS + PostgreSQL** (backend métier, à venir), **API REST commune** à la PWA, à Studio et à l'Admin. Développement **local uniquement** : aucun déploiement, et les push GitHub sont faits par le porteur du projet.

Références : [cahier des charges technique](cahier-des-charges-technique.md), [rapport d'architecture](rapport-architecture-care4all.md) (§17 et §18), [journal des lots](journal-des-lots.md).

## 1. Installation

Prérequis : Node.js 22, npm, Google Chrome (utilisé par les tests de bout en bout).

```bash
npm install
```

## 2. Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | Lance **l'API et le site ensemble** (version publique, reliée à l'API locale) ; Ctrl+C arrête les deux |
| `npm run dev:site` | Le site seul (Vite), sans l'API : les appels `/api` échouent tant que l'API n'est pas lancée à part |
| `npm run dev:apercu` | Serveur de développement, mode **aperçu développeur** : écrans protégés visibles, bannière permanente, aucun compte simulé |
| `npm run typecheck` | Vérification TypeScript |
| `npm run build` | Typecheck + build de production (`dist/`) |
| `npm run build:apercu` | Build du mode aperçu (`dist-apercu/`), pour les tests uniquement, jamais publié |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:e2e` | Tests Chrome (Playwright) : construit et sert la version publique (port 4173) et la version aperçu (port 4174) |

⚠️ **Windows** : lancez Vitest depuis `D:\Care4All` (D majuscule). Depuis `d:\Care4All`, Vitest charge ses modules deux fois et échoue (« failed to find the current suite »).

## 3. Variables d'environnement

| Variable | Rôle | Valeur actuelle |
|---|---|---|
| `VITE_API_URL` | URL de base de l'API NestJS (ex. `http://localhost:3000/api/v1`) | **Non définie** : chaque appel échoue avec `ServiceNonConnecteError` et l'interface l'indique |

Les fichiers `.env*` sont ignorés par Git ; ne jamais y placer de secret destiné au navigateur.

## 4. Organisation du code

```
src/
├─ api/                 # Client HTTP (http.ts) et contrats NestJS (studio/contrats.ts, studio/client.ts)
├─ components/
│  ├─ brand/            # Care4AllBrand (symbole + nom)
│  ├─ forms/            # Field, SubmitButton, ServiceNotice : validation et états de chargement
│  ├─ motion/           # Primitives d'animation (Reveal, Stagger, pressable, liftable…)
│  ├─ pwa/              # Application citoyenne et écrans d'entrée (PwaEntree)
│  ├─ studio/           # Landing, candidature, connexion, page publique d'organisation
│  │  └─ espace/        # Espace professionnel : dashboard, éditeur de page, aperçu
│  ├─ admin/            # Prototype de référence de l'administration (hors build public)
│  └─ RouteProtegee.tsx # Protection des écrans privés
├─ lib/                 # auth.ts (session, erreurs de service), quickExit.ts
├─ theme/theme.ts       # Tokens de la Direction A (doublés dans index.css, bloc @theme)
└─ routing.ts           # Correspondance écrans ⇄ URL
```

## 5. Règles de développement

1. **Design** : utiliser les tokens de `theme.ts` et `index.css` ; aucune couleur hors palette, aucun dégradé ; règle de contraste du cahier des charges (§4).
2. **Animations** : passer par `components/motion/primitives.tsx` et `motionTokens`. Ne jamais mettre `initial={false}` sur un `AnimatePresence` englobant (cela bloque toutes les animations de la page) ; vérifier `prefers-reduced-motion`.
3. **Données** : aucune donnée inventée présentée comme réelle. Sans API, afficher un état vide ou un message « service non connecté ».
4. **Accès** : tout nouvel écran privé doit être déclaré protégé dans `routing.ts` (`ecranProtege`) et passer par `RouteProtegee`. Le mode aperçu ne crée jamais de session.
5. **Images** : les emplacements d'images ont des proportions fixes. Pour remplacer un visuel, déposer un fichier de **même nom et même proportion** (voir `public/assets/studio/LISEZMOI.md`) ; aucun changement de CSS n'est nécessaire.
6. **Collaborateurs** : ne pas modifier le code de Sira ni du relais WhatsApp ; passer par les contrats (§10.2 et §10.3 du rapport).
7. **Tests** : chaque lot se termine par `npm run typecheck`, `npm run build`, `npm test` et `npm run test:e2e` (aux 8 largeurs : 320, 360, 390, 430, 768, 1024, 1440 et 1920 px).
8. **Git** : une branche par lot ou fonctionnalité ; aucune fusion directe dans `main` ; aucune commande destructive ; push effectués par le porteur du projet.

## 6. Backend NestJS (à venir)

Le frontend est prêt à le consommer :

- **Contrats** : `src/api/studio/contrats.ts` (DTO, statuts, endpoints).
- **Client** : `src/api/http.ts`, avec cookies HTTP-only et erreurs typées.
- **Cycle** : brouillon → soumis → approuvé → publié.

À la création du backend, générer le schéma OpenAPI (`@nestjs/swagger`) et aligner ou partager ces types.

## 7. Relais WhatsApp (`services/whatsapp/`)

Service Python séparé du frontend, qui relie WhatsApp à Sira. Il ne dépend ni de Node ni du backend.

- Prérequis : [uv](https://docs.astral.sh/uv/) et Docker Desktop.
- Tests : `cd services/whatsapp && uv run pytest -q`.
- Discussion dans le terminal, sans WhatsApp : `uv run python -m sira_whatsapp.cli`.
- Mise en route sur WhatsApp, variables d'environnement, API Sira et dépannage : `services/whatsapp/README.md`.
- Secrets dans `services/whatsapp/.env` (ignoré par Git), créé à partir de `.env.example`.

