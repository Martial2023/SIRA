"""Traitement d'un message : contrôles, urgence, réponse, affichage, envoi (spec §3)."""

import time
from collections.abc import Callable
from typing import Protocol

from sira_whatsapp.brains.base import Brain, BrainError, BrainSafetyNotice
from sira_whatsapp.config import Settings
from sira_whatsapp.contract import BrainRequest, InMessage
from sira_whatsapp.emergency import detect_emergency
from sira_whatsapp.evolution import IncomingMessage, SendError
from sira_whatsapp.logs import log_event
from sira_whatsapp.messages import emergency_reply, fallback_reply, media_reply, welcome_text
from sira_whatsapp.render import has_safety_notice, render
from sira_whatsapp.state import Conversation, ConversationStore, Deduplicator, KeyedLocks, RateLimiter, user_ref
from sira_whatsapp.text import is_greeting_only

MAX_AGE_SECONDS = 600


class Sender(Protocol):
    async def send_text(self, number: str, text: str) -> None: ...


class Pipeline:
    def __init__(self, settings: Settings, brain: Brain, sender: Sender, clock: Callable[[], float] = time.time):
        self._settings = settings
        self._numbers = settings.numbers()
        self._brain = brain
        self._sender = sender
        self._clock = clock
        self._conversations = ConversationStore(clock)
        self._dedup = Deduplicator(clock)
        self._rate = RateLimiter(clock)
        self._locks = KeyedLocks()

    async def handle(self, msg: IncomingMessage) -> str | None:
        ref = user_ref(msg.remote_jid, self._settings.conversation_secret)
        async with self._locks.lock(ref):
            return await self._handle(msg, ref)

    async def _handle(self, msg: IncomingMessage, ref: str) -> str | None:
        started = time.monotonic()
        if self._dedup.seen(msg.message_id):
            log_event("ignored", result="duplicate")
            return None
        if msg.timestamp is not None and self._clock() - msg.timestamp > MAX_AGE_SECONDS:
            log_event("ignored", result="stale")
            return None
        if not self._rate.allow(ref):
            log_event("ignored", result="rate_limited")
            return None

        conv = self._conversations.get(ref)
        kind, text = await self._reply(msg, ref, conv)
        self._conversations.save(ref, conv)

        duration_ms = int((time.monotonic() - started) * 1000)
        try:
            await self._sender.send_text(msg.remote_jid, text)
        except SendError:
            log_event("reply", result="send_failed", kind=kind, duration_ms=duration_ms)
            return None
        log_event("reply", result="sent", kind=kind, duration_ms=duration_ms)
        return text

    async def _reply(self, msg: IncomingMessage, ref: str, conv: Conversation) -> tuple[str, str]:
        app_url = self._settings.sira_app_url
        if msg.kind == "media":
            return "media", media_reply(self._numbers)
        emergency = detect_emergency(msg.text or "")
        if emergency:
            return "emergency", emergency_reply(emergency, self._numbers, app_url)
        if not conv.welcomed and is_greeting_only(msg.text or ""):
            conv.welcomed = True
            return "welcome", welcome_text()

        request = BrainRequest(
            channel_user_ref=ref,
            message=InMessage(content=msg.text or ""),
            conversation_id=conv.conversation_id,
        )
        try:
            response = await self._brain.reply(request)
        except BrainSafetyNotice:
            return "safety", emergency_reply("general", self._numbers, app_url)
        except BrainError:
            return "fallback", fallback_reply(self._numbers)
        except Exception as exc:  # un bogue ne doit jamais laisser la personne sans réponse
            log_event("brain_crash", kind=type(exc).__name__)
            return "fallback", fallback_reply(self._numbers)
        conv.conversation_id = response.conversation_id
        if has_safety_notice(response):
            return "safety", emergency_reply("general", self._numbers, app_url)
        rendered = render(response, app_url)
        if rendered is None:
            return "fallback", fallback_reply(self._numbers)
        if not conv.welcomed:
            conv.welcomed = True
            return "brain", welcome_text() + "\n\n" + rendered
        return "brain", rendered
