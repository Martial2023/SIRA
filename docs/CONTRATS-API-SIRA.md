# Contrats de l'API Sira

> Source : `https://hjuste-dev--sira-api.us-east.modal.run/openapi.json`, OpenAPI 3.1, « Sira — Agent santé Care4All », version 1.0.0, téléchargé le 11/12/2026.
> Ce document **recopie le contrat publié** : aucune route n'est inventée. La colonne « Vérifié » indique ce qui a réellement été appelé pendant l'audit.

## 1. Généralités

| Élément | Valeur |
|---|---|
| Base | `https://hjuste-dev--sira-api.us-east.modal.run` (environnement du coéquipier, sur Modal) |
| Technologie | FastAPI (format OpenAPI et des erreurs `detail`) |
| Authentification | En-tête `X-API-Key`, « clé service-à-service Care4All » (une clé par service consommateur) |
| Format | JSON ; `multipart/form-data` pour l'audio ; `text/event-stream` pour le streaming |
| Démarrage à froid | Le premier `/ready` a répondu **503 `degraded`** en ~17 s (modèle de langage et voix non chargés), puis **200 `ready`** en 1–2 s |
| Avertissement intégré | « Sira fournit des informations générales et ne remplace pas un professionnel de santé. » |

## 2. Inventaire des routes

| Méthode | Route | Rôle | Auth | Vérifié pendant l'audit |
|---|---|---|---|---|
| GET | `/health` | Le processus répond | Non | ✅ 200 `{"status":"ok"}` |
| GET | `/ready` | État des dépendances | Non | ✅ 503 au réveil, puis 200 (détail ci-dessous) |
| GET | `/v1/languages` | Langues par canal | Non | ✅ 200 (détail ci-dessous) |
| POST | `/v1/chat` | Question écrite | Clé | ✅ 401 sans clé ou avec une clé invalide ; ❌ réponse non testée (pas de clé) |
| POST | `/v1/chat/stream` | Réponse écrite en streaming (SSE) | Clé | ❌ Non testé (pas de clé) |
| POST | `/v1/chat/voice` | Note vocale → réponse | Clé | ❌ Non testé |
| POST | `/v1/speech/transcribe` | Transcription | Clé | ❌ Non testé |
| POST | `/v1/speech/translate` | Traduction fr ↔ fon / éwé | Clé | ❌ Non testé |
| POST | `/v1/speech/synthesize` | Synthèse vocale | Clé | ❌ Non testé |
| GET | `/v1/sessions/{session_id}` | Historique d'une conversation | Clé | ✅ 401 sans clé ; ❌ contenu non testé |
| DELETE | `/v1/sessions/{session_id}` | Effacement d'une conversation | Clé | ❌ Non testé |
| GET / POST | `/v1/channels/whatsapp/webhook` | Webhook Meta | Jeton Meta | ⛔ Hors périmètre, non appelé |

### Réponses observées

```json
GET /ready   (après réveil)
{"status":"ready","dependencies":{"llm":true,"speech":{"asr":true,"mt":true,"tts":true},"sessions":true},"directory":"seed"}

GET /v1/languages
{"text_input":["en","fr"],"voice_input":["en","ewe","fon","fr"],"voice_output":["en","ewe","fon","fr"],
 "labels":{"fr":"Français","en":"English","fon":"Fɔngbè","ewe":"Eʋegbe"},
 "translation_pairs":["fr-fon","fon-fr","fr-ewe","ewe-fr"]}

POST /v1/chat  (sans clé ou avec une clé invalide)
401 {"detail":"Clé API invalide ou absente"}
```

`"directory":"seed"` signifie que Sira puise ses orientations dans **son propre jeu de données d'amorçage**. À confirmer avec le coéquipier : origine de ces données (réelles et vérifiées, ou fictives) et existence d'un mode `directory` branché sur Care4All.

## 3. Chat : `POST /v1/chat` et `POST /v1/chat/stream`

### Requête `ChatRequest`

| Champ | Type | Obligatoire | Description publiée | Règle Care4All |
|---|---|---|---|---|
| `message` | string, ≥ 1 caractère non blanc | ✅ | Question de l'utilisateur (fr ou en) | Limiter la longueur côté NestJS (par exemple 2 000 caractères) |
| `session_id` | string \| null | | Absent ⇒ nouvelle session | Fourni **uniquement par NestJS**, d'après sa propre table de correspondance |
| `user_id` | string \| null | | « Identifiant utilisateur côté Care4All (pseudonymisé) » | **Jamais l'UUID, l'e-mail ni le nom** : un pseudonyme dérivé (HMAC) ou rien |
| `language` | `fr` \| `en` \| null | | Absent ⇒ détection automatique | Préférence de langue de l'utilisateur |
| `channel` | `web` \| `pwa` \| `whatsapp` \| `api` | | Défaut `api` | `pwa` |
| `response_mode` | `text` \| `audio` \| `both` | | Défaut `text` | `text` au premier lot |
| `voice_language` | `fr` \| `en` \| `fon` \| `ewe` \| null | | Langue de la réponse vocale | Lot vocal ultérieur |
| `country` | string \| null | | Code ISO (BJ, TG…) pour l'orientation et les urgences | `BJ` par défaut, modifiable |
| `location` | string \| null | | Ville ou commune | **Uniquement si l'utilisateur l'a renseignée** (préférence de localité), jamais de géolocalisation précise |

