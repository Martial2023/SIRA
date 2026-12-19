"""Connexion à l'API Sira de l'équipe IA, en mode asynchrone (en-tête `X-API-Key`).

`POST /v1/chat/async` donne un `job_id`, puis `GET /v1/chat/jobs/{job_id}` est interrogé jusqu'à la réponse :
les modèles se mettent en veille et leur réveil peut dépasser la durée d'une requête HTTP.

Le format de Sira (`reply`, `emergency`, `referrals`, `sources`) est traduit vers notre format interne
(BrainResponse), pour que le filtre d'urgence, l'affichage et le message de secours restent les mêmes.
"""

import asyncio
import re
import time
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, Field, SecretStr, ValidationError

from sira_whatsapp.brains.base import BrainError, BrainNoSpeech, BrainSafetyNotice, VoiceReply, VoiceRequest
from sira_whatsapp.contract import BrainRequest, BrainResponse, Card, OutMessage
from sira_whatsapp.render import MAX_CARDS

COUNTRY = "BJ"
REQUEST_TIMEOUT = 30.0  # une seule requête HTTP ; l'attente totale est réglée par SIRA_BRAIN_TIMEOUT
UPLOAD_TIMEOUT = 60.0  # envoi d'une note vocale
MAX_RETRY_AFTER = 30.0
_JOB_ID = re.compile(r"[A-Za-z0-9_-]{1,100}")


class _Result(BaseModel):
    model_config = ConfigDict(extra="ignore")

    session_id: str = Field(min_length=1)
    reply: str
    intent: str | None = None
    emergency: bool = False
    referrals: list[Any] = Field(default_factory=list)
    sources: list[Any] = Field(default_factory=list)
    reply_pivot: str | None = None  # réponse en français quand `reply` est en fon ou en éwé
    transcript: str | None = None
    transcript_translation: str | None = None
    audio: dict | None = None


