# Sira sur WhatsApp

Ce service relie WhatsApp à Sira, l'agente santé de Care4All. Il reçoit les messages par [Evolution API](https://github.com/EvolutionAPI/evolution-api) 2.3.8, qui utilise une connexion Baileys par QR code, puis renvoie la réponse.

Avant de répondre, il vérifie les urgences. Les réponses viennent ensuite de l'une de ces deux sources :

- des **réponses mécaniques**, utilisées par défaut, qui suivent des règles et utilisent les données de démonstration de l'app ;
- le **service d'intelligence** Sira, dès que `SIRA_BRAIN_URL` est renseigné.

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

5. Sur le téléphone du numéro dédié, ouvrez WhatsApp, puis **Appareils connectés** > **Connecter un appareil**. Scannez `qrcode/qrcode.png`. Le QR code expire vite : relancez l'étape 4 si besoin.
6. Vérifiez la connexion. La réponse doit contenir `"state":"open"` :

   ```bash
   curl -s -H "apikey: <EVOLUTION_API_KEY>" http://localhost:8080/instance/connectionState/sira
   ```

7. Depuis **un autre téléphone**, écrivez « Bonjour » au numéro dédié.

Les ports ne sont ouverts que sur `127.0.0.1`. Si le port 8000 ou 8080 est déjà utilisé sur votre Mac, changez `WHATSAPP_PORT` ou `EVOLUTION_PORT` dans `.env`. Si vous changez `EVOLUTION_PORT`, mettez aussi à jour `EVOLUTION_HOST_URL` et utilisez ce port à l'étape 6.

**Lien de démo :** `https://wa.me/<NUMERO>?text=Bonjour%20Sira`, avec le numéro au format international et sans `+`. Vous pouvez en faire un QR code avec n'importe quel générateur hors ligne.

## Passer au service d'intelligence

L'API Sira de l'équipe IA est documentée sur <https://hjuste-dev--sira-api.us-east.modal.run/docs>.

1. Dans `.env`, renseignez :
   - `SIRA_BRAIN_URL=https://hjuste-dev--sira-api.us-east.modal.run/v1/chat` ;
   - `SIRA_BRAIN_API_KEY`, avec la clé fournie par l'équipe IA. Elle est envoyée dans l'en-tête `X-API-Key`.
2. Relancez seulement notre service :

   ```bash
   docker compose up -d whatsapp
   ```

   Dans le terminal, `uv run python -m sira_whatsapp.cli` utilise aussi l'API dès que `SIRA_BRAIN_URL` est renseignée.

**Ce qui est envoyé à l'API** (`POST /v1/chat`)

```json
{"message": "...", "session_id": "<valeur renvoyée par la réponse précédente, ou null>",
 "user_id": "<référence anonyme HMAC>", "channel": "whatsapp", "country": "BJ", "response_mode": "text"}
```

Le numéro de téléphone n'est jamais envoyé. Le texte du message peut toutefois contenir des données de santé.

**Comment la réponse est affichée**

- `reply` devient le texte du message.
- `referrals` devient au plus 3 fiches. Seuls les liens internes (`/app/...`) sont gardés. Les téléphones ne sont pas affichés.
- Si `emergency` vaut `true`, toute la réponse est remplacée par notre message d'urgence fixe, avec les numéros du Bénin.
- Les urgences sont aussi détectées **avant** l'appel à l'API.
- Si l'API est en panne, refuse la clé, met plus de `SIRA_BRAIN_TIMEOUT` secondes à répondre ou renvoie une réponse invalide, la personne reçoit le message de secours.

`SIRA_BRAIN_FORMAT=care4all-10.3` permet d'utiliser à la place le format du §10.3 du rapport d'architecture, décrit au §4 du document de conception.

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
