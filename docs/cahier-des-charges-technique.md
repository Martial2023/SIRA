# Care4All — Cahier des charges technique

*Version 1 — 3 décembre 2026. Ce document reprend les exigences techniques du cahier des charges transmis par le porteur du projet et les décisions validées depuis. Le cahier des charges fonctionnel complet reste détenu par le porteur. En cas de divergence avec le rapport d'architecture, la décision la plus récente (§18 du rapport) fait foi.*

## 1. Composantes

| Composante | Public | Accès |
|---|---|---|
| Site vitrine (`/`) | Tous | Public |
| PWA Care4All (`/app/*`) | Citoyens | Compte requis, sauf l'onboarding, la connexion, l'inscription et **Aide & Protection** (`/app/aide`), toujours publics |
| Care4All Studio (`/studio/*`) | ONG, experts de santé, structures sanitaires | Présentation et candidature publiques ; espace professionnel (`/studio/espace/*`) après authentification **et** approbation |
| Administration | Modérateurs habilités | Application séparée, MFA, jamais liée depuis les espaces publics |
| Sira (agent IA) | Via la PWA et WhatsApp | Développé par l'équipe IA ; consommé à travers les contrats d'API |
| Relais WhatsApp | Citoyens | Développé séparément par un collaborateur |

## 2. Pile technique retenue

| Couche | Technologie | Statut |
|---|---|---|
| Frontend | React 19 + TypeScript (strict) + Vite 6 | En place |
| Styles | Tailwind CSS 4 (tokens `@theme`) | En place |
| Animations | Motion for React | En place |
| Routage | React Router 7 | En place |
| Backend métier | **NestJS** (TypeScript) | À développer |
| Base de données | **PostgreSQL** | À développer |
| API | **API REST commune** `/api/v1` pour la PWA, Studio et l'Admin ; schéma OpenAPI | Contrats frontend amorcés (`src/api/`) |
| Tests | Vitest + Testing Library (unitaires), Playwright avec Chrome (bout en bout) ; backend : Jest + Supertest | Frontend en place |

**Exclus :** Django (ancienne recommandation, abandonnée le 02/12/2026, voir §5) ; migration vers Next.js.

## 3. Règles non négociables

1. **Aucun service simulé présenté comme réel.** Sans backend, chaque appel échoue explicitement ; aucun faux succès de connexion, de sauvegarde, de soumission ou de vérification.
2. **Aucune connexion fictive ni droit fictif.** Le mode « aperçu développeur » (`--mode apercu`) affiche les écrans protégés avec une bannière permanente, sans compte ni organisation inventés ; il n'est jamais publié.
3. **Le backend décide** des droits, des statuts de vérification et des publications ; le badge « Vérifiée » ne s'affiche que sur décision du backend.
4. **Données privées** : les justificatifs ne sont jamais affichés publiquement ; la page publique d'une organisation ne montre que les contenus approuvés et les contacts professionnels publics.
5. **Circuit de publication** : brouillon (Studio) → soumission → approbation par un administrateur → publication automatique dans la PWA (Campagnes & Soins, page publique, recherche).
6. **Sira ne diagnostique pas et ne prescrit pas.** Toute action préparée par Sira exige la confirmation explicite de l'utilisateur.
7. **Sortie rapide** disponible dans l'espace Aide (bouton et double appui sur Échap), sans trace dans l'historique.
8. Le travail des collaborateurs **Sira** et **WhatsApp** n'est pas modifié sans leur accord.

## 4. Design et qualité

- **Direction A — Premium HealthTech**, seule direction retenue.
  - Palette : violet `#673AB7`, turquoise `#16B5B5`, rose `#E94E91`, orange `#F39924`, jaune `#F5C84B`, crème `#FAF6EE`, blanc, texte `#25232B`.
  - Polices : Plus Jakarta Sans (titres) et DM Sans (texte). **Aucun dégradé.**
- **Contraste** : le violet est la seule couleur de texte coloré ou de fond avec texte blanc ; turquoise, orange, jaune et rose portent un texte `#25232B`.
- **Responsive** : 320, 360, 390, 430, 768, 1024, 1440 et 1920 px ; aucun débordement horizontal ; zones tactiles de 44 px minimum.
- **Animations** : Motion for React, uniquement transform et opacité ; `prefers-reduced-motion` respecté ; aucune animation permanente excessive.
- **Fidélité aux maquettes validées** (landing Studio, dashboard ONG). Les visuels provisoires extraits des maquettes seront remplacés par les originaux HD (`public/assets/studio/LISEZMOI.md`).
- **Accessibilité** : WCAG 2.2 AA (labels, clavier, focus visible, contrastes, mouvement réduit).

## 5. Historique des décisions techniques

| Date | Décision |
|---|---|
| 30/11/2026 | Rapport v1 : backend recommandé **Django REST Framework + PostgreSQL** |
| 01/12/2026 | Cadrage définitif : Direction A seule, parcours Vitrine / PWA / Studio, routes, animations |
| 02/12/2026 | **Backend métier : NestJS + PostgreSQL**. Django et Next.js écartés. API commune Studio/PWA. Développement local uniquement |
| 03/12/2026 | Retrait des mécanismes de connexion de démonstration (`AuthContext`) et des anciens aperçus de dashboards publics (`StudioView`) ; copies archivées dans `D:\Care4All-SAUVEGARDE\archives\` |

## 6. Environnement de travail

- Développement **local uniquement**, dans VS Code avec Claude Code.
- **Aucun déploiement.** Les push vers GitHub sont faits uniquement par le porteur du projet ; aucune fusion directe dans `main`.
- Instructions détaillées : [`docs/DEVELOPPEMENT.md`](DEVELOPPEMENT.md).
