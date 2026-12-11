# Sira WhatsApp, phase 1 : plan d'implémentation

> **Pour les agents :** sous-skill OBLIGATOIRE : `superpowers:subagent-driven-development` (recommandé) ou `superpowers:executing-plans`. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** créer un service WhatsApp pour Sira. Il reçoit les messages d'Evolution API, gère d'abord les urgences, puis répond avec des réponses mécaniques ou avec le service d'intelligence, selon la configuration.

**Architecture :** un service FastAPI reçoit le webhook d'Evolution 2.3.8. Le traitement d'un message suit toujours cet ordre : contrôle, urgence, réponse, affichage, envoi. La source de réponse utilise toujours l'interface `Brain` :

- `MechanicalBrain` répond avec des règles et les données de démonstration ;
- `HttpBrain` utilise le format du rapport d'architecture (§10.3).

Toutes les données de session sont gardées en mémoire, avec un seul processus.

**Technologies :**

- Python 3.11 et `uv` ;
- FastAPI, uvicorn, httpx et pydantic-settings ;
- pytest, avec le plugin `anyio` fourni par anyio ;
- Docker Compose : Evolution `evoapicloud/evolution-api:v2.3.8`, PostgreSQL 15 et Redis 7.

**Document de conception :** `docs/superpowers/specs/2026-11-29-sira-whatsapp-design.md`. Lisez-le avant chaque tâche. En cas de doute, il fait foi.

## Contraintes globales

- Tout le code se trouve dans `services/whatsapp/`, sur la branche `feat/whatsapp`. Aucun fichier de l'app web n'est modifié.
- Les messages vus par l'utilisateur sont en français. Ils ne posent jamais de diagnostic et ne conseillent jamais de traitement ni de dosage.
- Ne jamais écrire dans les logs de texte de message, de numéro, de JID, de nom WhatsApp, de corps de requête ou de secret.
- Les numéros d'urgence viennent seulement de `EMERGENCY_NUMBERS`, par défaut `SAMU-Bénin:112,Sapeurs-pompiers:118` dans `.env.example`, jamais du code.
- Les limites et délais sont fixés à ces valeurs :

| Réglage | Valeur |
|---|---|
| Doublons ignorés | pendant 3 600 s |
| Messages trop anciens | plus de 600 s |
| Réponses par conversation | 10 au maximum sur 60 s glissantes |
| Fin d'une conversation | 1 800 s sans message |
| Délai de l'intelligence | 20 s, sans nouvel essai |
| Délai d'envoi à Evolution | 10 s, avec 1 seul nouvel essai, seulement après `httpx.ConnectError` |
| Message WhatsApp | 4 000 caractères au maximum |
| Réponse de l'intelligence | 5 éléments au maximum, et 3 fiches par élément `cards` |

- Les activités sont datées dans le fuseau `Africa/Porto-Novo`.
- Les chemins de l'app autorisés pour les réponses mécaniques sont `/app/annuaire`, `/app/campagnes`, `/app/sante-conseils` et `/app/aide`.
- Chaque résultat de démonstration affiché contient « exemple fictif ».
- Les tests ne font aucun appel réseau réel. Utilisez `httpx.MockTransport` et de faux objets.
- Toutes les commandes se lancent depuis `services/whatsapp/`.

## Points à surveiller en revue

1. **Formulations d'urgence réelles :** « Mon bébé a 40 de fièvre », « jarrive plus a respirer », « il est tombé, il ne se réveille pas », ou les mêmes phrases en majuscules et sans accents, déclenchent l'urgence. Voir la tâche 2.
2. **Variantes des données Evolution :** identifiant `@lid`, message éphémère, légende d'une image ou d'une vidéo, `messageTimestamp` en chaîne de caractères. Ils sont lus correctement. Voir la tâche 6.
3. **Messages rapprochés :** deux messages envoyés coup sur coup par la même personne reçoivent leurs réponses dans l'ordre. Voir la tâche 8.
4. **Réponse `200` invalide de l'intelligence :** JSON invalide, `messages: []`, `content` de mauvais type ou `conversation_id` vide. L'utilisateur reçoit le message de secours. Voir la tâche 5.
5. **Réponse trop longue ou lien dangereux :** une réponse de 10 000 caractères est coupée. Plus de 3 fiches sont limitées à 3. Les chemins `//evil.com`, `javascript:alert(1)`, `/a b` et `\\x` sont retirés. Voir la tâche 3.

---

### Task 1: structure du projet, configuration et `/health`

**Fichiers :**
- Créer : `services/whatsapp/pyproject.toml`, `services/whatsapp/.gitignore`, `services/whatsapp/src/sira_whatsapp/__init__.py`, `services/whatsapp/src/sira_whatsapp/config.py`, `services/whatsapp/src/sira_whatsapp/app.py`
- Tests : `services/whatsapp/tests/test_config.py`, `services/whatsapp/tests/test_health.py`
- Ajouter au commit : les documents de conception et de plan

**Interfaces fournies :**
- `EmergencyNumber(label: str, number: str)`, une dataclass figée.
- `Settings(BaseSettings)`, qui lit `.env` et l'environnement sans tenir compte de la casse. Ses champs sont :
  - `evolution_api_url: str = ""` ;
  - `evolution_api_key: SecretStr = SecretStr("")` ;
  - `evolution_instance: str = "sira"` ;
  - `webhook_secret: SecretStr = SecretStr("")` ;
  - `conversation_secret: SecretStr = SecretStr("")` ;
  - `sira_brain_url: str | None = None` ;
  - `sira_brain_api_key: SecretStr | None = None` ;
  - `sira_app_url: str | None = None`, enregistré sans `/` final, et `None` si vide ;
  - `emergency_numbers: str = ""`.
- `Settings.numbers() -> list[EmergencyNumber]` analyse `"Libellé:numéro,Libellé:numéro"`. Il ignore les espaces autour des éléments, retourne `[]` si la valeur est vide et lève `ValueError` si un élément est mal formé.
- `Settings.require_server_secrets() -> None` lève `ConfigError(Exception)` avec le nom de chaque variable vide parmi `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `WEBHOOK_SECRET` et `CONVERSATION_SECRET`.
- `create_app(settings: Settings, **deps) -> FastAPI` appelle `require_server_secrets()` et définit `GET /health`. La tâche 9 complète les dépendances.

- [ ] **Étape 1 : initialiser le projet**

```bash
mkdir -p services/whatsapp && cd services/whatsapp
uv init --lib --name sira-whatsapp --python 3.11 --no-readme .
uv add fastapi "uvicorn[standard]" httpx pydantic-settings
uv add --dev pytest
```

Supprimer le code d'exemple créé par `uv init`. Dans `pyproject.toml`, configurer pytest avec `testpaths = ["tests"]`. Créer un `.gitignore` qui ignore `.env`, `.venv/`, `__pycache__/`, `.pytest_cache/` et `qrcode/`.

- [ ] **Étape 2 : écrire les tests qui doivent échouer**

```python
def test_numbers_parsed():
    s = Settings(emergency_numbers="SAMU-Bénin:112, Sapeurs-pompiers:118")
    assert s.numbers() == [EmergencyNumber("SAMU-Bénin", "112"), EmergencyNumber("Sapeurs-pompiers", "118")]

def test_numbers_empty():
    assert Settings(emergency_numbers="").numbers() == []

def test_numbers_malformed():
    with pytest.raises(ValueError):
        Settings(emergency_numbers="SAMU112").numbers()

def test_app_url_trailing_slash_removed():
    assert Settings(sira_app_url="http://localhost:5173/").sira_app_url == "http://localhost:5173"