### Réponse `ChatResponse` (200)

| Champ | Type | Obligatoire | Usage dans la PWA |
|---|---|---|---|
| `session_id` | string | ✅ | Conservé par NestJS, pas forcément exposé au navigateur |
| `reply` | string | ✅ | Bulle de réponse, en **texte brut** (pas de HTML interprété) |
| `reply_language` | Lang | ✅ | Attribut `lang` de la bulle |
| `reply_pivot` | string \| null | | Version française quand la sortie est en fon ou éwé (traçabilité) |
| `intent` | `greeting` \| `health_info` \| `symptoms` \| `orientation` \| `campaign` \| `emergency` \| `out_of_scope` | ✅ | Choix de la présentation |
| `emergency` | bool | (défaut false) | Affiche le bandeau d'urgence **avant** la réponse |
| `referrals` | `Referral[]` | | Cartes de résultats |
| `audio` | `AudioPayload` \| null | | Lot vocal |
| `transcript`, `transcript_translation` | string \| null | | Entrée vocale |
| `disclaimer` | string | ✅ | Affiché sous la réponse |
| `warnings` | string[] | | Avertissements à afficher |
| `latency_ms` | int | ✅ | Mesure, non affichée |

### `Referral`

| Champ | Type | Obligatoire |
|---|---|---|
| `kind` | `professional` \| `facility` \| `campaign` | ✅ |
| `id` | string | ✅ |
| `name` | string | ✅ |
| `description`, `specialty`, `city`, `country`, `phone`, `address`, `url`, `starts_at`, `ends_at` | string \| null | |

**Adaptations nécessaires pour Care4All**

- Il manque un type `organisation` (ONG) et un type `contenu` (fiche Santé & Conseils).
- `id` doit être l'identifiant Care4All (UUID ou slug) pour construire un lien interne fiable.
- NestJS doit **re-vérifier chaque `referral`** contre Neon (existence, statut approuvé ou publié, coordonnées publiques) avant de l'afficher. Toute donnée non retrouvée est retirée.

### Streaming SSE (`/v1/chat/stream`)

Ordre des événements publié : `meta` (`session_id`, `intent`, `emergency`, `referrals`) → `delta` (texte) … → `done` (`disclaimer`, `latency_ms`) ; `error` possible. Le schéma exact de chaque événement n'est pas détaillé dans l'OpenAPI : **à demander au coéquipier**. Le chemin envisagé est PWA ← SSE ← NestJS (relais) ← SSE ← Sira.

### Erreurs publiées

| Code | Signification publiée | Réaction Care4All |
|---|---|---|
| 401 | Clé API invalide | Ne doit jamais arriver jusqu'au navigateur : 503 `SIRA_INDISPONIBLE` et alerte dans les journaux serveur |
| 422 | Entrée invalide | 400 avec message neutre |
| 502 | Erreur d'un service dépendant | 503 « Sira est momentanément indisponible » ; aucune réponse inventée |
| 503 + `Retry-After` | Service en démarrage | Un seul nouvel essai côté NestJS, puis message « Sira se réveille, réessayez dans un instant » |

Aucun quota ni limitation de débit n'est documenté côté Sira : **à demander**.

## 4. Voix et traduction

| Route | Entrée | Sortie |
|---|---|---|
| `/v1/chat/voice` | multipart : `audio` (ogg/opus, webm, mp3, m4a, wav), `language` (fr/en/fon/ewe), `session_id`, `user_id`, `channel`, `response_mode` (défaut `both`), `voice_language`, `audio_format` (wav/ogg/mp3), `country`, `location` | `ChatResponse` (avec `transcript`, `audio`) |
| `/v1/speech/transcribe` | multipart : `audio`, `language`, `translate` (défaut true) | `{language, text, translation_fr?}` |
| `/v1/speech/translate` | `{text ≤ 2000, source, target}` | `{text, source, target}` |
| `/v1/speech/synthesize` | `{text ≤ 2000, language, format, translate_from?}` | audio wav, ogg ou mp3 |

Chaîne publiée : Griot-ASR (transcription), Griot-MT (traduction), MedGemma (modèle de langage), MMS-TTS (synthèse vocale).

## 5. Sessions de conversation

`Session` : `id`, `user_id`, `channel`, `preferred_language`, `country`, `location`, `messages[]` (`role`, `content`, `at`), `metadata`, `created_at`, `updated_at`.

| Point | Constat |
|---|---|
| Identifiant | Créé par Sira quand `session_id` est absent |
| Historique | Conservé par Sira (emplacement, durée et chiffrement **non documentés**) |
| Effacement | `DELETE /v1/sessions/{id}` → 204 |
| Isolation | Protégée uniquement par la clé de service : **NestJS doit vérifier que la conversation appartient à l'utilisateur connecté** avant tout `GET` ou `DELETE` |

## 6. Données échangées (minimisation)

| Donnée | Envoyée à Sira ? |
|---|---|
| Message saisi | Oui (nécessaire) |
| Pseudonyme utilisateur | Oui (HMAC serveur, non réversible sans la clé Care4All) |
| Nom, e-mail, téléphone, UUID Care4All | **Non** |
| Ville | Seulement si l'utilisateur l'a choisie lui-même |
| Position GPS | **Non** |
| Cookie ou jeton de session Care4All | **Non, jamais** |
| Clé `X-API-Key` | Serveur uniquement (variable d'environnement NestJS, jamais dans le build React) |
