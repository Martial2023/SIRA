"""Connexion au service d'intelligence Sira (format du rapport d'architecture §10.3)."""

import httpx
from pydantic import SecretStr, ValidationError

from sira_whatsapp.brains.base import BrainError, BrainSafetyNotice
from sira_whatsapp.contract import BrainRequest, BrainResponse


class HttpBrain:
    def __init__(self, url: str, api_key: SecretStr | None, client: httpx.AsyncClient, timeout: float = 20.0):
        self._url = url
        self._api_key = api_key
        self._client = client
        self._timeout = timeout

    async def reply(self, req: BrainRequest) -> BrainResponse:
        headers = {"Authorization": f"Bearer {self._api_key.get_secret_value()}"} if self._api_key else {}
        try:
            response = await self._client.post(
                self._url, json=req.model_dump(mode="json"), headers=headers, timeout=self._timeout
            )
        except httpx.HTTPError as exc:
            # Pas de nouvel essai : la personne attend une réponse.
            raise BrainError(f"service d'intelligence injoignable ({type(exc).__name__})") from None
        if response.status_code != 200:
            raise BrainError(f"service d'intelligence : statut {response.status_code}")
        try:
            data = response.json()
        except ValueError:
            raise BrainError("service d'intelligence : réponse invalide") from None
        try:
            return BrainResponse.model_validate(data)
        except ValidationError:
            # Spec §3.2 : un safety_notice l'emporte sur tout le reste, même si le reste est invalide.
            if _mentions_safety_notice(data):
                raise BrainSafetyNotice("service d'intelligence : réponse invalide avec safety_notice") from None
            raise BrainError("service d'intelligence : réponse invalide") from None


def _mentions_safety_notice(data: object) -> bool:
    messages = data.get("messages") if isinstance(data, dict) else None
    return isinstance(messages, list) and any(
        isinstance(m, dict) and m.get("type") == "safety_notice" for m in messages)
