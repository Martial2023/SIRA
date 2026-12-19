# Sira sur WhatsApp

Ce service relie WhatsApp à Sira, l'agente santé de Care4All. Il reçoit les messages par [Evolution API](https://github.com/EvolutionAPI/evolution-api) 2.3.8, qui utilise une connexion Baileys par QR code, puis renvoie la réponse.

Avant de répondre, il vérifie les urgences. Les réponses viennent ensuite de l'une de ces deux sources :

- des **réponses mécaniques**, utilisées par défaut, qui suivent des règles et utilisent les données de démonstration de l'app ;
- l'**API Sira** de l'équipe IA (mode asynchrone), dès que `SIRA_BRAIN_URL` est renseigné.

**État au 09/12/2026 :** testé sur un vrai téléphone avec les réponses mécaniques. Le branchement sur l'API Sira est prêt et testé automatiquement ; il attend la clé d'accès de l'équipe IA. 258 tests automatiques.

## Fonctionnement

```text
Téléphone ──WhatsApp──▶ Evolution API 2.3.8 ──webhook──▶ service whatsapp (ce dossier)
                         (Docker, QR code)                 │ 1. filtre d'urgence (sans IA)
                                                           │ 2. accueil au premier message
                                                           │ 3. réponse : API Sira ou réponses mécaniques
                                                           │ 4. mise en forme (1 message, 3 fiches max)
Téléphone ◀──WhatsApp── Evolution API ◀──sendText─────────┘    secours si la réponse échoue
```

- WhatsApp n'a pas besoin de joindre le Mac : Evolution se connecte lui-même à WhatsApp. Aucune adresse publique ni tunnel n'est nécessaire.
- Le service ne garde rien sur disque. Les conversations sont gardées en mémoire 30 minutes, avec une référence anonyme à la place du numéro.
- Une personne reçoit toujours une réponse : en cas de panne, de délai dépassé ou de réponse invalide, elle reçoit un message de secours qui rappelle les numéros d'urgence.

| Fichier (`src/sira_whatsapp/`) | Rôle |
|---|---|
| `app.py`, `__main__.py` | Serveur FastAPI : `GET /health` et `POST /webhooks/evolution` |
| `pipeline.py` | Ordre de traitement d'un message (doublons, limite, urgence, accueil, réponse, envoi) |
| `emergency.py`, `data/emergency_patterns.json` | Filtre d'urgence |
| `brains/sira_api.py` | Adaptateur vers l'API Sira de l'équipe IA |
| `brains/http.py` | Adaptateur vers le format §10.3 du rapport d'architecture |
| `brains/mechanical.py`, `catalog.py`, `data/catalog.json` | Réponses mécaniques et données de démonstration |
| `evolution.py` | Lecture des webhooks et envoi par Evolution |
| `render.py`, `messages.py` | Mise en forme WhatsApp et textes fixes (accueil, urgence, secours) |
| `state.py`, `logs.py` | Conversations, doublons, limite de débit ; logs sans contenu |
| `cli.py` | Discussion dans le terminal |
| `setup_instance.py` | Création de l'instance Evolution, du webhook et du QR code |

- Document de conception : [`docs/superpowers/specs/2026-11-29-sira-whatsapp-design.md`](../../docs/superpowers/specs/2026-11-29-sira-whatsapp-design.md)
- Plan d'implémentation : [`docs/superpowers/plans/2026-12-05-sira-whatsapp.md`](../../docs/superpowers/plans/2026-12-05-sira-whatsapp.md)

> **Sira ne pose jamais de diagnostic** et ne conseille ni traitement ni dosage. Les fiches proposées sont des **exemples fictifs** jusqu'à ce que des données vérifiées soient disponibles.

## Discuter avec Sira sans WhatsApp

