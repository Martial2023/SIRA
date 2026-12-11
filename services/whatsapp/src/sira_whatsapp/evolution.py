"""Evolution API 2.3.8 : lecture des webhooks MESSAGES_UPSERT et envoi de texte."""

from dataclasses import dataclass
from typing import Any, Literal

import httpx
from pydantic import SecretStr

_DIRECT_CHAT_SUFFIXES = ("@s.whatsapp.net", "@lid")
_MEDIA_KEYS = ("audioMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage")
_CAPTION_KEYS = ("imageMessage", "videoMessage", "documentMessage")
# Enveloppes qui contiennent un autre message (éphémère, vue unique, document avec légende).
_WRAPPERS = ("ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension",
             "documentWithCaptionMessage")
# Contenus envoyés par la personne qu'on ne sait pas lire : on répond quand même (media_reply).
_OTHER_CONTENT_KEYS = ("locationMessage", "liveLocationMessage", "contactMessage", "contactsArrayMessage",
                       "pollCreationMessage", "pollCreationMessageV2", "pollCreationMessageV3", "ptvMessage")


class SendError(Exception):
    """L'envoi par Evolution a échoué (le message ne contient jamais de contenu utilisateur)."""


@dataclass(frozen=True)
class IncomingMessage:
    message_id: str
    remote_jid: str
    kind: Literal["text", "media"]
    text: str | None
    timestamp: int | None


def _dict(value: Any) -> dict:
    return value if isinstance(value, dict) else {}


def _timestamp(value: Any) -> int | None:
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _content(message: dict) -> tuple[Literal["text", "media"], str | None] | None:
    for _ in range(3):  # enveloppes imbriquées (ex. éphémère + vue unique)
        inner = next((_dict(_dict(message.get(w)).get("message")) for w in _WRAPPERS if message.get(w)), {})
        if not inner:
            break
        message = inner
    candidates = [message.get("conversation"), _dict(message.get("extendedTextMessage")).get("text")]
    candidates += [_dict(message.get(k)).get("caption") for k in _CAPTION_KEYS]
    for text in candidates:
        if isinstance(text, str) and text.strip():
            return "text", text
    if any(k in message for k in _MEDIA_KEYS + _OTHER_CONTENT_KEYS):
        return "media", None
    return None  # réaction, message technique ou contenu vide


def parse_webhook(payload: Any, instance: str) -> IncomingMessage | None:
    if not isinstance(payload, dict):
        return None
    event = str(payload.get("event", "")).lower().replace("_", ".")
    if event != "messages.upsert" or payload.get("instance") != instance:
        return None
    data = _dict(payload.get("data"))
    key = _dict(data.get("key"))
    jid, message_id = key.get("remoteJid"), key.get("id")
    if key.get("fromMe") or not isinstance(jid, str) or not isinstance(message_id, str):
        return None
    if not jid.endswith(_DIRECT_CHAT_SUFFIXES):
        return None  # groupes, statuts, listes de diffusion, chaînes
    content = _content(_dict(data.get("message")))
    if content is None:
        return None
    kind, text = content
    return IncomingMessage(message_id, jid, kind, text, _timestamp(data.get("messageTimestamp")))


class EvolutionClient:
    def __init__(self, base_url: str, api_key: SecretStr, instance: str, client: httpx.AsyncClient):
        self._url = f"{base_url.rstrip('/')}/message/sendText/{instance}"
        self._api_key = api_key
        self._client = client

    async def send_text(self, number: str, text: str) -> None:
        headers = {"apikey": self._api_key.get_secret_value()}
        body = {"number": number, "text": text}
        for attempt in range(2):
            try:
                response = await self._client.post(self._url, json=body, headers=headers, timeout=10.0)
                break
            except httpx.ConnectError:
                # La requête n'est pas partie : un seul nouvel essai, sans risque de doublon.
                if attempt == 1:
                    raise SendError("Evolution injoignable") from None
            except httpx.HTTPError as exc:
                # Délai dépassé, etc. : le message est peut-être parti, on ne réessaie pas.
                raise SendError(f"envoi Evolution interrompu ({type(exc).__name__})") from None
        if response.status_code >= 400:
            raise SendError(f"Evolution a refusé l'envoi : statut {response.status_code}")