class _Referral(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    name: str = Field(min_length=1)
    specialty: str | None = None
    facility_type: str | None = None
    district: str | None = None
    city: str | None = None
    where: str | None = None
    hours: str | None = None
    starts_at: str | None = None
    teleconsultation: bool | None = None
    url: str | None = None
    demo: bool | None = None


class _Source(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = Field(min_length=1)
    references: list[str] = Field(default_factory=list)


def _day(value: str | None) -> str | None:
    try:
        return date.fromisoformat((value or "")[:10]).strftime("%d/%m/%Y")
    except ValueError:
        return None


def _card(raw: Any) -> Card | None:
    try:
        ref = _Referral.model_validate(raw)
    except ValidationError:
        return None  # une fiche mal formée ne doit pas faire perdre la réponse
    details = [
        ref.specialty or ref.facility_type,
        ref.where,
        ", ".join(p for p in (ref.district, ref.city) if p),
        _day(ref.starts_at),
        ref.hours,
        "téléconsultation possible" if ref.teleconsultation else None,
        # Sans indication contraire, une fiche venue de Sira est considérée comme fictive.
        None if ref.demo is False else "exemple fictif",
    ]
    # Seuls les chemins internes (« /app/... ») deviennent des liens ; render() les vérifie encore.
    path = ref.url if ref.url and ref.url.startswith("/") else None
    return Card(title=ref.name, details=" · ".join(d for d in details if d) or None, path=path)


def _source_labels(raw: list[Any]) -> list[str]:
    """« Paludisme (OMS) » : une fiche citée une seule fois, avec les organismes d'origine."""
    labels = []
    for item in raw:
        try:
            source = _Source.model_validate(item)
        except ValidationError:
            continue
        origins = list(dict.fromkeys(r.split(" – ")[0].strip() for r in source.references if r.strip()))
        labels.append(source.title + (f" ({', '.join(origins)})" if origins else ""))
    return list(dict.fromkeys(labels))


def _to_response(raw: Any) -> BrainResponse:
    try:
        data = _Result.model_validate(raw)
    except ValidationError:
        if isinstance(raw, dict) and (raw.get("emergency") is True or raw.get("intent") == "emergency"):
            raise BrainSafetyNotice("API Sira : réponse invalide avec urgence") from None
        raise BrainError("API Sira : réponse invalide") from None
    if data.emergency or data.intent == "emergency":
        # Notre réponse d'urgence fixe remplacera ce contenu.
        return BrainResponse(conversation_id=data.session_id,
                             messages=[OutMessage(type="safety_notice", content="urgence signalée par Sira")])
    messages = []
    text = data.reply_pivot or data.reply
    if text.strip():
        messages.append(OutMessage(type="text", content=text, sources=_source_labels(data.sources)))
    cards = [c for c in map(_card, data.referrals) if c][:MAX_CARDS]
    if cards:
        messages.append(OutMessage(type="cards", content=[c.model_dump() for c in cards]))
    if not messages:
        raise BrainError("API Sira : réponse vide")
    return BrainResponse(conversation_id=data.session_id, messages=messages)


def _json_object(response: httpx.Response) -> dict:
    try:
        data = response.json()
    except ValueError:
        data = None
    if not isinstance(data, dict):
        raise BrainError("API Sira : réponse invalide")
    return data


def _retry_after(response: httpx.Response) -> float:
    try:
        return min(MAX_RETRY_AFTER, max(1.0, float(response.headers.get("retry-after", MAX_RETRY_AFTER))))
    except ValueError:
        return MAX_RETRY_AFTER


class SiraApiBrain:
    def __init__(self, url: str, api_key: SecretStr | None, client: httpx.AsyncClient, timeout: float = 180.0,
                 *, sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
                 clock: Callable[[], float] = time.monotonic):
        # L'adresse de l'API et l'ancienne adresse complète (…/v1/chat) sont toutes deux acceptées.
        self._base = re.sub(r"/v1/chat(/async)?$", "", url.rstrip("/"))
        self._headers = {"X-API-Key": api_key.get_secret_value()} if api_key else {}
        self._client = client
        self._timeout = timeout
        self._sleep = sleep
        self._clock = clock

    async def _request(self, method: str, path: str, **kwargs) -> httpx.Response:
        kwargs.setdefault("timeout", REQUEST_TIMEOUT)
        return await self._client.request(method, self._base + path, headers=self._headers, **kwargs)

    async def warmup(self) -> None:
        """Réveille les modèles à l'avance. Sans effet visible en cas d'échec."""
        try:
            await self._request("POST", "/v1/warmup")
        except httpx.HTTPError:
            pass

    async def _submit(self, path: str, **kwargs) -> httpx.Response:
        try:
            response = await self._request("POST", path, **kwargs)
            if response.status_code == 503:
                await self._sleep(_retry_after(response))
                response = await self._request("POST", path, **kwargs)
        except httpx.HTTPError as exc:
            raise BrainError(f"API Sira injoignable ({type(exc).__name__})") from None
        if response.status_code not in (200, 202):
            raise BrainError(f"API Sira : statut {response.status_code}")
        return response

    async def reply(self, req: BrainRequest) -> BrainResponse:
        return _to_response(await self._run("/v1/chat/async", json={
            "message": req.message.content,
            "session_id": req.conversation_id,
            "user_id": req.channel_user_ref,  # référence anonyme (HMAC), jamais le numéro
            "channel": "whatsapp",
            "country": COUNTRY,
            "response_mode": "text",
        }))

    async def reply_voice(self, req: VoiceRequest) -> VoiceReply:
        # En français et en anglais, la voix de Sira est masculine : seul le texte est demandé.
        mode = "both" if req.language in ("fon", "ewe") else "text"
        form = {"language": req.language, "user_id": req.channel_user_ref, "channel": "whatsapp", "country": COUNTRY,
                "response_mode": mode, "voice_language": req.language, "audio_format": "ogg"}
        if req.conversation_id:
            form["session_id"] = req.conversation_id
        result = await self._run("/v1/chat/voice/async", data=form, timeout=UPLOAD_TIMEOUT,
                                 files={"audio": ("note.ogg", req.audio, req.mime_type)})
        response = _to_response(result)
        data = _Result.model_validate(result)
        audio = (data.audio or {}).get("base64")
        return VoiceReply(response, (data.transcript_translation or data.transcript or "").strip() or None,
                          audio if isinstance(audio, str) and audio else None)

    async def _run(self, path: str, **kwargs) -> Any:
        """Soumet la demande puis attend son résultat."""
        deadline = self._clock() + self._timeout
        job = _json_object(await self._submit(path, **kwargs))
        job_id, interval = job.get("job_id"), job.get("poll_interval_s")
        if not isinstance(job_id, str) or not _JOB_ID.fullmatch(job_id):
            raise BrainError("API Sira : tâche invalide")
        interval = min(10, max(2, interval)) if isinstance(interval, (int, float)) else 3

        while self._clock() + interval <= deadline:
            await self._sleep(interval)
            try:
                response = await self._request("GET", f"/v1/chat/jobs/{job_id}")
            except httpx.HTTPError:
                continue  # coupure passagère : la tâche continue chez Sira
            if response.status_code >= 500:
                continue
            if response.status_code != 200:
                raise BrainError(f"API Sira : statut {response.status_code} pendant le suivi")
            data = _json_object(response)
            if data.get("status") == "done":
                return data.get("result")
            if data.get("status") != "pending":
                error = data.get("error")
                if isinstance(error, dict) and error.get("code") == "empty_transcript":
                    raise BrainNoSpeech("API Sira : aucune parole reconnue")
                raise BrainError("API Sira : la tâche a échoué")
        raise BrainError("API Sira : délai dépassé")