def test_missing_server_secrets_named():
    with pytest.raises(ConfigError) as e:
        Settings(evolution_api_url="http://x").require_server_secrets()
    for name in ["EVOLUTION_API_KEY", "WEBHOOK_SECRET", "CONVERSATION_SECRET"]:
        assert name in str(e.value)

def test_health(client):  # client = TestClient(create_app(<settings complets de test>))
    assert client.get("/health").json() == {"status": "ok"}
```

Les tests doivent passer `_env_file=None` à `Settings`, pour ne jamais lire un vrai `.env`.

- [ ] **Étape 3 : vérifier l'échec**

Lancer `uv run pytest -q`. Les tests doivent échouer avec des `ImportError`.

- [ ] **Étape 4 : implémenter `config.py` et `app.py`**

- [ ] **Étape 5 : vérifier la réussite**

Lancer `uv run pytest -q`. Les 6 tests doivent passer.

- [ ] **Étape 6 : faire le commit**

```bash
git add services/whatsapp ../../docs/superpowers
git commit -m "feat(whatsapp): structure du service, configuration et /health"
```

---

### Task 2: normalisation, filtre d'urgence et textes fixes

**Fichiers :**
- Créer : `src/sira_whatsapp/text.py`, `src/sira_whatsapp/emergency.py`, `src/sira_whatsapp/data/emergency_patterns.json`, `src/sira_whatsapp/messages.py`
- Tests : `tests/test_text.py`, `tests/test_emergency.py`, `tests/test_messages.py`

**Interfaces fournies :**
- `normalize(text: str) -> str` :
  1. met le texte en minuscules ;
  2. retire les accents avec NFKD ;
  3. remplace `’` et `` ` `` par `'` ;
  4. remplace tout caractère autre que `[a-z0-9]` par une espace ;
  5. réduit les espaces multiples et retire les espaces au début et à la fin.
- `is_greeting_only(text: str) -> bool` est vrai si le texte normalisé ne contient que des salutations de cette liste : `bonjour`, `bonsoir`, `salut`, `slt`, `bjr`, `hello`, `coucou`, `hey`, `cc`, `sira`, `yo`.
- `EmergencyKind = Literal["general", "suicide"]`.
- `detect_emergency(text: str) -> EmergencyKind | None` applique les expressions régulières du JSON au texte normalisé. Les motifs `suicide` sont testés avant les motifs `general`.
- `messages.py` contient le texte exact des réponses fixes, avec `numbers: list[EmergencyNumber]` :
  - `emergency_reply(kind, numbers, app_url: str | None) -> str` ;
  - `welcome_text() -> str` ;
  - `fallback_reply(numbers) -> str` ;
  - `media_reply(numbers) -> str` ;
  - `numbers_inline(numbers) -> str`, par exemple `"SAMU-Bénin 112, Sapeurs-pompiers 118"`.

**Contenu de `emergency_patterns.json`**

Le fichier contient `{"suicide": [...], "general": [...]}`. Chaque élément est une expression régulière appliquée avec `re.search` au texte normalisé. Aucune limite de mot n'est ajoutée automatiquement : un motif écrit `\b` lui-même s'il en a besoin. Ainsi, `ar+ive` reconnaît aussi « jarrive ». La liste ci-dessous est le **minimum**. On peut ajouter des variantes, mais pas en retirer.

- `suicide` : `suicid`, `me tuer`, `me suicider`, `en finir`, `plus envie de vivre`, `mettre fin a (ma vie|mes jours)`, `(veux|envie de) mourir`, `me faire du mal`.
- `general` :
  - **respiration :** `(n )?ar+ive (plus|pas) a respirer`, `(du mal|difficultes?) a respirer`, `respire (mal|plus|difficilement)`, `ne respire plus`, `etouffe`, `suffoque`, `manque d air` ;
  - **thorax :** `(douleur|mal)s? (a|dans) la poitrine`, `douleurs? thoraciques?` ;
  - **perte de connaissance :** `(perdu|perte de) connaissance`, `evanoui`, `inconscient`, `ne se reveille (pas|plus)`, `tombe dans les pommes` ;
  - **convulsions :** `convuls`, `crise d epilepsie` ;
  - **saignement :** `saigne (beaucoup|enormement|abondamment|sans arret)`, `saignements? (abondants?|importants?)`, `hemorragie`, `perd beaucoup de sang` ;
  - **signes possibles d'AVC :** `paralys`, `visage (deforme|tordu)`, `bouche de travers`, `ne (peut|arrive) plus (parler|bouger)`, `\bavc\b` ;
  - **brûlure :** `brul\w* grave`, `grosse brulure`, `brule gravement` ;
  - **intoxication :** `intoxi`, `empoisonn`, `a (avale|bu) (du |de l |des )?(poison|javel|insecticide|petrole|pesticide)` ;
  - **grossesse :** `perd les eaux`, `accouch`, `contractions`, `(enceinte|grossesse)\b.*\b(saign|douleur|convuls)` ;
  - **nourrisson :** `(bebe|bb|nourrisson|nouveau ne)\b.*\b(fievre|chaud|convuls|respire)`, `(fievre|chaud)\b.*\b(bebe|bb|nourrisson|nouveau ne)` ;
  - **demande explicite :** `\burgence\b`, `\burgent\b`.

**Textes fixes exacts**

Dans les modèles ci-dessous :

- `{numeros}` est remplacé par une ligne `📞 {label} : *{number}*` par numéro, suivie d'une ligne vide, ou par rien si la liste est vide ;
- `{annuaire}` est remplacé par `Lieux de santé (exemples fictifs pour l'instant) : {app_url}/app/annuaire` si `app_url` est renseigné, ou par rien sinon ;
- `{secours}` est remplacé par `appelez les secours ({numbers_inline})` s'il y a des numéros, ou par `contactez les secours` sinon.

```text
general :
⚠️ *Ce que vous décrivez peut être une urgence.*

Appelez tout de suite les secours ou rendez-vous au service de santé le plus proche. N'attendez pas.

{numeros}Je ne peux pas évaluer votre situation : seuls les secours ou un professionnel de santé le peuvent.
{annuaire}

suicide :
💜 *Merci de m'avoir écrit. Ce que vous ressentez compte.*

Si vous pensez à vous faire du mal, ne restez pas seul(e) : appelez maintenant les secours ou rejoignez une personne de confiance.

{numeros}Vous pouvez aussi vous rendre au service de santé le plus proche. Vous n'avez pas à traverser cela seul(e).

welcome_text :
Bonjour, je suis *Sira*, l'assistante santé de Care4All 👋
Je peux vous informer sur la prévention et vous aider à trouver une campagne de santé ou un lieu de santé près de chez vous.
_Je ne remplace pas un médecin et je ne pose pas de diagnostic._

Posez-moi votre question, par exemple : « Où donner mon sang à Cotonou ? »

fallback_reply :
Désolée, je n'arrive pas à répondre pour le moment. Réessayez dans quelques minutes.
Si c'est une urgence, {secours} ou rendez-vous au service de santé le plus proche.

media_reply :
Pour l'instant, je ne peux lire que les messages écrits ✍️. Pouvez-vous m'écrire votre question ?
En cas d'urgence, {secours} ou rendez-vous au service de santé le plus proche.
```

Supprimer les espaces en fin de texte.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