Il faut seulement [uv](https://docs.astral.sh/uv/). Les commandes suivantes se lancent depuis ce dossier :

```bash
uv run python -m sira_whatsapp.cli     # écrire, puis Entrée ; /quitter pour sortir
uv run pytest -q                       # tests automatiques
```

La discussion utilise exactement le même traitement que WhatsApp : urgences, accueil, réponses et mise en forme.

## Lancer sur WhatsApp

**Prérequis**

- Un **numéro WhatsApp dédié**, sur une carte SIM réservée à Sira. N'utilisez jamais un numéro personnel : cette connexion n'est pas officielle et le numéro peut être banni.
- Docker Desktop démarré.

- Le téléphone de la SIM dédiée, avec **WhatsApp** ou **WhatsApp Business** activé sur ce numéro. Il doit rester allumé et connecté.

Toutes les commandes se lancent depuis `services/whatsapp`.

**Étapes**

1. Copiez le fichier de configuration :

   ```bash
   cp .env.example .env
   ```

2. Dans `.env`, renseignez `EVOLUTION_API_KEY`, `POSTGRES_PASSWORD`, `WEBHOOK_SECRET` et `CONVERSATION_SECRET`. Pour générer chaque secret :

   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(32))"
   ```

   N'écrivez **pas de commentaire en fin de ligne** dans `.env`. Docker Compose le prendrait pour une valeur.
3. Démarrez les services :

   ```bash
   docker compose up -d --build
   ```

4. Créez l'instance, configurez le webhook et récupérez le QR code :

   ```bash
   uv run python -m sira_whatsapp.setup_instance
   ```

   La commande affiche « Instance « sira » créée », « Webhook configuré… » et « QR code enregistré… ». Si elle répond « Pas de QR code disponible », attendez 10 secondes et relancez-la. Ouvrez l'image avec `open qrcode/qrcode.png`.
5. Sur le téléphone du numéro dédié, ouvrez WhatsApp, puis **Appareils connectés** > **Connecter un appareil** (menu **⋮** sur Android, **Réglages** sur iPhone). Scannez `qrcode/qrcode.png`. Le QR code expire en moins d'une minute : relancez l'étape 4 si besoin.
6. Vérifiez la connexion. La réponse doit contenir `"state":"open"`. Cette commande lit la clé dans `.env` :

   ```bash
   curl -s -H "apikey: $(grep ^EVOLUTION_API_KEY= .env | cut -d= -f2-)" http://localhost:8080/instance/connectionState/sira
   ```

7. Depuis **un autre téléphone**, écrivez au numéro dédié :

   | Message | Réponse attendue |
   |---|---|
   | `Bonjour` | Présentation de Sira |
   | `je cherche un centre de santé` puis `Cotonou` | Sira demande la ville, puis donne des fiches |
   | `où donner mon sang` | Campagnes à venir |
   | `il ne respire pas` | Réponse d'urgence avec le 112 et le 118 |
   | Une photo sans texte | Sira explique qu'elle ne lit que le texte |

8. Pour suivre le traitement : `docker compose logs -f whatsapp`. Chaque message donne une ligne `event=reply result=sent`, sans aucun contenu.

**Arrêter et redémarrer**

- `docker compose down` arrête tout. La session WhatsApp est gardée dans les volumes Docker.
- `docker compose up -d` redémarre, sans nouveau QR code.
- ⚠️ `docker compose down -v` **efface la session WhatsApp** : il faudrait rescanner le QR code.
- Sira ne répond que tant que la machine qui fait tourner Docker est allumée et connectée.

Mise en ligne permanente : voir [`DEPLOIEMENT-RAILWAY.md`](DEPLOIEMENT-RAILWAY.md).

Le service écoute sur `PORT` (8000 par défaut) et `BIND_HOST` : `127.0.0.1` quand il est lancé directement sur la machine, `::` (IPv4 et IPv6) dans l'image Docker. Les ports ne sont ouverts que sur `127.0.0.1`. Si le port 8000 ou 8080 est déjà utilisé sur votre Mac, changez `WHATSAPP_PORT` ou `EVOLUTION_PORT` dans `.env`. Si vous changez `EVOLUTION_PORT`, mettez aussi à jour `EVOLUTION_HOST_URL` et utilisez ce port à l'étape 6.

**Lien de démo :** `https://wa.me/<NUMERO>?text=Bonjour%20Sira`, avec le numéro au format international et sans `+`. Vous pouvez en faire un QR code avec n'importe quel générateur hors ligne.

## Passer au service d'intelligence

L'API Sira de l'équipe IA est documentée sur <https://dj-alone--sira-api.us-east.modal.run/docs>.

