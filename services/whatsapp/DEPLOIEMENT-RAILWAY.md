# Déployer Sira WhatsApp sur Railway

Ce guide met en ligne le relais WhatsApp sur [Railway](https://railway.com), pour que Sira réponde en permanence, même quand le Mac est éteint.

Durée : environ 30 minutes la première fois.

## Ce qu'on va créer

Un projet Railway avec **3 services** :

| Service | Rôle | Adresse publique |
|---|---|---|
| **Postgres** | Base interne d'Evolution (session WhatsApp, instance) | Non |
| **evolution-api** | Connexion à WhatsApp (Evolution API 2.3.8) | Oui, protégée par la clé API, pour configurer l'instance depuis le Mac |
| **whatsapp** | Notre service (urgences, réponses, API Sira) | Non : seul Evolution l'appelle, par le réseau privé |

En local, `docker-compose.yml` utilise aussi Redis. Sur Railway, on s'en passe : Evolution garde son cache en mémoire et la session WhatsApp dans Postgres. C'est un service de moins à payer et à surveiller.

⚠️ **Les noms des services comptent.** Nommez-les exactement `Postgres`, `evolution-api` et `whatsapp` : les variables ci-dessous y font référence.

## Avant de commencer

1. **Un compte Railway** avec un moyen de paiement ou un crédit d'essai. Railway est payant à l'usage : vérifiez les tarifs en cours. Evolution doit rester allumé en continu.
2. **L'accès au code**, au choix :
   - le dépôt personnel `Martial2023/Sira-Bot-Whatsapp`, qui ne contient que ce service ;
   - le dépôt `victoria005-alm/Care4All`, si Victoria y autorise l'application GitHub de Railway ;
   - aucun dépôt : voir « Sans accès GitHub » à la fin.

   L'adresse e-mail du compte Railway peut être différente de celle de GitHub. Connectez-vous à Railway avec votre adresse Gmail, puis reliez GitHub dans **Account Settings**. Dans GitHub > **Settings** > **Applications** > **Railway App** > **Configure**, choisissez **Only select repositories** et le seul dépôt utile.
3. **Quatre secrets**, à générer sur le Mac et à garder dans un gestionnaire de mots de passe :

   ```bash
   for n in EVOLUTION_API_KEY WEBHOOK_SECRET CONVERSATION_SECRET; do echo "$n=$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"; done
   ```

   Railway crée lui-même le mot de passe de Postgres. Utilisez des valeurs **différentes** de celles du `.env` local.
4. **La décision d'équipe sur la confidentialité.** Evolution 2.3.8 écrit chaque message reçu en clair dans ses logs, et Railway ne permet pas de les couper. Toute personne membre du projet Railway peut donc lire les messages. Acceptable pour une démo avec des messages de test ; pas pour de vrais utilisateurs.

## Étape 1 — Créer le projet et Postgres

1. Sur Railway : **New Project** > **Empty Project**.
2. Dans le projet : **+ Create** > **Database** > **PostgreSQL**. Gardez le nom `Postgres`.

## Étape 2 — Créer le service Evolution

1. **+ Create** > **Docker Image**, puis saisissez `evoapicloud/evolution-api:v2.3.8`. Renommez le service en `evolution-api` (clic sur le nom > **Settings** > **Service Name**).
2. **Variables** > **Raw Editor**, collez le bloc suivant, puis remplacez `<EVOLUTION_API_KEY>` par votre secret :

   ```env
   AUTHENTICATION_API_KEY=<EVOLUTION_API_KEY>
   SERVER_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}
   SERVER_PORT=8080
   DATABASE_PROVIDER=postgresql
   DATABASE_CONNECTION_URI=${{Postgres.DATABASE_URL}}?schema=evolution_api
   DATABASE_CONNECTION_CLIENT_NAME=sira_whatsapp
   DATABASE_SAVE_DATA_INSTANCE=true
   DATABASE_SAVE_DATA_NEW_MESSAGE=false
   DATABASE_SAVE_MESSAGE_UPDATE=false
   DATABASE_SAVE_DATA_CONTACTS=false
   DATABASE_SAVE_DATA_CHATS=false
   DATABASE_SAVE_DATA_LABELS=false
   DATABASE_SAVE_DATA_HISTORIC=false
   DATABASE_DELETE_MESSAGE=false
   CACHE_REDIS_ENABLED=false
   CACHE_LOCAL_ENABLED=true
   TELEMETRY_ENABLED=false
   WEBHOOK_GLOBAL_ENABLED=false
   LOG_LEVEL=ERROR,WARN
   LOG_BAILEYS=error
   DEL_INSTANCE=false
   CONFIG_SESSION_PHONE_CLIENT=Care4All Sira
   ```

   Gardez `${{...}}` tel quel : Railway le remplace par la bonne valeur.
3. **Settings** > **Networking** > **Generate Domain**, avec le port **8080**. Notez l'adresse obtenue (`https://…up.railway.app`).
4. Clic droit sur le service > **Attach Volume**, chemin de montage `/evolution/instances`.
5. **Settings** : vérifiez que **Serverless** (mise en veille) est **désactivé**. Une mise en veille couperait la connexion à WhatsApp.
6. **Deploy**. Dans **Deployments** > **View Logs**, attendez la fin des migrations de la base et le démarrage du serveur.

Vérification depuis le Mac, en remplaçant l'adresse :

```bash
curl -s https://<adresse-evolution>/
```

La réponse doit contenir un message de bienvenue d'Evolution et la version `2.3.8`.

## Étape 3 — Créer notre service

1. **+ Create** > **GitHub Repo** > le dépôt choisi. Renommez le service en `whatsapp`.
2. **Settings** (avec le dépôt personnel : branche `main`, **Root Directory** et **Watch Paths** vides) :
   - **Source** > **Branch** : `dev` ;
   - **Root Directory** : `/services/whatsapp`. Railway y trouve le `Dockerfile` tout seul ;
   - **Watch Paths** : `/services/whatsapp/**`, pour ne pas redéployer à chaque changement de l'app web ;
   - **Healthcheck Path** : `/health` ;
   - **Serverless** : désactivé ;
   - **Networking** : ne générez **pas** d'adresse publique.
3. **Variables** > **Raw Editor**, collez puis remplacez les deux secrets :

   ```env
   EVOLUTION_API_URL=http://${{evolution-api.RAILWAY_PRIVATE_DOMAIN}}:8080
   EVOLUTION_API_KEY=${{evolution-api.AUTHENTICATION_API_KEY}}
   EVOLUTION_INSTANCE=sira
   WEBHOOK_SECRET=<WEBHOOK_SECRET>
   CONVERSATION_SECRET=<CONVERSATION_SECRET>
   EMERGENCY_NUMBERS=SAMU-Bénin:112,Sapeurs-pompiers:118
   PORT=8000
   SIRA_BRAIN_TIMEOUT=180
   ```

   `PORT=8000` fixe le port pour que l'adresse du webhook ne change jamais.
4. **Deploy**. Dans les logs, vous devez voir `event=startup kind=mechanical` puis `Uvicorn running on http://[::]:8000`.

## Étape 4 — Connecter le numéro WhatsApp

**Déconnectez d'abord l'installation locale**, sinon deux installations répondraient au même message :

1. Sur le Mac, arrêtez les services locaux s'ils tournent : `docker compose down`. Ne les relancez plus avec ce numéro.
2. Sur le téléphone de la SIM dédiée : WhatsApp > **Appareils connectés**, touchez l'ancien appareil, puis **Déconnexion**.

Puis, depuis `services/whatsapp` sur le Mac :

1. Préparez le fichier de configuration Railway :

   ```bash
   cp .env.railway.example .env.railway
   open -e .env.railway
   ```

   Renseignez `EVOLUTION_API_KEY` (même valeur que sur `evolution-api`), `WEBHOOK_SECRET` (même valeur que sur `whatsapp`) et `EVOLUTION_HOST_URL` (l'adresse publique notée à l'étape 2). Ce fichier est ignoré par Git.
2. Créez l'instance, le webhook et le QR code :

   ```bash
   uv run python -m sira_whatsapp.setup_instance --env-file .env.railway
   open qrcode/qrcode.png
   ```

3. Sur le téléphone : WhatsApp > **Appareils connectés** > **Connecter un appareil**, puis scannez. Le QR code expire en moins d'une minute : relancez la commande si besoin.
4. Vérifiez la connexion. La réponse doit contenir `"state":"open"` :

   ```bash
   curl -s -H "apikey: $(grep ^EVOLUTION_API_KEY= .env.railway | cut -d= -f2-)" "$(grep ^EVOLUTION_HOST_URL= .env.railway | cut -d= -f2-)/instance/connectionState/sira"
   ```

5. Depuis un autre téléphone, écrivez « Bonjour » au numéro. Dans Railway > `whatsapp` > **Logs**, chaque message donne `event=reply result=sent`.

## Étape 5 — Brancher l'API Sira (quand la clé est disponible)

1. Railway > `whatsapp` > **Variables** > **+ New Variable** :
   - `SIRA_BRAIN_URL` = `https://hjuste-dev--sira-api.us-east.modal.run`
   - `SIRA_BRAIN_API_KEY` = la clé fournie par l'équipe IA
2. Railway redéploie automatiquement **ce seul service**, en une minute environ. Les logs affichent alors `event=startup kind=sira-api` au lieu de `kind=mechanical`.

Pas de QR code à refaire : la session WhatsApp est gardée par Evolution, qui n'est pas redémarré.

Si les premiers messages reçoivent le message de secours (`result=fallback` dans les logs), les modèles mettent peut-être plus de 3 minutes à se réveiller : passez `SIRA_BRAIN_TIMEOUT` à `300`. Si tous les messages échouent, vérifiez la clé avec l'équipe IA.

## Mises à jour

- **Nouveau code** : chaque push sur la branche suivie redéploie `whatsapp` automatiquement. La session WhatsApp n'est pas touchée.
- **Changement de variable** : redéploiement automatique du service concerné.
- **Evolution** : gardez l'image `v2.3.8`. Les versions 2.4.0 et suivantes demandent une licence.

## Sans accès GitHub

Avec la [CLI Railway](https://docs.railway.com/guides/cli), depuis `services/whatsapp` :

```bash
railway login
railway link        # choisir le projet, puis le service whatsapp
railway up
```

Le code est envoyé depuis le Mac. Il faut relancer `railway up` à chaque nouvelle version.

## Problèmes courants

| Symptôme | Piste |
|---|---|
| `evolution-api` redémarre en boucle | Lisez ses logs : en général `DATABASE_CONNECTION_URI` mal recopiée, ou service Postgres pas nommé `Postgres`. |
| `setup_instance` : « Création de l'instance refusée (statut 401) » | `EVOLUTION_API_KEY` de `.env.railway` différente de `AUTHENTICATION_API_KEY` sur Railway. |
| `setup_instance` : erreur de connexion | `EVOLUTION_HOST_URL` incorrecte, ou adresse publique générée sur un autre port que 8080. |
| Aucun `event=reply` dans les logs de `whatsapp` | Le webhook n'arrive pas : vérifiez le nom du service (`whatsapp`), `PORT=8000`, et relancez `setup_instance --env-file .env.railway`. |
| `event=reply result=send_failed` | `EVOLUTION_API_URL` ou `EVOLUTION_API_KEY` incorrecte sur `whatsapp`. |
| `whatsapp` refuse de démarrer | Le log indique la variable manquante ou mal formée. |
| Il faut rescanner après chaque redéploiement d'Evolution | Volume absent sur `/evolution/instances`, ou `DATABASE_SAVE_DATA_INSTANCE` différent de `true`. |
| Deux réponses au même message | L'installation locale est encore connectée : déconnectez-la (étape 4). |
