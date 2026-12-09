"""Connexion à l'API Sira de l'équipe IA (`POST /v1/chat`, en-tête `X-API-Key`).

Traduit son format (`reply`, `emergency`, `referrals`) vers notre format interne (BrainResponse),
pour que le filtre d'urgence, l'affichage et le message de secours restent les mêmes.
"""

from datetime import date
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, Field, SecretStr, ValidationError

from sira_whatsapp.brains.base import BrainError
from sira_whatsapp.contract import BrainRequest, BrainResponse, Card, OutMessage
from sira_whatsapp.render import MAX_CARDS

COUNTRY = "BJ"


class _ChatResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")

    session_id: str = Field(min_length=1)
    reply: str
    emergency: bool = False
    referrals: list[Any] = Field(default_factory=list)


class _Referral(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    name: str = Field(min_length=1)
    specialty: str | None = None
    city: str | None = None
    starts_at: str | None = None
    url: str | None = None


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
    details = " · ".join(p for p in (ref.specialty, ref.city, _day(ref.starts_at)) if p) or None
    # Seuls les chemins internes (« /app/... ») deviennent des liens ; render() les vérifie encore.
    path = ref.url if ref.url and ref.url.startswith("/") else None
    return Card(title=ref.name, details=details, path=path)


class SiraApiBrain:
    def __init__(self, url: str, api_key: SecretStr | None, client: httpx.AsyncClient, timeout: float = 20.0):
        self._url = url
        self._api_key = api_key
        self._client = client
        self._timeout = timeout

    async def reply(self, req: BrainRequest) -> BrainResponse:
        headers = {"X-API-Key": self._api_key.get_secret_value()} if self._api_key else {}
        body = {
            "message": req.message.content,
            "session_id": req.conversation_id,
            "user_id": req.channel_user_ref,  # référence anonyme (HMAC), jamais le numéro
            "channel": "whatsapp",
            "country": COUNTRY,
            "response_mode": "text",
        }
        try:
            response = await self._client.post(self._url, json=body, headers=headers, timeout=self._timeout)
        except httpx.HTTPError as exc:
            raise BrainError(f"API Sira injoignable ({type(exc).__name__})") from None
        if response.status_code != 200:
            raise BrainError(f"API Sira : statut {response.status_code}")
        try:
            data = _ChatResponse.model_validate(response.json())
        except (ValueError, ValidationError):
            raise BrainError("API Sira : réponse invalide") from None

        if data.emergency:
            # Notre réponse d'urgence fixe (numéros du Bénin) remplacera ce contenu.
            return BrainResponse(conversation_id=data.session_id,
                                 messages=[OutMessage(type="safety_notice", content="urgence signalée par Sira")])
        messages = []
        if data.reply.strip():
            messages.append(OutMessage(type="text", content=data.reply))
        cards = [c for c in map(_card, data.referrals) if c][:MAX_CARDS]
        if cards:
            messages.append(OutMessage(type="cards", content=[c.model_dump() for c in cards]))
        if not messages:
            raise BrainError("API Sira : réponse vide")
        return BrainResponse(conversation_id=data.session_id, messages=messages)
