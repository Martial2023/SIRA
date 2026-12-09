from typing import Protocol

from sira_whatsapp.contract import BrainRequest, BrainResponse


class BrainError(Exception):
    """La source de réponse n'a pas pu répondre (le message ne contient jamais de contenu utilisateur)."""


class BrainSafetyNotice(BrainError):
    """La réponse est invalide mais contient un safety_notice : la réponse d'urgence doit primer."""


class Brain(Protocol):
    async def reply(self, req: BrainRequest) -> BrainResponse: ...
