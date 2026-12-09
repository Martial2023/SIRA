"""Format d'échange avec Sira (rapport d'architecture §10.3, spec §4)."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

TEXT_TYPES = frozenset({"text", "action_proposal", "safety_notice"})


class _Model(BaseModel):
    model_config = ConfigDict(extra="ignore")


class InMessage(_Model):
    type: Literal["text"] = "text"
    content: str


class BrainRequest(_Model):
    channel: Literal["whatsapp"] = "whatsapp"
    channel_user_ref: str
    locale: str = "fr"
    message: InMessage
    conversation_id: str | None = None


class Card(_Model):
    title: str
    details: str | None = None
    path: str | None = None


class OutMessage(_Model):
    type: str
    content: Any
    sources: list[str] = Field(default_factory=list)
    intent_id: str | None = None
    path: str | None = None

    @model_validator(mode="after")
    def _content_matches_type(self) -> "OutMessage":
        if self.type == "cards":
            if not isinstance(self.content, list) or not self.content:
                raise ValueError("cards : content doit être une liste non vide de fiches")
            self.content = [Card.model_validate(c) for c in self.content]
        elif self.type in TEXT_TYPES:
            if not isinstance(self.content, str) or not self.content.strip():
                raise ValueError(f"{self.type} : content doit être un texte non vide")
        return self


class BrainResponse(_Model):
    conversation_id: str = Field(min_length=1)
    messages: list[OutMessage] = Field(min_length=1, max_length=5)
