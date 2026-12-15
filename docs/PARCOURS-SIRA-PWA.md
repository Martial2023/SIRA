# Parcours Sira dans la PWA (`/app/sira`)

> Audit de l'interface existante et parcours cibles. **Aucune refonte visuelle** : la direction A (Premium HealthTech), le portrait officiel de Sira, les couleurs et la navigation sont conservés. Les composants existants sont réutilisés.

## 1. État actuel de l'écran (`src/components/pwa/PwaSiraView.tsx`)

| Élément | État | Remarque |
|---|---|---|
| Écran de bienvenue (présentation en 3 étapes, facultative) | ✅ | Texte honnête (« Bientôt disponible ») |
| Portrait officiel de Sira | ✅ | `SiraPortrait` |
| Badge « Agent de santé Sira de Care4All » | ✅ | Les réponses automatiques restent à brancher (message honnête à chaque envoi) |
| Suggestions de questions | ❌ Absentes | Seulement des raccourcis vers les rubriques (Santé & Conseils, Campagnes, Aide) |
| Champ de saisie et bouton d'envoi | ✅ | Étiquette accessible (`sr-only`) ; aucun envoi réel : avis « non connectée » |
| Note vocale (micro) | ✅ | Enregistrement réel (`MediaRecorder`), minuteur, niveau sonore, annulation, réécoute ; 2 min max ; format webm/opus (m4a sur Safari), accepté par Sira `/v1/chat/voice`. Tant que Sira n'est pas connectée : ni envoyée ni enregistrée, effacée en quittant l'écran |
| Écoute des réponses | ✅ | Bouton « Écouter » sur chaque message de Sira et lecture automatique facultative (synthèse vocale de l'appareil, voix locale privilégiée). Fon et autres langues nationales : attendront la synthèse de Sira (`/v1/speech/synthesize`) |
| Réception des réponses | Composant prêt, non alimenté | Bulles, sources, zone `aria-live="polite"` |
| État de chargement | ❌ | À ajouter (indicateur discret, sans « réflexion » simulée) |
| Gestion des erreurs | Partielle | Uniquement l'avis « non connectée » |
| Carte de confirmation d'action | Prête, non alimentée | Récapitulatif avec **Confirmer / Annuler**. ⚠️ Aujourd'hui, « Confirmer » appellerait l'inscription **locale** (`registerActivity`) : à rebrancher sur NestJS avant toute utilisation |
| Cartes ONG, structures, campagnes | ❌ | À créer à partir de `referrals` re-vérifiés |
| Liens vers les fiches Care4All | ❌ | Nécessitent des routes et fiches publiques (annuaire, campagnes) |
| Avertissement médical | ✅ | Pied de page permanent « aucun diagnostic… » ; à compléter par le `disclaimer` renvoyé |
| Langues | Affichage « Langues envisagées » | Cohérent avec l'API : texte en fr et en ; fon et éwé seulement à la voix, à valider |
| Confidentialité | ✅ | Rien n'est transmis ni conservé aujourd'hui |
| Mobile | ✅ | Couvert par les tests Playwright existants (débordements et largeurs) |

## 2. Parcours cibles

### P1. Question d'information (niveau 1)
1. L'utilisateur choisit une suggestion ou écrit une question.
2. La PWA envoie `POST /api/sira/messages` à NestJS (cookie de session, en-tête CSRF).
3. NestJS appelle Sira (`/v1/chat` ou `/stream`) avec un pseudonyme, `channel=pwa`, la langue et la localité choisie le cas échéant.
4. Affichage, dans l'ordre :
   - le bandeau d'urgence si `emergency` est vrai ;
   - la réponse en texte brut ;
   - les cartes de contenu liées, si elles ont été re-vérifiées ;
   - le `disclaimer`.

**Messages d'état**

| Situation | Message |
|---|---|
| Envoi en cours | Indicateur de chargement neutre |
| Sira se réveille (503) | « Sira se réveille, réessayez dans un instant. » |
| Panne (502 ou délai dépassé) | « Sira est momentanément indisponible. Votre message n'a pas reçu de réponse. » avec un bouton **Réessayer** ; **aucune réponse inventée** |
| Session expirée (401) | Écran de connexion, avec `suite=/app/sira` |

### P2. « Où faire un dépistage VIH à Cotonou ? » (niveau 2)
1. Sira renvoie `intent=orientation` et des `referrals`.
2. NestJS **garde uniquement** les fiches retrouvées dans Neon (approuvées) et y ajoute le lien interne `/app/annuaire/{slug}`.
3. La PWA affiche des cartes : nom, type, ville, coordonnées publiques **réellement enregistrées**, bouton « Voir la fiche ».
4. Si rien ne correspond, état vide honnête : « Je n'ai pas trouvé de structure enregistrée dans Care4All pour Cotonou. » avec un lien vers l'annuaire.

### P3. « Y a-t-il une campagne de dépistage cette semaine ? » (niveaux 2 et 3)
1. Carte campagne : titre, dates, lieu, organisateur, lien vers la fiche, avec des données re-vérifiées.
2. Bouton « M'inscrire », qui affiche la carte de **récapitulatif et confirmation** existante.
3. « Confirmer » envoie `POST /api/campagnes/{id}/inscriptions` (session, CSRF, clé d'idempotence).
4. Le message « Inscription enregistrée » ne s'affiche **qu'après la réponse 201 du serveur**. En cas d'erreur, le message est explicite et rien n'est annoncé.

### P4. Situation sensible (VBG, violences sexuelles, détresse, urgence médicale)
- Si `emergency` est vrai ou si l'intention est `emergency`, le **bandeau prioritaire** s'affiche en tête. Il contient les ressources d'urgence **vérifiées et validées par les référents** pour le pays, et rien d'autre. Tant qu'aucune ressource n'est validée, il affiche : « Rendez-vous au centre de santé ou au commissariat le plus proche. »
- Le bouton « Sortie rapide » existant (`quickExit`) reste accessible.
- Ton empathique et non culpabilisant, sans diagnostic. Sira ne pose pas de questions intrusives.
- Conversation **éphémère par défaut** pour ces sujets, avec proposition d'effacement.
- Ces réponses ne doivent être activées qu'après une validation documentée par les responsables compétents. **Aucune validation n'a été trouvée pendant l'audit.**

### P5. Nouvelle conversation et effacement
- « Nouvelle conversation » : NestJS oublie l'association avec le `session_id` en cours.
- « Effacer la conversation » : NestJS vérifie que la conversation appartient à l'utilisateur, appelle `DELETE /v1/sessions/{id}`, puis confirme seulement après la réponse 204.

## 3. Faisabilité de l'affichage structuré

**Faisable sans inventer de données.** Le contrat fournit déjà `intent`, `emergency` et `referrals[]` avec `kind`, `name`, `city`, `phone`, `address`, `url`, `starts_at` et `ends_at`. Il reste trois conditions à remplir :

1. Le carnet d'adresses de Sira doit être branché sur Care4All (aujourd'hui, il s'agit de son annuaire `seed`).
2. NestJS doit re-vérifier chaque élément contre Neon.
3. Il faut ajouter les types `organisation` (ONG) et `contenu`.

## 4. Accessibilité (à conserver et compléter)

Les points déjà acquis :

- zone de messages `aria-live="polite"` ;
- étiquettes de formulaire ;
- boutons nommés ;
- `aria-pressed` sur le choix de langue.

Il faudra ajouter :

- `aria-busy` pendant l'envoi ;
- `lang` sur chaque bulle selon `reply_language` ;
- le bandeau d'urgence en `role="alert"` ;
- le focus sur la carte de confirmation à son apparition ;
- des cibles tactiles d'au moins 44 px.

## Voix (15/12/2026)

Code : `src/lib/voix.ts` (enregistreur et lecture) et `src/components/pwa/PwaSiraView.tsx`.

- **Pas de dictée par le navigateur.** Dans Chrome, la reconnaissance vocale du navigateur envoie l'audio à Google, ce qui ne convient pas à des données de santé. Elle ne gère pas non plus le fon ni l'éwé. La transcription sera faite par Sira (`/v1/speech/transcribe` ou `/v1/chat/voice`).
- **Au branchement de Sira**, il restera à :
  - envoyer la note à NestJS en `multipart`, puis de NestJS à `/v1/chat/voice` ;
  - afficher la transcription renvoyée ;
  - jouer l'audio de la réponse (`response_mode: both`) à la place de la synthèse de l'appareil.
- **Vérifié dans Chrome** (micro simulé) : note de 4 s en `audio/webm;codecs=opus`, réécoutable ; lecture avec une voix française locale.