1. Dans `.env`, renseignez :
   - `SIRA_BRAIN_URL=https://dj-alone--sira-api.us-east.modal.run` (l'ancienne adresse finissant par `/v1/chat` marche aussi) ;
   - `SIRA_BRAIN_API_KEY`, avec la clé fournie par l'équipe IA. Elle est envoyée dans l'en-tête `X-API-Key`.
2. Relancez seulement notre service :

   ```bash
   docker compose up -d whatsapp
   ```

   Dans le terminal, `uv run python -m sira_whatsapp.cli` utilise aussi l'API dès que `SIRA_BRAIN_URL` est renseignée.

**Comment l'API est appelée**

Les modèles de Sira se mettent en veille après environ 10 minutes sans message, et leur réveil prend une à trois minutes. Le service utilise donc le mode asynchrone :

1. première salutation : `POST /v1/warmup` réveille les modèles pendant que la personne écrit sa question ;
2. question : `POST /v1/chat/async` renvoie un `job_id` ;
3. `GET /v1/chat/jobs/{job_id}` est interrogé toutes les 3 secondes, jusqu'à `SIRA_BRAIN_TIMEOUT` secondes au total (180 par défaut) ;
4. si la réponse n'est pas arrivée après 4 secondes, la personne reçoit « Sira réfléchit… ».

Une urgence écrite pendant ce temps reçoit une réponse immédiate : elle n'attend pas la fin de la réponse en cours.

**Ce qui est envoyé à l'API** (`POST /v1/chat/async`)

```json
{"message": "...", "session_id": "<valeur renvoyée par la réponse précédente, ou null>",
 "user_id": "<référence anonyme HMAC>", "channel": "whatsapp", "country": "BJ", "response_mode": "text"}
```

Le numéro de téléphone n'est jamais envoyé. Le texte du message peut toutefois contenir des données de santé.

**Comment la réponse est affichée**

- `reply` devient le texte du message, suivi des `sources` (« Sources : Paludisme (OMS) »).
- `referrals` devient au plus 3 fiches : spécialité, lieu, date, horaires, téléconsultation. Les fiches de démonstration portent la mention « exemple fictif ». Seuls les liens internes (`/app/...`) sont gardés. Les téléphones ne sont pas affichés.
- Si `emergency` vaut `true`, toute la réponse est remplacée par notre message d'urgence fixe, avec les numéros du Bénin.
- Les urgences sont aussi détectées **avant** l'appel à l'API.
- Si l'API est en panne, refuse la clé, met plus de `SIRA_BRAIN_TIMEOUT` secondes à répondre ou renvoie une réponse invalide, la personne reçoit le message de secours.

`SIRA_BRAIN_FORMAT=care4all-10.3` permet d'utiliser à la place le format du §10.3 du rapport d'architecture, décrit au §4 du document de conception.

**Notes pour l'équipe IA**

- L'API ne suit pas le format §10.3 du rapport d'architecture. Cet adaptateur fait la traduction ; le rapport est à mettre à jour, ou l'API à aligner, en équipe.
- Le webhook Meta de l'API (`/v1/channels/whatsapp/webhook`) n'est pas utilisé : le canal WhatsApp passe par ce service. Un même numéro ne peut pas être branché à la fois sur l'API officielle de Meta et sur Evolution.
- L'API est hébergée sur Modal. Si `/health` renvoie 404 avec « workspace … is disabled », l'espace Modal est désactivé : seul son propriétaire peut le réactiver.

## Notes vocales

- Elles demandent le service d'intelligence (`SIRA_BRAIN_URL`). Sans lui, Sira invite à écrire.
- Durée maximale : 2 minutes. La réponse arrive par écrit, avec ce que Sira a compris, puis en note vocale.
- Langue : français par défaut. La personne écrit simplement « fon », « éwé », « anglais » ou « je parle fon » pour en changer. Ce choix suit la conversation et s'oublie avec elle.
- Voix : en français, une voix féminine locale (Piper « siwis », CC BY 4.0), incluse dans l'image Docker ; aucun texte n'est envoyé à un service de synthèse. En fon et en éwé, la voix de l'API Sira. En anglais, réponse écrite seulement.
- Hors Docker, la voix française est désactivée tant que `SIRA_VOICE_MODEL` n'indique pas le chemin d'un modèle Piper (`.onnx`, avec son `.onnx.json` à côté) ; la réponse écrite suffit.
- Les urgences sont aussi cherchées dans la transcription, donc après la réponse de Sira : à l'écrit, l'alerte est immédiate.
- L'audio n'est ni enregistré sur disque ni journalisé par ce service.

## Liens vers l'app

`SIRA_APP_URL` contient l'adresse de l'app web, sans `/` final, par exemple `http://localhost:5173`. Si cette variable est vide, aucun lien n'est envoyé.

Les réponses mécaniques utilisent seulement les routes qui existent déjà : `/app/annuaire`, `/app/campagnes`, `/app/sante-conseils` et `/app/aide`.

## Urgences

Le filtre (`src/sira_whatsapp/emergency.py` et `data/emergency_patterns.json`) ne fait pas appel à une IA. En cas de doute, il déclenche l'alerte.

Les numéros viennent de `EMERGENCY_NUMBERS`. La [liste ARCEP Bénin v1.1 du 01/06/2026](https://arcep.bj/wp-content/uploads/2026/06/Num%C3%A9ros-courts-dacc%C3%A8s-aux-services-durgence-ou-dint%C3%A9r%C3%AAt-g%C3%A9n%C3%A9ral-et-aux-services-dassistance.pdf) attribue :

- le **112** au SAMU-Bénin ;
- le **118** aux sapeurs-pompiers.

Avant toute utilisation réelle :

- confirmez ces numéros auprès des services concernés, **sans faire d'appel test** ;
- faites relire les expressions et les textes par un professionnel de santé.

## Confidentialité

- Nos logs contiennent seulement le type d'événement, le résultat et la durée. Ils ne contiennent jamais de texte, de numéro, de nom ni de secret.
- **Evolution 2.3.8 écrit chaque message reçu en clair dans ses logs.** Les logs de son conteneur sont donc désactivés dans `docker-compose.yml` (`logging: driver: none`). Pour un diagnostic, réactivez-les **temporairement**, avec des messages de test seulement.
- Evolution n'enregistre ni les messages, ni les contacts, ni les conversations. Sa télémétrie est désactivée.
- Le service d'intelligence reçoit une référence anonyme (`channel_user_ref`), jamais le numéro. Le contenu du message peut toutefois contenir des données de santé.
- Les fichiers `.env`, les sessions WhatsApp, rangées dans des volumes Docker, et `qrcode/` ne doivent jamais être commités.

## Problèmes courants

| Symptôme | Piste |
|---|---|
| Le QR code a expiré | Relancez `uv run python -m sira_whatsapp.setup_instance`. |
| Aucune réponse, et `docker compose logs whatsapp` n'affiche aucun `event=reply` | Le webhook n'arrive pas. Relancez `setup_instance`, puis vérifiez que `WEBHOOK_SECRET` est le même dans `.env` et dans le webhook enregistré. |
| `event=reply result=sent`, mais rien n'arrive sur le téléphone | Le message est peut-être resté en `PENDING`, un problème signalé avec Baileys. Vérifiez l'état de l'instance (`state: open`), puis reconnectez-la en scannant un nouveau QR code. Si le problème continue, testez sans `DATABASE_SAVE_DATA_NEW_MESSAGE=false`, après accord de l'équipe : cette option enregistre les messages. |
| `event=reply result=send_failed` | Evolution est arrêté, ou `EVOLUTION_API_KEY` est différente entre les deux services. |
| Le service refuse de démarrer | Le message indique la variable manquante ou mal formée. |
| `event=reply result=fallback` avec l'API Sira | L'API a refusé la clé, n'a pas répondu à temps ou a renvoyé une réponse invalide. Vérifiez `SIRA_BRAIN_API_KEY`, puis augmentez `SIRA_BRAIN_TIMEOUT`. |
| Un port est déjà utilisé | Changez `WHATSAPP_PORT` ou `EVOLUTION_PORT` dans `.env`. |

## Limites connues et suites prévues

- **Connexion non officielle.** Baileys imite WhatsApp Web : le numéro peut être banni. Pour un vrai lancement, passer à l'API officielle de Meta (WhatsApp Cloud API) ; seul `evolution.py` serait à remplacer.
- **Version figée.** Evolution 2.3.8 est la dernière version gratuite ; les versions 2.4.0 et suivantes demandent une licence.
- **Notes vocales en fon et en éwé.** La compréhension dépend du modèle de l'API Sira et peut se tromper : la réponse rappelle toujours ce qui a été compris. Comptez jusqu'à 3 minutes au réveil des modèles.
- **Déploiement.** Pas à pas dans [`DEPLOIEMENT-RAILWAY.md`](DEPLOIEMENT-RAILWAY.md). Sur Railway, les logs d'Evolution contiennent les messages en clair et ne peuvent pas être coupés : réservé à une démo avec des messages de test.
- **À valider avant un usage réel :** les numéros d'urgence auprès des services concernés, et les expressions et textes d'urgence par un professionnel de santé.
- **Redémarrage pendant une réponse.** Les réponses en attente sont en mémoire : si le service redémarre, elles sont perdues et la personne doit reposer sa question.
- **Petits défauts connus :**
  - une réponse peut dépasser 4 000 caractères quand la présentation s'ajoute ;
  - la coupe d'un texte trop long peut casser un lien ;
  - les caractères Unicode invisibles sont encore acceptés dans les liens ;
  - une même personne vue avec deux identifiants WhatsApp aura deux conversations ;
  - Docker n'attend que 10 s à l'arrêt, au lieu des 25 s prévues par le service.