```python
def test_normalize():
    assert normalize("  J’ARRIVE plus à RESPIRER !! ") == "j arrive plus a respirer"

@pytest.mark.parametrize("t", ["Bonjour", "slt sira", "Bonsoir !"])
def test_greeting_only(t): assert is_greeting_only(t)

def test_greeting_with_question(): assert not is_greeting_only("Bonjour, je cherche un médecin")

@pytest.mark.parametrize("t", [
    "mon père n'arrive plus à respirer", "jarrive plus a respirer", "DOULEUR DANS LA POITRINE",
    "il a perdu connaissance", "il est tombé, il ne se réveille pas", "mon fils fait des convulsions",
    "elle saigne beaucoup", "son visage est déformé", "il a bu de la javel", "je suis enceinte et je saigne",
    "Mon bébé a 40 de fièvre", "mon bb est tout chaud", "elle perd les eaux", "c'est urgent"])
def test_general(t): assert detect_emergency(t) == "general"

@pytest.mark.parametrize("t", ["je veux en finir", "j'ai plus envie de vivre", "je pense au suicide"])
def test_suicide(t): assert detect_emergency(t) == "suicide"

@pytest.mark.parametrize("t", [
    "Bonjour", "je cherche un centre de santé à Cotonou", "c'est quoi la drépanocytose ?",
    "où donner mon sang", "comment se protéger du paludisme", "je respire mieux merci"])
def test_not_emergency(t): assert detect_emergency(t) is None

def test_emergency_reply_with_numbers_and_link():
    r = emergency_reply("general", [EmergencyNumber("SAMU-Bénin", "112")], "https://app.test")
    assert "📞 SAMU-Bénin : *112*" in r and "https://app.test/app/annuaire" in r and "fictifs" in r

def test_emergency_reply_without_numbers_still_tells_to_call():
    r = emergency_reply("general", [], None)
    assert "Appelez tout de suite les secours" in r and "📞" not in r and "http" not in r

def test_fallback_mentions_numbers():
    assert "SAMU-Bénin 112" in fallback_reply([EmergencyNumber("SAMU-Bénin", "112")])

def test_no_diagnosis_words_in_fixed_texts():
    for txt in [welcome_text(), fallback_reply([]), media_reply([]),
                emergency_reply("general", [], None), emergency_reply("suicide", [], None)]:
        assert "diagnostic" not in txt.replace("ne pose pas de diagnostic", "")
```

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_text.py tests/test_emergency.py tests/test_messages.py -q`. Les tests doivent échouer avec des `ImportError`.

- [ ] **Étape 3 : implémenter `text.py`, `emergency.py`, le JSON et `messages.py`**

Charger le JSON avec `importlib.resources` et compiler les motifs une seule fois.

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer. Si un test du groupe `test_not_emergency` échoue, rendre le motif plus précis. Ne jamais retirer une phrase des tests d'urgence.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): filtre d'urgence déterministe et textes fixes"`

---

### Task 3: format d'échange et affichage WhatsApp

**Fichiers :**
- Créer : `src/sira_whatsapp/contract.py`, `src/sira_whatsapp/render.py`
- Tests : `tests/test_contract.py`, `tests/test_render.py`

**Interfaces fournies (modèles pydantic, avec les champs inconnus ignorés) :**
- `InMessage(type: Literal["text"] = "text", content: str)`.
- `BrainRequest(channel: Literal["whatsapp"] = "whatsapp", channel_user_ref: str, locale: str = "fr", message: InMessage, conversation_id: str | None = None)`. Il est sérialisé avec `model_dump(mode="json")`. `care4all_user_id` n'est jamais envoyé.
- `Card(title: str, details: str | None = None, path: str | None = None)`.
- `OutMessage(type: str, content: str | list[Card], sources: list[str] = [], intent_id: str | None = None, path: str | None = None)`. Un validateur impose :
  - une liste non vide de `Card` pour `cards` ;
  - une chaîne non vide pour `text`, `action_proposal` et `safety_notice` ;
  - aucune règle pour les autres types.
- `BrainResponse(conversation_id: str, messages: list[OutMessage])`. `conversation_id` doit avoir au moins 1 caractère, et `messages` contenir de 1 à 5 éléments.
- `safe_link(app_url: str | None, path: str | None) -> str | None` retourne `app_url + path` seulement si `app_url` est renseigné et si `path` correspond à `^/(?!/)[^\s\\\x00-\x1f]*$`.
- `has_safety_notice(resp: BrainResponse) -> bool`.
- `render(resp: BrainResponse, app_url: str | None) -> str | None` affiche les éléments selon le tableau d'affichage du §4 :
  - les éléments sont séparés par une ligne vide ;
  - les types inconnus sont ignorés ;
  - les fiches sont limitées à 3 ;
  - les sources apparaissent sous la forme `_Sources : a ; b_` ;
  - un `action_proposal` sans lien valide n'est pas affiché ;
  - au-delà de 4 000 caractères, le texte est coupé à 3 999 caractères suivis de `…` ;
  - la fonction retourne `None` si rien n'est affichable.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

```python
APP = "https://app.test"

def test_request_shape():
    req = BrainRequest(channel_user_ref="ref", message=InMessage(content="salut"))
    assert req.model_dump(mode="json") == {"channel": "whatsapp", "channel_user_ref": "ref", "locale": "fr",
        "message": {"type": "text", "content": "salut"}, "conversation_id": None}

@pytest.mark.parametrize("bad", [
    {"conversation_id": "", "messages": [{"type": "text", "content": "x"}]},
    {"conversation_id": "c", "messages": []},
    {"conversation_id": "c", "messages": [{"type": "text", "content": ""}]},
    {"conversation_id": "c", "messages": [{"type": "cards", "content": "pas une liste"}]},
    {"conversation_id": "c", "messages": [{"type": "text", "content": "x"}] * 6}])
def test_invalid_responses(bad):
    with pytest.raises(ValidationError): BrainResponse.model_validate(bad)

def test_unknown_fields_ignored():
    BrainResponse.model_validate({"conversation_id": "c", "x": 1, "messages": [{"type": "text", "content": "ok", "y": 2}]})

@pytest.mark.parametrize("path", ["//evil.com", "javascript:alert(1)", "/a b", "\\x", "/a\x01", None])
def test_unsafe_paths_dropped(path): assert safe_link(APP, path) is None

def test_no_app_url_no_link(): assert safe_link(None, "/app/aide") is None

def test_render_text_cards_sources():
    r = BrainResponse.model_validate({"conversation_id": "c", "messages": [
        {"type": "text", "content": "Voici :"},
        {"type": "cards", "content": [{"title": f"T{i}", "details": "d", "path": "/app/annuaire"} for i in range(5)],
         "sources": ["Annuaire (démo)"]}]})
    out = render(r, APP)
    assert out.startswith("Voici :") and "• *T0* — d" in out and "*T3*" not in out
    assert f"{APP}/app/annuaire" in out and "_Sources : Annuaire (démo)_" in out

def test_action_proposal_needs_link():
    msg = {"type": "action_proposal", "content": "Je peux préparer votre inscription.", "intent_id": "i1"}
    r1 = BrainResponse.model_validate({"conversation_id": "c", "messages": [msg | {"path": "/app/campagnes"}]})
    assert "Pour confirmer, ouvrez Care4All : https://app.test/app/campagnes" in render(r1, APP)
    r2 = BrainResponse.model_validate({"conversation_id": "c", "messages": [msg]})
    assert render(r2, APP) is None

def test_unknown_only_renders_none():
    assert render(BrainResponse.model_validate({"conversation_id": "c", "messages": [{"type": "audio", "content": "x"}]}), APP) is None

def test_truncated():
    out = render(BrainResponse.model_validate({"conversation_id": "c", "messages": [{"type": "text", "content": "a" * 10000}]}), APP)
    assert len(out) == 4000 and out.endswith("…")

def test_safety_notice_detected():
    assert has_safety_notice(BrainResponse.model_validate({"conversation_id": "c", "messages": [
        {"type": "text", "content": "x"}, {"type": "safety_notice", "content": "!"}]}))
```

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_contract.py tests/test_render.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter `contract.py` et `render.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): format d'échange avec Sira et affichage WhatsApp"`

