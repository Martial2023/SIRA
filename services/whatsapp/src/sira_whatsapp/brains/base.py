from dataclasses import dataclass
from typing import Protocol

from sira_whatsapp.contract import BrainRequest, BrainResponse


class BrainError(Exception):
    """La source de réponse n'a pas pu répondre (le message ne contient jamais de contenu utilisateur)."""


class BrainSafetyNotice(BrainError):
    """La réponse est invalide mais contient un safety_notice : la réponse d'urgence doit primer."""


class BrainNoSpeech(BrainError):
    """Aucune parole n'a été reconnue dans la note vocale."""


@dataclass(frozen=True)
class VoiceRequest:
    channel_user_ref: str
    audio: bytes
    mime_type: str
    language: str
    conversation_id: str | None = None


@dataclass(frozen=True)
class VoiceReply:
    response: BrainResponse
    transcript: str | None  # en français pour le fon et l'éwé
    audio: str | None  # réponse parlée (base64), seulement si la source en fournit une


class Brain(Protocol):
    async def reply(self, req: BrainRequest) -> BrainResponse: ...
