# Sira sur WhatsApp : conception de la phase 1

- **Date :** 29/11/2026, révisé le 05/12/2026
- **Statut :** validé ; révision du 05/12 validée (format d'échange B)
- **Branche :** `feat/whatsapp`, créée depuis `dev`
- **Dossier du service :** `services/whatsapp/`, comme prévu dans `docs/rapport-architecture-care4all.md` §8.3

**Révision du 05/12 :** la branche `dev` contient la nouvelle app React et le rapport d'architecture. Ce document reprend donc :

- le format d'échange de ce rapport (§10.3) ;
- les routes `/app/...` de l'app ;
- les données de démonstration de `dev`.

L'historique de conversation est désormais conservé par Sira, grâce à `conversation_id`.

**Mise à jour du 08/12 :** l'API Sira livrée par l'équipe IA (`POST /v1/chat`) n'utilise pas le format du §10.3. Le service s'y branche par un adaptateur (`brains/sira_api.py`), choisi par défaut ; le format du §4 reste disponible avec `SIRA_BRAIN_FORMAT=care4all-10.3`. Détails dans `services/whatsapp/README.md`.

Les choix marqués **[proposition]** n'ont pas été décidés par l'équipe. Ils sont à corriger si besoin.

## 1. But

Pour le hackathon, une personne écrit naturellement à Sira sur WhatsApp et reçoit une réponse sûre. Dans cette phase, les réponses sont mécaniques. Le service d'intelligence développé par un autre membre de l'équipe doit ensuite se brancher **par configuration, sans modifier ce service**.

| Partie | Responsable |
|---|---|
| Canal WhatsApp, filtre d'urgence, réponses mécaniques | Nous |
| Service d'intelligence | Un camarade |
| Application web | Un camarade |

### Objectifs

- Recevoir les messages WhatsApp et y répondre avec Evolution API.
- Échanger en langage naturel, **sans menu numéroté**. Cette décision remplace les menus prévus aux §5.3 à 5.5 du brief.
- Détecter les urgences avant tout appel à l'intelligence.
- Définir un contrat HTTP simple avec le service d'intelligence.
- Pouvoir tester la conversation sans WhatsApp ni numéro dédié.

### Hors périmètre

- LLM, prompts et classification par IA.
- Application web.
- Transcription des notes vocales et analyse des images.
- Base de données Sira, Chatwoot et API officielle de Meta.
- Envoi de messages non sollicités, notifications et campagnes.

### À éviter absolument

- Poser un diagnostic, ou conseiller un traitement ou un dosage.
- Présenter une fiche fictive comme réelle, ou une activité passée comme à venir.
- Laisser une panne de l'intelligence empêcher la réponse d'urgence.
- Écrire des messages ou des numéros de téléphone dans les logs de notre service.

## 2. Approches étudiées

| Approche | Avantages | Inconvénients |
|---|---|---|
| **A. Deux services reliés par HTTP (choisie)** | Langages et déploiements indépendants ; intelligence réutilisable par l'app web | Deux services à lancer |
| B. Intelligence intégrée comme module | Un seul service | Même langage, code plus imbriqué, app web dépendante du service WhatsApp |
| Branchement direct d'Evolution sur l'intelligence (écartée) | Peu de code | Aucune garantie que le filtre d'urgence et le message de secours passent avant l'IA |

L'équipe a choisi **A avec Python/FastAPI**.

## 3. Fonctionnement

```
WhatsApp ⇄ Evolution API 2.3.8 ── webhook ──► service Sira WhatsApp
                 ▲                                   │
                 │                          1. contrôle et filtrage
                 │                          2. urgence ? ── oui ──► réponse fixe ──┐
                 │                                   │ non                        │
                 │                          3. SIRA_BRAIN_URL est-il renseigné ?  │
                 │                             ├─ non : réponses mécaniques ───────┤
                 │                             └─ oui : POST vers l'intelligence ──┤
                 └──────────────────────────────── envoi de la réponse ◄───────────┘
```

Les deux sources de réponse utilisent la même interface Python et le format du §4 : `reply(BrainRequest) -> BrainResponse`.

- `MechanicalBrain` fournit les réponses mécaniques.
- `HttpBrain` appelle le service d'intelligence.

Le reste du service ne sait pas laquelle est utilisée.

### 3.1 Réception

`POST /webhooks/evolution` reçoit les événements d'Evolution.

1. L'en-tête `X-Webhook-Secret` est comparé à `WEBHOOK_SECRET` en temps constant. S'il est absent ou faux, le service répond `401`. Il refuse de démarrer si le secret est vide.
2. Seuls les événements `messages.upsert` de l'instance configurée sont traités. `MESSAGES_UPSERT` est aussi accepté. Le champ `apikey` du webhook n'est ni utilisé ni écrit dans les logs.
3. Sont ignorés : `fromMe: true`, les groupes, les statuts, les listes de diffusion et les chaînes. Seules les conversations directes (`@s.whatsapp.net` ou `@lid`) sont acceptées.
4. Un message déjà vu, selon son `key.id`, est ignoré pendant une heure. Evolution peut renvoyer un webhook jusqu'à 10 fois.
5. **[proposition]** Un message de plus de 10 minutes est ignoré. Cela évite de répondre à une vieille file d'attente après une reconnexion.
6. Le service répond `200` immédiatement, puis traite le message en arrière-plan. Les messages d'une même conversation sont traités dans l'ordre.

Un événement authentifié mais inutile reçoit `200`, pour éviter des renvois. Un JSON invalide reçoit `422`.

`GET /health` répond `{"status":"ok"}` sans appeler d'autre service.

**Contenu des messages :**

- Le texte vient de `conversation`, de `extendedTextMessage.text` ou de la légende d'une image ou d'une vidéo, y compris dans un message éphémère.
- Une note vocale ou un média sans légende reçoit un message expliquant que Sira ne lit que le texte. Ce message rappelle aussi quoi faire en cas d'urgence.
- Les réactions et les messages techniques sont ignorés.

**[proposition]** Chaque conversation est limitée à 10 réponses par minute, pour éviter les boucles avec un autre robot. Au-delà, les messages sont ignorés, y compris les messages d'urgence. La limite laisse donc d'abord passer 10 réponses.

### 3.2 Urgences

Le filtre s'exécute avant toute source de réponse. Il met le texte en minuscules, retire les accents, uniformise les apostrophes et la ponctuation, puis cherche les expressions d'un fichier de données. Il couvre au minimum les situations du brief (§5.1), avec des formulations courantes et des abréviations.

- **En cas de doute, il déclenche l'alerte.** « C'est quoi une convulsion ? » peut donc recevoir le message d'urgence. Ce choix est volontaire.
- Les réponses sont fixes. Une version adaptée est prévue pour les idées suicidaires : ton bienveillant, ne pas rester seul, contacter les secours.
- Les réponses ne donnent ni diagnostic ni gestes de premiers secours.
- L'annuaire est proposé si `SIRA_APP_URL` est renseigné, avec la mention « fiches de démonstration ».
- Si l'intelligence renvoie au moins un élément `safety_notice`, tout le reste de sa réponse est ignoré et la réponse fixe est envoyée.

**Numéros :** la [liste officielle de l'ARCEP Bénin](https://arcep.bj/wp-content/uploads/2026/06/Num%C3%A9ros-courts-dacc%C3%A8s-aux-services-durgence-ou-dint%C3%A9r%C3%AAt-g%C3%A9n%C3%A9ral-et-aux-services-dassistance.pdf) (version 1.1 du 01/06/2026) attribue le **112 au SAMU-Bénin** et le **118 aux sapeurs-pompiers**. Elle ne garantit ni leur disponibilité permanente ni leur accès depuis tous les réseaux. Il faut le confirmer auprès des services concernés, **sans faire d'appel test**. Les numéros restent dans `EMERGENCY_NUMBERS`. Si cette variable est vide, le message conseille quand même de contacter les secours et de se rendre au service de santé le plus proche.

Les expressions et les réponses doivent être relues par un professionnel de santé avant toute utilisation réelle.

**App web :** elle appellera directement le service d'intelligence, sans passer par ce filtre. Ce service doit donc avoir son propre filtre d'urgence avant le LLM.

### 3.3 Accueil et conversation

- Dans une nouvelle conversation, une courte présentation précède la réponse. Elle dit ce que Sira sait faire et qu'elle ne remplace pas un médecin. Si la personne écrit seulement « Bonjour », elle ne reçoit que cette présentation.
- La présentation n'est jamais ajoutée à une réponse d'urgence. Elle est alors envoyée avec la prochaine réponse ordinaire.
- **L'historique appartient à Sira.** Notre service garde seulement, **en mémoire**, le `conversation_id` renvoyé pour chaque personne. Une conversation sans message depuis 30 minutes est terminée : le message suivant ouvre une nouvelle conversation, sans `conversation_id` et avec la présentation. Un redémarrage efface aussi cette association. Le service fonctionne donc avec un seul processus.
- Les réponses mécaniques gardent elles-mêmes la dernière recherche de chaque `conversation_id` en mémoire, comme le ferait le service d'intelligence.

### 3.4 Réponses mécaniques

Ces réponses reconnaissent des mots et expressions après la même normalisation du texte. Une demande précise passe avant une salutation : « Bonjour, je cherche un médecin » lance la recherche d'un professionnel.

| Demande | Réponse |
|---|---|
| Salutation, remerciement, « que sais-tu faire ? » | Texte fixe, avec des exemples de questions si c'est utile |
| Structure, professionnel ou ONG | Jusqu'à 3 fiches de la ville demandée et un lien vers l'annuaire |
| Campagne ou activité, avec une ville | Jusqu'à 3 activités à venir dans cette ville et un lien vers les campagnes |
| Campagne ou activité, sans ville | Jusqu'à 3 activités à venir, en ligne comprises, et un lien vers les campagnes |
| Thème de santé de l'app | Titre et sous-titre du thème, avec un lien vers Santé & conseils, sans nouveau contenu médical |
| Violences, harcèlement ou sextorsion | Orientation discrète vers `/app/aide` et rappel de contacter les secours en cas de danger immédiat |
| Demande de diagnostic, de médicament ou de dosage | Refus bienveillant et conseil de consulter un professionnel |
| Message non compris ou hors sujet | Invitation à reformuler, avec 2 ou 3 exemples de questions en phrases |

**Si la ville manque** pour une structure, un professionnel ou une ONG, Sira demande : « Dans quelle ville ? ». Si le message suivant contient une ville connue sans autre demande, la recherche précédente de cette conversation reprend avec cette ville.

**S'il n'y a aucun résultat**, Sira le dit et propose l'annuaire ou la liste des campagnes. Elle ne présente pas les résultats d'une autre ville comme s'ils correspondaient.

**Données :** un fichier JSON reprend une copie des données de démonstration de `dev` (commit `4c381da`) :

- les 5 activités de `SIMULATED_ACTIVITIES` ;
- les 6 thèmes de `LEARN_CATEGORIES` ;
- les 3 fiches de l'annuaire de `PwaShell.tsx`, sans leurs numéros de téléphone de démonstration.

Chaque résultat affiché porte la mention « exemple fictif ».

Une activité est « à venir » si sa date est aujourd'hui ou plus tard, dans le fuseau `Africa/Porto-Novo`. Au 05/12/2026, `act-1`, prévue le 04/12, n'est donc plus proposée. Une activité « En ligne » n'est proposée que si la recherche ne précise pas de ville.

Cette copie est à mettre à jour à la main jusqu'à la mise en service du backend.

### 3.5 Liens vers l'app

Une réponse contient des chemins relatifs. Le service ajoute `SIRA_APP_URL`, sans `/` final, au début. Un chemin doit commencer par un seul `/` et ne contenir ni espace, ni caractère de contrôle, ni `\`. Les autres sont retirés. Si `SIRA_APP_URL` est vide, aucun lien n'est envoyé.

Les réponses mécaniques n'utilisent que les routes que l'app gère aujourd'hui (`src/routing.ts`) :

| Écran | Chemin |
|---|---|
| Annuaire | `/app/annuaire` |
| Campagnes et activités | `/app/campagnes` |
| Santé & conseils | `/app/sante-conseils` |
| Aide & protection | `/app/aide` |

Les fiches détaillées (`/app/campagnes/:id`, `/app/annuaire/:slug`, etc.) sont prévues au §17.5 du rapport, mais pas encore gérées. Les liens vers une fiche seront ajoutés quand ces routes existeront.

## 4. Contrat avec le service d'intelligence

`SIRA_BRAIN_URL` contient l'**URL complète** de l'endpoint. Si elle est vide, les réponses mécaniques sont utilisées. Si `SIRA_BRAIN_API_KEY` est renseignée, elle est envoyée dans `Authorization: Bearer ...`. Hors du réseau local, l'URL doit utiliser HTTPS.

Le format reprend celui du rapport d'architecture (§10.3). L'équipe l'a choisi le 05/12 pour que la PWA et WhatsApp parlent à Sira de la même façon. Les détails des champs ci-dessous sont des **[propositions]** à confirmer avec le responsable de l'intelligence.

### Requête

`POST {SIRA_BRAIN_URL}` avec `Content-Type: application/json`

```json
{
  "channel": "whatsapp",
  "channel_user_ref": "5f0c6e…",
  "locale": "fr",
  "message": {"type": "text", "content": "Je cherche un centre de santé à Cotonou"},
  "conversation_id": "c-81f2…"
}
```

- `channel_user_ref` est un HMAC-SHA256 de l'identifiant WhatsApp, calculé avec `CONVERSATION_SECRET`. Il reste stable tant que l'identifiant et le secret ne changent pas. Le numéro et le nom WhatsApp ne sont pas transmis. Le contenu du message peut toutefois contenir des données personnelles ou de santé.
- `care4all_user_id` n'est jamais envoyé en phase 1 : il n'est pas encore possible de lier un numéro WhatsApp à un compte.
- `message.type` vaut toujours `text` en phase 1. Les notes vocales ne sont pas transmises.
- `conversation_id` contient la valeur renvoyée par la réponse précédente. Il vaut `null` dans une nouvelle conversation (§3.3).

### Réponse : `200`

```json
{
  "conversation_id": "c-81f2…",
  "messages": [
    {"type": "text", "content": "Voici des lieux de santé à Cotonou :", "sources": []},
    {"type": "cards", "content": [
      {"title": "Centre Santé Jeunes Akpakpa", "details": "Structure sanitaire · Cotonou", "path": "/app/annuaire"}
    ], "sources": ["Annuaire Care4All (démo)"]},
    {"type": "action_proposal", "content": "Je peux préparer votre inscription à cette collecte.", "intent_id": "i-12", "path": "/app/campagnes", "sources": []}
  ]
}
```

| Champ | Règle |
|---|---|
| `conversation_id` | Obligatoire, chaîne non vide. |
| `messages` | Obligatoire, de 1 à 5 éléments. |
| `type` | `text`, `cards`, `action_proposal` ou `safety_notice`. Un élément d'un autre type est ignoré. |
| `content` | Texte pour `text`, `action_proposal` et `safety_notice`. Pour `cards`, liste de 1 à 3 fiches `{title, details?, path?}` : les suivantes sont ignorées. |
| `sources` | Facultatif, `[]` par défaut. Liste de titres de sources. |
| `intent_id`, `path` | Pour `action_proposal`. `path` est facultatif. |

**Affichage sur WhatsApp :** tous les éléments sont réunis dans **un seul message** de 4 000 caractères au maximum, coupé au besoin.

| Type | Affichage |
|---|---|
| `text` | Le texte tel quel. |
| `cards` | Une ligne par fiche : `• *titre* — détails`, puis le lien. |
| `action_proposal` | Le texte, puis « Pour confirmer, ouvrez Care4All : {lien} ». Rien n'est confirmé sur WhatsApp, et sans lien, rien n'est proposé à confirmer. |
| `safety_notice` | Remplace toute la réponse par la réponse d'urgence fixe (§3.2). |
| `sources` | « _Sources : a ; b_ » sous l'élément concerné. |

Les champs inconnus sont ignorés, pour pouvoir faire évoluer le format. Une réponse sans aucun élément affichable est traitée comme une erreur.

**Erreurs :** le service attend 20 secondes au maximum et ne réessaie pas. En cas de délai dépassé, d'erreur réseau, de statut autre que `200` ou de réponse invalide, il envoie un message de secours fixe. Ce message invite à réessayer et, en cas d'urgence, à contacter les secours ou à se rendre au service de santé le plus proche. Le service ne revient **pas** aux réponses mécaniques : mélanger les deux pendant une même conversation serait déroutant.

## 5. Evolution API

### Version et sources

L'image est fixée à `evoapicloud/evolution-api:v2.3.8`, la dernière version stable au 29/11/2026. Elle existe pour Mac Apple Silicon (`arm64`).

- Elle corrige un problème qui pouvait bloquer ou retarder la réception des messages.
- La 2.4.0 est encore en préversion. À partir de cette version, il faut activer une licence et fournir une adresse e-mail et un numéro de téléphone.

La [documentation officielle](https://docs.evolutionfoundation.com.br/en/evolution-api/installation) mélange plusieurs versions. Quand elle contredit le [code de la 2.3.8](https://github.com/EvolutionAPI/evolution-api/tree/2.3.8), **le code fait référence** :

| Action | Format retenu |
|---|---|
| Authentification | En-tête `apikey` |
| Créer l'instance | `POST /instance/create` avec `{"instanceName":"sira","integration":"WHATSAPP-BAILEYS","qrcode":true}` (d'après la documentation) |
| Afficher le QR code | `GET /instance/connect/sira` (d'après la documentation) |
| Configurer le webhook | `POST /webhook/set/sira` avec le corps ci-dessous |
| Envoyer un texte | `POST /message/sendText/sira` avec `{"number":"…","text":"…"}`, et non `textMessage.text` |

```json
{
  "webhook": {
    "enabled": true,
    "url": "http://whatsapp:8000/webhooks/evolution",
    "headers": {"X-Webhook-Secret": "…"},
    "byEvents": false,
    "base64": false,
    "events": ["MESSAGES_UPSERT"]
  }
}
```

Le champ s'appelle `byEvents` en 2.3.8, et non `webhook_by_events`. Les en-têtes du webhook sont transmis par le code de cette version. Le webhook global reste désactivé, car il n'envoie pas ces en-têtes. Les formats seront vérifiés avec un vrai message dès que l'instance fonctionnera. Tout exemple réel sera anonymisé avant d'être ajouté aux tests.

### Envoi

- Evolution remplace `@lid` par `remoteJidAlt` quand cette valeur est disponible. Le service répond à `key.remoteJid` tel qu'il est reçu, sans reconstruire de numéro. Si c'est encore un `@lid`, l'envoi devra être vérifié avec un vrai message.
- Le délai d'envoi est de 10 secondes. Le service ne réessaie qu'une fois, et seulement si la connexion à Evolution n'a pas pu être établie. Réessayer après un délai dépassé pourrait envoyer le message deux fois.
- Une réponse positive d'Evolution **ne prouve pas que le message a été remis**. Un utilisateur a signalé des messages privés bloqués en `PENDING` avec la 2.3.7, et rien ne confirme que la 2.3.8 le corrige. Le test de la boucle complète sur un vrai téléphone doit donc passer en premier. S'il échoue, il faudra régler ce point avant de continuer sur WhatsApp.

### Confidentialité et sécurité

- **Evolution 2.3.8 écrit chaque message reçu dans ses logs avec `console.log`, quel que soit `LOG_LEVEL`.** Par défaut, les logs du conteneur Evolution seront désactivés (`logging.driver: none`). Pour un diagnostic local, ils peuvent être réactivés temporairement avec des messages de test uniquement.
- `TELEMETRY_ENABLED=false` : c'est le nom utilisé dans la configuration de la 2.3.8, et non `TELEMETRY`.
- **[proposition]** L'enregistrement des nouveaux messages, contacts, conversations et historiques est désactivé dans Evolution. Baileys peut avoir besoin d'anciens messages pour certains renvois. Le test sur un vrai téléphone doit donc vérifier ce réglage. S'il faut enregistrer les messages, l'équipe devra d'abord accepter ce compromis et fixer une durée de conservation.
- Nos logs contiennent seulement le type d'événement, le résultat, la durée et un identifiant technique. Ils ne contiennent ni texte, ni numéro, ni nom, ni corps de requête. Les logs d'accès HTTP ne contiennent pas les secrets.
- Les ports ne sont accessibles que depuis `127.0.0.1`. PostgreSQL et Redis ne sont pas exposés.
- Les sessions WhatsApp restent dans des volumes Docker. Les sessions et les fichiers `.env` ne sont jamais ajoutés à Git. Toute clé d'exemple est remplacée.
- Il faut un **numéro dédié**. Cette connexion n'est pas officielle et le numéro peut être banni.

## 6. Installation et configuration

`docker compose` lance Evolution, PostgreSQL 15, Redis 7 et notre service. Ils communiquent sur le réseau Docker. **En local, aucun tunnel n'est nécessaire.** Une app web ou un service d'intelligence hébergé ailleurs doit être accessible à son adresse. Pour joindre une intelligence lancée directement sur le même Mac, utiliser `http://host.docker.internal:<port>/...`.

`.env.example` documentera les variables ci-dessous, ainsi que celles de PostgreSQL et d'Evolution :

```dotenv
EVOLUTION_API_URL=http://evolution-api:8080
EVOLUTION_API_KEY=
EVOLUTION_INSTANCE=sira
WEBHOOK_SECRET=
CONVERSATION_SECRET=
SIRA_BRAIN_URL=            # vide = réponses mécaniques
SIRA_BRAIN_API_KEY=
SIRA_APP_URL=              # ex. http://localhost:5173 pour l'app de dev (sans / final)
EMERGENCY_NUMBERS=SAMU-Bénin:112,Sapeurs-pompiers:118
```

Les variables `LLM_*` du brief relèvent du service d'intelligence. `SIRA_DATA_SOURCE` n'est pas nécessaire pour les données JSON de cette phase. Les quatre variables `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `WEBHOOK_SECRET` et `CONVERSATION_SECRET` sont obligatoires pour démarrer le service web.

Un script configurera l'instance et le webhook sans afficher les secrets. Le README expliquera comment :

- installer le service et scanner le QR code ;
- changer la source de réponse ;
- résoudre les problèmes courants ;
- créer le lien `https://wa.me/<NUMERO>?text=Bonjour%20Sira` et son QR code.

Une commande dans le terminal permettra de discuter avec Sira **sans Evolution ni secrets**. Elle utilisera le même traitement que WhatsApp, de l'urgence à la réponse.

## 7. Tests et critères de réussite

Les tests automatiques utilisent `pytest` et simulent Evolution et le service d'intelligence. Ils ne font aucun appel réseau réel. Ils couvrent :

- **Webhook :** secret, filtrage, doublons, anciens messages, types de contenu et limite de réponses.
- **Urgences :** chaque catégorie, accents, apostrophes, fautes prévues et priorité sur l'intelligence. Des messages ordinaires ne doivent pas déclencher l'alerte.
- **Réponses mécaniques :** chaque type de demande, priorité sur la salutation, ville donnée ensuite, absence de résultat, dates passées et mention des exemples fictifs.
- **Conversation :** présentation, ordre des messages, conservation et expiration du `conversation_id`.
- **Intelligence :** format des échanges, anonymisation, `conversation_id`, chaque type d'élément, `safety_notice`, délai dépassé, erreurs, réponses invalides et liens refusés.
- **Envoi et confidentialité :** format Evolution, règle de nouvel essai et absence de texte, de numéro et de secret dans les logs.

La phase 1 est réussie si :

1. Depuis un autre téléphone, une question en langage naturel reçoit **une seule** réponse, visible sur ce téléphone.
2. « mon père n'arrive plus à respirer » reçoit la réponse d'urgence, même si le service d'intelligence est arrêté.
3. « je cherche un centre de santé », puis « Cotonou », affiche une fiche signalée comme fictive.
4. Après avoir renseigné `SIRA_BRAIN_URL` et redémarré le service, les réponses viennent d'un service d'intelligence de test, **sans changer le code**.
5. Si ce service s'arrête, l'utilisateur reçoit le message de secours.

Les tests automatiques ne remplacent pas les essais sur un vrai téléphone. Sans numéro dédié, le point 1 reste **non vérifié**. Les points 2 à 5 peuvent être vérifiés dans le terminal, mais doivent aussi être testés sur WhatsApp. Une vidéo de secours sera enregistrée après ces essais.

## 8. Ordre de travail

1. Installer Evolution et notre service, puis tester un aller-retour avec une réponse fixe. Ce test sur un vrai téléphone demande un numéro dédié.
2. Ajouter le filtre d’urgence, puis l’accueil et le suivi des conversations.
3. Ajouter les réponses mécaniques et la commande de test dans le terminal.
4. Ajouter le branchement de l'intelligence et le tester avec un faux service.
5. Finaliser le README, faire les essais sur téléphone et préparer la démo.

Sans numéro dédié, les étapes 2 à 4 peuvent avancer avec les tests et le terminal. Les essais sur téléphone resteront à faire.

## 9. Ce qu'il faut de l'équipe

Rien de ceci n'empêche de commencer à coder :

- **Nous :** un numéro WhatsApp dédié et Docker démarré, pour l'essai réel.
- **Responsable de l'intelligence :** son accord sur le contrat (§4) et un filtre d'urgence pour l'app web.
- **Responsable de l'app web :** l'URL publique et les routes des fiches détaillées. Sans URL, aucun lien n'est envoyé.
- **Équipe :** des données vérifiées pour remplacer les exemples, la relecture des textes d'urgence par un professionnel de santé et la confirmation des numéros auprès des services concernés.

Le code peut librement organiser ses modules et choisir ses bibliothèques, tant qu'il respecte ce document. La phase 1 ne couvre que le français.