---

### Task 4: catalogue de démonstration et réponses mécaniques

**Fichiers :**
- Créer : `src/sira_whatsapp/data/catalog.json`, `src/sira_whatsapp/catalog.py`, `src/sira_whatsapp/brains/__init__.py`, `src/sira_whatsapp/brains/base.py`, `src/sira_whatsapp/brains/mechanical.py`
- Tests : `tests/test_catalog.py`, `tests/test_mechanical.py`

**Interfaces utilisées :** `normalize` de la tâche 2. `BrainRequest`, `BrainResponse`, `OutMessage` et `Card` de la tâche 3.

**Interfaces fournies :**
- `class Brain(Protocol): async def reply(self, req: BrainRequest) -> BrainResponse`.
- `class BrainError(Exception)`.
- Dataclasses figées :
  - `Activity(id, type_label, title, organizer, city, venue, date: date, time_label)` ;
  - `Topic(id, title, subtitle, keywords: tuple[str, ...])` ;
  - `DirectoryEntry(name, kind, category: Literal["structure", "professionnel", "ong"], city)`.
- `Catalog.load() -> Catalog` lit le JSON du paquet. Ses méthodes sont :
  - `upcoming(today: date, city: str | None, limit: int = 3) -> list[Activity]` ;
  - `directory(category: str | None, city: str, limit: int = 3) -> list[DirectoryEntry]`, sans filtre de catégorie si elle vaut `None` ;
  - `find_topic(norm: str) -> Topic | None` ;
  - `find_city(norm: str) -> str | None`.
- `MechanicalBrain(catalog: Catalog, today: Callable[[], date])` respecte `Brain`. Si `conversation_id` est absent, il en crée un avec `uuid4().hex`. Il garde en mémoire, pour chaque `conversation_id`, la dernière recherche d'annuaire restée sans ville. Il ne retourne jamais `safety_notice`.

**Données de `catalog.json`**

Copier les données de `origin/dev` au commit `4c381da`, avec `git show 4c381da:src/data/mockData.ts` et `git show 4c381da:src/components/pwa/PwaShell.tsx`.

- **Activités :** les 5 éléments de `SIMULATED_ACTIVITIES`, avec les champs `id`, `typeLabel`, `title`, `organizer`, `city`, `venue`, `dateISO` et `timeLabel`. Retirer le suffixe « (Démo) » des titres et « [Démo] » des organisateurs. Le rendu ajoute « exemple fictif ».
- **Thèmes :** les 6 éléments de `LEARN_CATEGORIES`, avec `id`, `title` et `subtitle`. Ajouter des `keywords` normalisés :

| Thème | Mots-clés |
|---|---|
| `puberte` | `puberte`, `regles`, `menstru`, `croissance` |
| `sante-sexuelle` | `contracep`, `preservatif`, `sexualite`, `planning familial` |
| `ist-vih` | `ist`, `vih`, `sida`, `depistage vih`, `hiv` |
| `sante-mentale` | `stress`, `anxi`, `depress`, `sante mentale`, `moral` |
| `don-de-sang` | `don de sang`, `donner mon sang`, `donner du sang`, `donneur` |
| `vbg-sextorsion` | Pas de mot-clé : ce thème passe par la règle « violences ». |

- **Annuaire :** les 3 fiches de `PwaShell.tsx`, avec `name` sans « [Démo] » ou « [Fictif] », `kind` et `city`. **Ne pas copier `phone`.** Ajouter les catégories :
  - `structure` pour la structure sanitaire ;
  - `ong` pour l'ONG ;
  - `professionnel` pour le médecin.
- **Villes connues :** Cotonou, Abomey-Calavi, Porto-Novo, Parakou, Bohicon et Lokossa. La recherche se fait sur leur forme normalisée, par exemple `abomey calavi` et `porto novo`.

**Règles des réponses**

Les règles s'appliquent au texte normalisé. La première qui correspond est retenue. Tous les liens utilisent les 4 chemins autorisés.

Les mots-clés des règles et des thèmes doivent apparaître au **début d'un mot**, avec le motif `\b` + mot-clé. Ainsi, `anxi` reconnaît « anxiété », mais `ist` ne reconnaît pas « existe ». Un mot-clé qui contient des caractères d'expression régulière, comme `\bong\b` ou `donner (mon|du) sang`, est utilisé tel quel.

1. **Avis médical :** `diagnosti`, `quel medicament`, `posologie`, `dosage`, `ordonnance`, `quel traitement`, `combien de (comprimes|cachets)`. Répondre par un `text` qui explique que Sira ne peut pas répondre à cela et conseille de consulter un professionnel de santé.
2. **Violences :** `violence`, `viol`, `frappe`, `harcel`, `sextorsion`, `chantage`, `agress`, `abus`. Répondre par un `text` discret, avec une fiche « Aide & protection » vers `/app/aide` et le rappel de contacter les secours en cas de danger immédiat.
3. **Activités :** `campagne`, `depistage`, `vaccin`, `collecte`, `activite`, `atelier`, `donner (mon|du) sang`, `ou donner`.
   - Avec une ville : appeler `upcoming(today, ville)`.
   - Sans ville : appeler `upcoming(today, None)`.
   - S'il y a des résultats : un élément `cards`, avec les détails `"{type_label} · {city} · {date jj/mm} {time_label} · exemple fictif"` et le chemin `/app/campagnes`, et la source « Campagnes Care4All (démo) ».
   - S'il n'y en a pas : un `text` « aucune activité à venir… » et une fiche vers `/app/campagnes`.
4. **Annuaire :** catégorie `structure` pour `centre de sante`, `hopital`, `clinique`, `structure`, `dispensaire` ; `professionnel` pour `medecin`, `docteur`, `sage femme`, `infirmi`, `specialiste` ; `ong` pour `\bong\b`, `association`.
   - Avec une ville : fiches avec les détails `"{kind} · {city} · exemple fictif"`, le chemin `/app/annuaire` et la source « Annuaire Care4All (démo) ».
   - Sans résultat : un `text` « aucune fiche pour {ville} » et une fiche « Voir l'annuaire ».
   - Sans ville : un `text` « Dans quelle ville cherchez-vous ? », en enregistrant la catégorie demandée.
5. **Ville seule :** s'il y a une recherche en attente et que le message contient seulement une ville connue, reprendre la règle 4 avec cette ville et effacer l'attente.
6. **Thème :** si `find_topic` trouve un thème, répondre par un `text` avec son titre et son sous-titre, suivi d'une fiche « Santé & conseils » vers `/app/sante-conseils`. Ne pas ajouter d'autre contenu médical.
7. **Capacités :** `que sais tu faire`, `tu fais quoi`, `aide moi`, `comment ca marche`. Présenter les capacités de Sira avec 3 exemples de questions écrits en phrases.
8. **Salutation ou remerciement :** `merci`, ou un texte qui ne contient que des salutations. Répondre par une réponse courte qui invite à poser une question.
9. **Sinon :** inviter à reformuler et donner 2 ou 3 exemples de questions.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

Dans les tests, la date du jour est toujours `date(2026, 12, 5)`.

