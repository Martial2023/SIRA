from typing import Protocol

from sira_whatsapp.contract import BrainRequest, BrainResponse


class BrainError(Exception):
    """La source de réponse n'a pas pu répondre (le message ne contient jamais de contenu utilisateur)."""


class Brain(Protocol):
    async def reply(self, req: BrainRequest) -> BrainResponse: ...
