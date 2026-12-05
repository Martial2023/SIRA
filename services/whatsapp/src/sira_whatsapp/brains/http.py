"""Connexion au service d'intelligence Sira (format du rapport d'architecture §10.3)."""

import httpx
from pydantic import SecretStr, ValidationError

from sira_whatsapp.brains.base import BrainError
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
            return BrainResponse.model_validate(response.json())
        except (ValueError, ValidationError):
            raise BrainError("service d'intelligence : réponse invalide") from None