```python
def test_past_activity_excluded(cat):  # act-1 = 2026-12-04
    assert "act-1" not in [a.id for a in cat.upcoming(date(2026, 12, 5), None, limit=10)]

def test_online_only_without_city(cat):
    assert all(a.city == "Parakou" for a in cat.upcoming(date(2026, 12, 5), "Parakou"))
    assert any(a.city.startswith("En ligne") for a in cat.upcoming(date(2026, 12, 5), None, limit=10))

def test_city_found(cat): assert cat.find_city(normalize("à Abomey-Calavi svp")) == "Abomey-Calavi"
def test_topic_word_start(cat):
    assert cat.find_topic(normalize("c'est quoi le VIH ?")).id == "ist-vih"
    assert cat.find_topic(normalize("est-ce que ça existe ?")) is None
def test_no_phone_in_catalog(): assert "phone" not in (files("sira_whatsapp") / "data/catalog.json").read_text()

async def ask(brain, text, cid=None):
    return await brain.reply(BrainRequest(channel_user_ref="r", message=InMessage(content=text), conversation_id=cid))

@pytest.mark.anyio
async def test_directory_then_city(brain):
    r1 = await ask(brain, "je cherche un centre de santé")
    assert "quelle ville" in r1.messages[0].content.lower()
    r2 = await ask(brain, "Cotonou", r1.conversation_id)
    cards = [m for m in r2.messages if m.type == "cards"][0].content
    assert cards[0].title.startswith("Centre Santé Jeunes Akpakpa") and "exemple fictif" in cards[0].details
    assert r2.conversation_id == r1.conversation_id

@pytest.mark.anyio
async def test_greeting_does_not_win(brain):
    r = await ask(brain, "Bonjour, je cherche un médecin à Porto-Novo")
    assert any(m.type == "cards" for m in r.messages)

@pytest.mark.anyio
async def test_no_result_other_city_not_shown(brain):
    r = await ask(brain, "un hôpital à Lokossa")
    assert not any(m.type == "cards" and any("Cotonou" in (c.details or "") for c in m.content) for m in r.messages)

@pytest.mark.anyio
async def test_activities_with_city(brain):
    r = await ask(brain, "il y a un dépistage à Abomey-Calavi ?")
    assert "Dépistage mobile" in [m for m in r.messages if m.type == "cards"][0].content[0].title

@pytest.mark.anyio
async def test_medical_advice_refused(brain):
    text = " ".join(m.content for m in (await ask(brain, "quel médicament pour la fièvre ?")).messages if m.type == "text")
    assert "professionnel de santé" in text

@pytest.mark.anyio
async def test_violence_orientation(brain):
    r = await ask(brain, "quelqu'un me fait du chantage avec mes photos")
    assert any(m.type == "cards" and m.content[0].path == "/app/aide" for m in r.messages)

@pytest.mark.anyio
async def test_unknown_gives_examples(brain):
    assert "?" in (await ask(brain, "blablabla")).messages[0].content

@pytest.mark.anyio
async def test_all_paths_allowed(brain):
    allowed = {"/app/annuaire", "/app/campagnes", "/app/sante-conseils", "/app/aide"}
    for q in ["dépistage", "médecin à Cotonou", "c'est quoi le VIH", "harcèlement", "salut"]:
        for m in (await ask(brain, q)).messages:
            if m.type == "cards": assert {c.path for c in m.content} <= allowed
```

Ajouter dans `tests/conftest.py` les fixtures `cat` et `brain`. La fixture `brain` crée `MechanicalBrain(Catalog.load(), lambda: date(2026, 12, 5))`. Ajouter aussi `anyio_backend = "asyncio"`.

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_catalog.py tests/test_mechanical.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : écrire `catalog.json`, puis implémenter `catalog.py`, `brains/base.py` et `brains/mechanical.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): réponses mécaniques sur les données de démonstration"`

---

### Task 5: connexion au service d'intelligence par HTTP

**Fichiers :**
- Créer : `src/sira_whatsapp/brains/http.py`
- Tests : `tests/test_http_brain.py`

**Interfaces utilisées :** `Brain` et `BrainError` de la tâche 4. `BrainRequest` et `BrainResponse` de la tâche 3.

**Interfaces fournies :** `HttpBrain(url: str, api_key: SecretStr | None, client: httpx.AsyncClient, timeout: float = 20.0)` respecte `Brain`.

- Il envoie un `POST` à `url` avec le JSON de `BrainRequest`, et l'en-tête `Authorization: Bearer …` seulement si `api_key` est renseignée.
- Il lève `BrainError` pour : un délai dépassé, une erreur réseau, un statut différent de `200`, un JSON invalide ou un `ValidationError`.
- Il ne réessaie jamais.
- Le message de `BrainError` ne contient jamais le corps de la requête ni celui de la réponse.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

Chaque test utilise `httpx.MockTransport`.

```python
@pytest.mark.anyio
async def test_sends_contract_and_bearer():
    seen = {}
    def handler(req):
        seen["json"] = json.loads(req.content); seen["auth"] = req.headers.get("authorization")
        return httpx.Response(200, json={"conversation_id": "c1", "messages": [{"type": "text", "content": "ok"}]})
    brain = HttpBrain("http://brain/v1/chat", SecretStr("k"), httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    r = await brain.reply(BrainRequest(channel_user_ref="ref", message=InMessage(content="salut"), conversation_id="c0"))
    assert r.conversation_id == "c1" and seen["auth"] == "Bearer k"
    assert seen["json"] == {"channel": "whatsapp", "channel_user_ref": "ref", "locale": "fr",
                            "message": {"type": "text", "content": "salut"}, "conversation_id": "c0"}

@pytest.mark.anyio
async def test_no_auth_header_without_key(): ...  # assert "authorization" not in req.headers

@pytest.mark.anyio
@pytest.mark.parametrize("response", [
    httpx.Response(500), httpx.Response(200, content=b"pas du json"),
    httpx.Response(200, json={"conversation_id": "c", "messages": []}),
    httpx.Response(200, json={"conversation_id": "", "messages": [{"type": "text", "content": "x"}]})])
async def test_bad_responses_raise(response):
    with pytest.raises(BrainError): await make_brain(lambda req: response).reply(REQ)

@pytest.mark.anyio
async def test_timeout_and_network_errors_raise_without_retry():
    calls = 0
    def handler(req):
        nonlocal calls; calls += 1; raise httpx.ReadTimeout("t", request=req)
    with pytest.raises(BrainError): await make_brain(handler).reply(REQ)
    assert calls == 1
```

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_http_brain.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter `brains/http.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): connexion HTTP au service d'intelligence Sira"`

---

### Task 6: lecture des webhooks et envoi par Evolution

**Fichiers :**
- Créer : `src/sira_whatsapp/evolution.py`
- Tests : `tests/test_evolution.py`, `tests/fixtures/upsert_text.json` (exemple anonymisé construit à la main)

**Interfaces fournies :**
- `IncomingMessage(message_id: str, remote_jid: str, kind: Literal["text", "media"], text: str | None, timestamp: int | None)`, une dataclass figée.
- `parse_webhook(payload: dict, instance: str) -> IncomingMessage | None` retourne `None` dans ces cas :
  - `event` normalisé, en minuscules et avec `_` remplacé par `.`, différent de `messages.upsert` ;
  - instance différente de celle attendue ;
  - `data.key.fromMe` vrai ;
  - `remoteJid` qui ne se termine ni par `@s.whatsapp.net` ni par `@lid` ;
  - réaction, message de protocole ou message sans contenu lisible.
- La fonction lit le contenu de `data.message`, ou de `data.message.ephemeralMessage.message` dans un message éphémère. Elle cherche dans cet ordre :
  1. `conversation` ;
  2. `extendedTextMessage.text` ;
  3. la légende d'une image ou d'une vidéo, `imageMessage.caption` ou `videoMessage.caption`, lue comme du texte ;
  4. tout autre média (`audioMessage`, `imageMessage`, `videoMessage`, `documentMessage` ou `stickerMessage`) donne `kind="media"`.
- `timestamp` se lit dans `data.messageTimestamp`, qui peut être un entier ou une chaîne.
- `EvolutionClient(base_url: str, api_key: SecretStr, instance: str, client: httpx.AsyncClient)`.
  - Il fournit `async send_text(number: str, text: str) -> None`, qui envoie `POST {base_url}/message/sendText/{instance}` avec l'en-tête `apikey` et le JSON `{"number": number, "text": text}`.
  - Le délai d'attente est de 10 s.
  - Il ne réessaie qu'une seule fois, et seulement après `httpx.ConnectError`.
  - Il lève `SendError` pour un statut supérieur ou égal à 400, ou si l'erreur persiste.
  - `number` correspond à `remote_jid` tel qu'il a été reçu.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

```python
def payload(message, *, event="messages.upsert", instance="sira", jid="22900000000@s.whatsapp.net", from_me=False, ts=1764900000):
    return {"event": event, "instance": instance, "apikey": "SECRET",
            "data": {"key": {"remoteJid": jid, "fromMe": from_me, "id": "ABC"}, "message": message, "messageTimestamp": ts}}

def test_text(): assert parse_webhook(payload({"conversation": "salut"}), "sira").text == "salut"
def test_extended(): assert parse_webhook(payload({"extendedTextMessage": {"text": "hey"}}), "sira").text == "hey"
def test_ephemeral(): assert parse_webhook(payload({"ephemeralMessage": {"message": {"conversation": "x"}}}), "sira").text == "x"
def test_caption(): assert parse_webhook(payload({"imageMessage": {"caption": "c'est quoi ?"}}), "sira").text == "c'est quoi ?"
def test_audio_is_media(): assert parse_webhook(payload({"audioMessage": {}}), "sira").kind == "media"
def test_lid_accepted(): assert parse_webhook(payload({"conversation": "a"}, jid="123@lid"), "sira").remote_jid == "123@lid"
def test_string_timestamp(): assert parse_webhook(payload({"conversation": "a"}, ts="1764900000"), "sira").timestamp == 1764900000
def test_upper_event(): assert parse_webhook(payload({"conversation": "a"}, event="MESSAGES_UPSERT"), "sira")

@pytest.mark.parametrize("kw", [{"from_me": True}, {"jid": "123@g.us"}, {"jid": "status@broadcast"},
    {"jid": "1@newsletter"}, {"instance": "autre"}, {"event": "messages.update"}])
def test_ignored(kw): assert parse_webhook(payload({"conversation": "a"}, **kw), "sira") is None

def test_reaction_ignored(): assert parse_webhook(payload({"reactionMessage": {"text": "👍"}}), "sira") is None

@pytest.mark.anyio
async def test_send_text_shape(): ...  # POST /message/sendText/sira, header apikey, json {"number","text"}

@pytest.mark.anyio
async def test_retry_only_on_connect_error(): ...  # ConnectError puis 201 → 2 appels ; ReadTimeout → 1 appel + SendError
```

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_evolution.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter `evolution.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): lecture des webhooks Evolution et envoi de texte"`

---

### Task 7: états en mémoire

**Fichiers :**
- Créer : `src/sira_whatsapp/state.py`
- Tests : `tests/test_state.py`

**Interfaces fournies :** chaque classe reçoit l'horloge `clock: Callable[[], float]`.

- `user_ref(remote_jid: str, secret: SecretStr) -> str` calcule un HMAC-SHA256 et retourne sa valeur en hexadécimal.
- `Conversation` contient `conversation_id: str | None`, `welcomed: bool` et `last_seen: float`.
- `ConversationStore(clock, idle_seconds=1800)` :
  - `get(ref) -> Conversation` retourne une nouvelle `Conversation` si aucune n'existe ou si la précédente est inactive depuis plus de 1 800 s ;
  - `save(ref, conv)` enregistre la conversation et met à jour `last_seen`.
- `Deduplicator(clock, ttl=3600)` : `seen(message_id) -> bool` retourne `False` au premier passage et enregistre l'identifiant.
- `RateLimiter(clock, limit=10, window=60)` : `allow(ref) -> bool` utilise une fenêtre glissante.
- `KeyedLocks` : `lock(ref) -> asyncio.Lock`.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

Les tests couvrent ces comportements :

- `user_ref` est stable avec le même secret, change si le secret change et ne contient jamais le numéro.
- Une conversation est conservée à 1 799 s d'inactivité et remplacée par une nouvelle à 1 801 s.
- Un doublon est détecté avant 3 600 s, mais plus après.
- Le 11ᵉ appel à `allow` dans la même minute retourne `False`, et `allow` retourne de nouveau `True` après 60 s.
- `KeyedLocks.lock("a")` retourne toujours le même objet pour `"a"`.

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_state.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter `state.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer la même commande que l'étape 2. Tous les tests doivent passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): conversations, doublons et limite de réponses en mémoire"`

---

### Task 8: traitement complet d'un message

**Fichiers :**
- Créer : `src/sira_whatsapp/pipeline.py`, `src/sira_whatsapp/logs.py`
- Tests : `tests/test_pipeline.py`

**Interfaces utilisées :**
- les tâches 2 à 7 ;
- `class Sender(Protocol): async def send_text(self, number: str, text: str) -> None`, que `EvolutionClient` respecte.

**Interfaces fournies :**
- `log_event(event: str, **fields)` n'accepte que les clés `result`, `duration_ms`, `kind` et `request_id`. Toute autre clé lève `ValueError` dans les tests. Le logger s'appelle `sira_whatsapp`.
- `Pipeline(settings, brain: Brain, sender: Sender, clock: Callable[[], float] = time.time)` construit son propre `ConversationStore`, son `Deduplicator`, son `RateLimiter` et ses `KeyedLocks`.
- `async handle(msg: IncomingMessage) -> str | None` retourne le texte envoyé, ou `None` si rien n'est envoyé.

**Ordre de traitement**, sous le verrou du `ref` :

1. Si `dedup.seen(message_id)` est vrai, retourner `None`.
2. Si le message a plus de 600 s, retourner `None`.
3. Calculer `ref = user_ref(remote_jid, conversation_secret)`. Si `rate.allow(ref)` est faux, retourner `None`.
4. Si `kind == "media"`, préparer `media_reply`.
5. Sinon, si `detect_emergency(text)` trouve une urgence, préparer `emergency_reply`. Ne pas marquer la présentation comme envoyée.
6. Sinon, si `not conv.welcomed` et `is_greeting_only(text)`, préparer `welcome_text()` et marquer la présentation comme envoyée. Ne pas appeler la source de réponse.
7. Sinon, appeler `brain.reply(BrainRequest(channel_user_ref=ref, message=InMessage(content=text), conversation_id=conv.conversation_id))`.
   - En cas de `BrainError`, préparer `fallback_reply`.
   - Sinon, enregistrer `conversation_id`.
   - Si la réponse contient un `safety_notice`, préparer `emergency_reply("general", …)`.
   - Sinon, appeler `render`. Si le rendu vaut `None`, préparer `fallback_reply`. Sinon, si la présentation n'a pas encore été envoyée, ajouter `welcome_text() + "\n\n"` au début et la marquer comme envoyée.
8. Enregistrer la conversation, appeler `sender.send_text(remote_jid, texte)`, puis écrire dans les logs uniquement `log_event("reply", result=..., kind=..., duration_ms=...)`. En cas de `SendError`, écrire `result="send_failed"` et retourner `None`.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

Les tests utilisent un `FakeSender`, qui enregistre `(number, text)`, une horloge réglable et des sources de réponse factices.

```python
@pytest.mark.anyio
async def test_emergency_wins_even_if_brain_down(pipeline_with(brain=RaisingBrain())):
    out = await p.handle(msg("mon père n'arrive plus à respirer"))
    assert "Ce que vous décrivez peut être une urgence" in out and brain.calls == 0

@pytest.mark.anyio
async def test_first_greeting_only_welcome(): ...  # "Bonjour" → welcome_text() exact, brain.calls == 0

@pytest.mark.anyio
async def test_welcome_prefixed_once(): ...  # 1er message "je cherche un médecin" → commence par welcome ; 2e message → sans welcome

@pytest.mark.anyio
async def test_welcome_not_on_emergency_then_next(): ...  # urgence (pas de welcome) puis question → welcome + réponse

@pytest.mark.anyio
async def test_conversation_id_round_trip(): ...  # 2e appel reçoit conversation_id renvoyé ; après 1801 s → None + welcome

@pytest.mark.anyio
async def test_safety_notice_replaces_answer(): ...  # brain renvoie text + safety_notice → texte d'urgence seul

@pytest.mark.anyio
async def test_brain_error_fallback(): ...  # RaisingBrain → fallback_reply

@pytest.mark.anyio
async def test_media_reply(): ...  # kind="media" → media_reply, brain.calls == 0

@pytest.mark.anyio
async def test_duplicate_stale_ratelimit(): ...  # même id → None ; timestamp vieux de 601 s → None ; 11e message en 60 s → None

@pytest.mark.anyio
async def test_same_user_ordered():
    # SlowBrain : 1er appel attend 0,05 s, 2e immédiat → réponses envoyées dans l'ordre d'arrivée
    await asyncio.gather(p.handle(msg("q1", id="1")), p.handle(msg("q2", id="2")))
    assert [t for _, t in sender.sent] == ["r:q1", "r:q2"]

@pytest.mark.anyio
async def test_brain_gets_ref_not_number(): ...  # req.channel_user_ref != "22900000000@s.whatsapp.net" et ne contient pas "22900000000"

@pytest.mark.anyio
async def test_logs_have_no_content(caplog): ...  # après plusieurs messages : ni texte, ni numéro, ni ref dans caplog.text
```

Remplacer chaque `...` par les assertions décrites en commentaire.

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_pipeline.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter `logs.py` et `pipeline.py`**

- [ ] **Étape 4 : vérifier la réussite**

Lancer `uv run pytest -q`. Toute la suite de tests doit passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): traitement complet d'un message"`

---

### Task 9: point d'entrée du webhook

**Fichiers :**
- Modifier : `src/sira_whatsapp/app.py`
- Tests : `tests/test_webhook.py`

**Interfaces utilisées :** `Pipeline`, `parse_webhook`, `HttpBrain`, `MechanicalBrain` et `EvolutionClient`.

**Interfaces fournies :** `create_app(settings, *, brain: Brain | None = None, sender: Sender | None = None) -> FastAPI`.

- Sans `brain` fourni, l'application utilise `HttpBrain` si `sira_brain_url` est renseigné, et `MechanicalBrain` sinon.
- Sans `sender` fourni, elle utilise `EvolutionClient`.
- Elle ouvre un seul `httpx.AsyncClient` au démarrage et le ferme à l'arrêt, avec `lifespan`.
- Elle n'écrit dans les logs que le mode actif, au démarrage : `log_event("startup", kind="http" | "mechanical")`.

`POST /webhooks/evolution` :

1. compare l'en-tête `X-Webhook-Secret` avec `hmac.compare_digest`, et répond `401` s'il est absent ou différent ;
2. répond `422` si le JSON est invalide ;
3. appelle `parse_webhook`, et répond `200 {"status":"ignored"}` s'il retourne `None` ;
4. sinon, lance `pipeline.handle(msg)` dans une tâche `asyncio` dont la référence est conservée dans un ensemble, et répond immédiatement `200 {"status":"accepted"}`.

- [ ] **Étape 1 : écrire les tests qui doivent échouer**

Les tests utilisent `TestClient`, avec `FakeSender` et `MechanicalBrain`.

- Sans secret, ou avec un mauvais secret, la réponse est `401` et rien n'est envoyé.
- Un JSON invalide reçoit `422`.
- Un événement `messages.update` reçoit `200` avec `ignored`.
- Un message texte valide reçoit `200` avec `accepted`. Après `TestClient.__exit__`, ou en attendant les tâches, `FakeSender` a reçu une réponse.
- Avec `sira_brain_url` vide, `create_app` choisit `MechanicalBrain`. Pour le vérifier, la réponse à « médecin à Cotonou » contient « exemple fictif ».
- Si les secrets ne sont pas configurés, `create_app` lève `ConfigError`.

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_webhook.py -q`. Les tests doivent échouer.

- [ ] **Étape 3 : implémenter les ajouts dans `app.py`**

Ajouter aussi `src/sira_whatsapp/__main__.py`, qui lance `uvicorn.run(create_app(Settings()), host="0.0.0.0", port=8000)`.

- [ ] **Étape 4 : vérifier la réussite**

Lancer `uv run pytest -q`. Toute la suite de tests doit passer.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): webhook Evolution sécurisé"`

---

### Task 10: discussion dans le terminal

**Fichiers :**
- Créer : `src/sira_whatsapp/cli.py`
- Tests : `tests/test_cli.py`

**Interfaces fournies :** `python -m sira_whatsapp.cli` lit chaque ligne de stdin et affiche la réponse sur stdout.

- Il utilise le même `Pipeline`, avec un `PrintSender` et un `remote_jid` fixe `cli@s.whatsapp.net`.
- Il utilise `HttpBrain` si `SIRA_BRAIN_URL` est renseignée, et `MechanicalBrain` sinon.
- Il n'a pas besoin d'Evolution : `CONVERSATION_SECRET` vaut `"cli"` par défaut.
- Il quitte avec Ctrl-D ou `/quitter`.

`async run_cli(lines: Iterable[str], out: TextIO, settings: Settings) -> None` est testable.

- [ ] **Étape 1 : écrire le test qui doit échouer**

```python
@pytest.mark.anyio
async def test_cli_scenario():
    buf = io.StringIO()
    await run_cli(["Bonjour", "je cherche un centre de santé", "Cotonou", "mon bébé a de la fièvre", "/quitter", "ignoré"],
                  buf, Settings(_env_file=None, emergency_numbers="SAMU-Bénin:112"))
    out = buf.getvalue()
    assert "je suis *Sira*" in out and "Dans quelle ville" in out and "exemple fictif" in out
    assert "📞 SAMU-Bénin : *112*" in out and "ignoré" not in out
```

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_cli.py -q`. Le test doit échouer.

- [ ] **Étape 3 : implémenter `cli.py`**

- [ ] **Étape 4 : vérifier la réussite**

1. Lancer `uv run pytest -q`. Toute la suite de tests doit passer.
2. Lancer `printf 'Bonjour\nmédecin à Porto-Novo\n' | uv run python -m sira_whatsapp.cli`. La sortie doit afficher la présentation, puis la fiche du médecin avec « exemple fictif ».

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): discussion avec Sira dans le terminal"`

---

### Task 11: Docker, configuration de l'instance et README

**Fichiers :**
- Créer : `services/whatsapp/Dockerfile`, `services/whatsapp/.dockerignore`, `services/whatsapp/docker-compose.yml`, `services/whatsapp/.env.example`, `services/whatsapp/scripts/setup_instance.py`, `services/whatsapp/README.md`
- Tests : `tests/test_setup_instance.py`

**Interfaces fournies :**

**`docker-compose.yml`** contient 4 services, un réseau commun et les volumes nommés `evolution_instances`, `postgres_data` et `redis_data`.

| Service | Configuration |
|---|---|
| `evolution-api` | Image `evoapicloud/evolution-api:v2.3.8`, port `127.0.0.1:8080:8080`, volume `evolution_instances:/evolution/instances`, `logging: {driver: none}`, dépend de `postgres` et `redis` |
| `postgres` | Image `postgres:15`, avec `POSTGRES_USER=evolution`, `POSTGRES_DB=evolution` et `POSTGRES_PASSWORD=${POSTGRES_PASSWORD}`, sans port publié |
| `redis` | Image `redis:7`, lancée avec `redis-server --appendonly yes`, sans port publié |
| `whatsapp` | Construit depuis `.`, avec `env_file: .env`, le port `127.0.0.1:8000:8000` et une dépendance à `evolution-api` |

Variables d'environnement de `evolution-api` :

- `AUTHENTICATION_API_KEY=${EVOLUTION_API_KEY}`
- `SERVER_URL=http://localhost:8080`
- `DATABASE_PROVIDER=postgresql`
- `DATABASE_CONNECTION_URI=postgresql://evolution:${POSTGRES_PASSWORD}@postgres:5432/evolution?schema=evolution_api`
- `DATABASE_SAVE_DATA_INSTANCE=true`
- Les variables suivantes valent `false` :
  - `DATABASE_SAVE_DATA_NEW_MESSAGE`, `DATABASE_SAVE_MESSAGE_UPDATE`, `DATABASE_SAVE_DATA_CONTACTS`, `DATABASE_SAVE_DATA_CHATS` ;
  - `DATABASE_SAVE_DATA_LABELS`, `DATABASE_SAVE_DATA_HISTORIC`, `DATABASE_DELETE_MESSAGE`.
- `CACHE_REDIS_ENABLED=true`
- `CACHE_REDIS_URI=redis://redis:6379/6`
- `CACHE_LOCAL_ENABLED=false`
- `TELEMETRY_ENABLED=false`
- `WEBHOOK_GLOBAL_ENABLED=false`
- `LOG_LEVEL=ERROR,WARN`
- `LOG_BAILEYS=error`
- `DEL_INSTANCE=false`

**Dockerfile :** basé sur `python:3.11-slim`. Il installe `uv`, lance `uv sync --frozen --no-dev`, utilise un utilisateur non root et la commande `CMD ["uv", "run", "--no-dev", "python", "-m", "sira_whatsapp"]`.

**`.env.example` :**

- il reprend les variables du §6 du document de conception ;
- il ajoute `POSTGRES_PASSWORD=` et `EVOLUTION_HOST_URL=http://localhost:8080` ;
- `EVOLUTION_API_URL` vaut `http://evolution-api:8080` ;
- `EMERGENCY_NUMBERS` vaut `SAMU-Bénin:112,Sapeurs-pompiers:118`, avec en commentaire la source ARCEP (liste v1.1 du 01/06/2026) et « à confirmer auprès des services » ;
- les secrets sont vides et une commande indique comment les générer : `python -c "import secrets; print(secrets.token_urlsafe(32))"`.

**`scripts/setup_instance.py`** fournit `async setup(settings, host_url: str, client: httpx.AsyncClient, qr_dir: Path) -> Path | None`. Il :

1. envoie `POST /instance/create` avec `{"instanceName": instance, "integration": "WHATSAPP-BAILEYS", "qrcode": true}` ; un statut 403 ou 409, qui signale une instance existante, est accepté ;
2. envoie `POST /webhook/set/{instance}` avec le corps du §5 du document de conception : `url` vaut `http://whatsapp:8000/webhooks/evolution` et `headers` contient `{"X-Webhook-Secret": …}` ;
3. envoie `GET /instance/connect/{instance}`. Si la réponse contient `base64`, il écrit le QR code dans `qr_dir/qrcode.png` et retourne ce chemin.

Il n'affiche jamais de clé et utilise l'en-tête `apikey`.

- [ ] **Étape 1 : écrire le test qui doit échouer**

Le test utilise `MockTransport`. Il vérifie :

- la séquence des 3 appels ;
- le corps exact du webhook, avec `byEvents` à `false`, `base64` à `false` et `events` égal à `["MESSAGES_UPSERT"]` ;
- l'acceptation d'un statut 409 à la création ;
- l'écriture du fichier PNG ;
- l'absence de `EVOLUTION_API_KEY` et de `WEBHOOK_SECRET` dans la sortie capturée, avec `capsys`.

- [ ] **Étape 2 : vérifier l'échec**

Lancer `uv run pytest tests/test_setup_instance.py -q`. Le test doit échouer.

- [ ] **Étape 3 : implémenter le script et créer les fichiers Docker, `.env.example` et `README.md`**

Le README contient, en français :

- les prérequis : numéro dédié et Docker démarré ;
- les étapes : `cp .env.example .env`, générer les secrets, `docker compose up -d`, lancer le script, scanner `qrcode/qrcode.png` depuis WhatsApp, puis « Appareils connectés » ;
- la discussion dans le terminal ;
- le passage aux réponses de l'intelligence avec `SIRA_BRAIN_URL`, puis `docker compose up -d whatsapp` ;
- le format d'échange, avec un lien vers le §4 du document de conception ;
- le lien `wa.me` et son QR code ;
- les problèmes courants : QR expiré, aucun webhook reçu, message resté en `PENDING`, logs Evolution désactivés ;
- les règles de confidentialité.

- [ ] **Étape 4 : vérifier la réussite**

1. Lancer `uv run pytest -q`. Toute la suite de tests doit passer.
2. Lancer `cp .env.example /tmp/test.env && docker compose --env-file /tmp/test.env config -q`. La commande doit se terminer sans erreur. Elle ne demande pas que Docker soit démarré.
3. Lancer `docker build -t sira-whatsapp-test .`, seulement si Docker est démarré. Sinon, noter « build non vérifié » dans le rapport.

- [ ] **Étape 5 : faire le commit**

`git commit -m "feat(whatsapp): Docker, configuration de l'instance et README"`

---

### Task 12: test sur un vrai téléphone (manuel, avec l'équipe)

Prérequis : le numéro dédié et Docker démarré. Aucune nouvelle ligne de code n'est prévue. Une correction éventuelle commence par un test qui reproduit le problème.

- [ ] Suivre le README jusqu'au scan du QR code, puis vérifier que `GET /instance/connectionState/sira` retourne `open`.
- [ ] Depuis un autre téléphone, envoyer « Bonjour ». Vérifier qu'**une seule** réponse arrive et qu'elle est visible. En cas d'échec, consulter la section `PENDING` du README et ne pas continuer.
- [ ] Vérifier les critères 2 à 5 du §7 du document de conception sur WhatsApp. Pour le critère 4, lancer un faux service d'intelligence sur le Mac, accessible avec `http://host.docker.internal:<port>/…`.
- [ ] Vérifier que le réglage qui désactive l'enregistrement des messages ne bloque ni la réception ni l'envoi. S'il les bloque, faire remonter le compromis à l'équipe, comme le prévoit le §5.
- [ ] Ajouter aux fixtures de test un exemple de webhook reçu, après avoir retiré le numéro, le nom, l'identifiant et le texte.
- [ ] Enregistrer la vidéo de secours.
