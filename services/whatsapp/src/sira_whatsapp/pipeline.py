"""Traitement d'un message : contrôles, urgence, réponse, affichage, envoi (spec §3)."""

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import Any, Protocol

from sira_whatsapp.brains.base import Brain, BrainError, BrainNoSpeech, BrainSafetyNotice, VoiceRequest
from sira_whatsapp.config import Settings
from sira_whatsapp.contract import BrainRequest, InMessage
from sira_whatsapp.emergency import detect_emergency
from sira_whatsapp.evolution import IncomingMessage, SendError
from sira_whatsapp.logs import log_event
from sira_whatsapp.messages import (
    emergency_reply, fallback_reply, language_reply, long_note_reply, media_reply, no_speech_reply, thinking_text,
    voice_hint, welcome_text,
)
from sira_whatsapp.render import has_safety_notice, render
from sira_whatsapp.state import Conversation, ConversationStore, Deduplicator, KeyedLocks, RateLimiter, user_ref
from sira_whatsapp.text import is_greeting_only
from sira_whatsapp.voice import MAX_NOTE_SECONDS, speakable, voice_language

MAX_AGE_SECONDS = 600
THINKING_AFTER_SECONDS = 4.0


class Sender(Protocol):
    async def send_text(self, number: str, text: str) -> None: ...

    # Facultatifs (absents dans le terminal) : download_audio(raw) et send_audio(number, base64).


class Pipeline:
    def __init__(self, settings: Settings, brain: Brain, sender: Sender, clock: Callable[[], float] = time.time,
                 thinking_after: float = THINKING_AFTER_SECONDS,
                 speak: Callable[[str], Awaitable[str]] | None = None):
        self._settings = settings
        self._numbers = settings.numbers()
        self._brain = brain
        self._sender = sender
        self._clock = clock
        self._thinking_after = thinking_after
        self._speak = speak
        self._voice = hasattr(brain, "reply_voice") and hasattr(sender, "download_audio")
        self._background: set[asyncio.Task] = set()
        self._conversations = ConversationStore(clock)
        self._dedup = Deduplicator(clock)
        self._rate = RateLimiter(clock)
        self._locks = KeyedLocks()

    async def handle(self, msg: IncomingMessage) -> str | None:
        started = time.monotonic()
        ref = user_ref(msg.remote_jid, self._settings.conversation_secret)
        # Contrôles faits dès l'arrivée : un message qui attend son tour n'est pas jugé trop ancien.
        if self._dedup.seen(msg.message_id):
            log_event("ignored", result="duplicate")
            return None
        if msg.timestamp is not None and self._clock() - msg.timestamp > MAX_AGE_SECONDS:
            log_event("ignored", result="stale")
            return None
        if not self._rate.allow(ref):
            log_event("ignored", result="rate_limited")
            return None

        # Une urgence n'attend jamais la fin d'une réponse en cours (Sira peut mettre plusieurs minutes).
        emergency = detect_emergency(msg.text or "") if msg.kind == "text" else None
        if emergency:
            text = emergency_reply(emergency, self._numbers, self._settings.sira_app_url)
            return await self._send(msg, "emergency", text, started)

        async with self._locks.lock(ref):
            conv = self._conversations.get(ref)
            audio: str | None = None
            if msg.kind == "audio" and self._voice:
                kind, text, audio = await self._reply_voice(msg, ref, conv)
            else:
                kind, text = await self._reply(msg, ref, conv)
            self._conversations.save(ref, conv)
            sent = await self._send(msg, kind, text, started)
            if sent and audio:
                await self._send_audio(msg, audio)
            return sent

    async def _send(self, msg: IncomingMessage, kind: str, text: str, started: float) -> str | None:
        duration_ms = int((time.monotonic() - started) * 1000)
        try:
            await self._sender.send_text(msg.remote_jid, text)
        except SendError:
            log_event("reply", result="send_failed", kind=kind, duration_ms=duration_ms)
            return None
        log_event("reply", result="sent", kind=kind, duration_ms=duration_ms)
        return text

    async def _send_audio(self, msg: IncomingMessage, audio: str) -> None:
        try:
            await self._sender.send_audio(msg.remote_jid, audio)
            log_event("voice", result="sent")
        except SendError:  # la réponse écrite est déjà partie
            log_event("voice", result="send_failed")

    async def _spoken(self, text: str) -> str | None:
        """Réponse lue par la voix féminine de Sira ; en cas d'échec, le texte suffit."""
        text = speakable(text)
        if not self._speak or not text:
            return None
        try:
            return await self._speak(text)
        except Exception as exc:
            log_event("voice", result="speech_failed", kind=type(exc).__name__)
            return None

    def _wake_brain(self) -> None:
        """Réveille Sira pendant que la personne écrit sa question, sans retarder l'accueil."""
        warmup = getattr(self._brain, "warmup", None)
        if warmup:
            task = asyncio.create_task(warmup())
            self._background.add(task)
            task.add_done_callback(self._background.discard)

    async def _ask(self, msg: IncomingMessage, answer: Awaitable[Any]) -> Any:
        """Interroge la source de réponse ; si elle tarde, prévient la personne que Sira réfléchit."""
        task = asyncio.ensure_future(answer)
        try:
            done, _ = await asyncio.wait({task}, timeout=self._thinking_after)
            if not done:
                try:
                    await self._sender.send_text(msg.remote_jid, thinking_text())
                    log_event("thinking", result="sent")
                except SendError:
                    log_event("thinking", result="send_failed")
            return await task
        finally:
            task.cancel()  # sans effet si la réponse est arrivée

    async def _reply(self, msg: IncomingMessage, ref: str, conv: Conversation) -> tuple[str, str]:
        app_url = self._settings.sira_app_url
        if msg.kind != "text":
            return "media", media_reply(self._numbers, self._voice)
        language = voice_language(msg.text or "") if self._voice else None
        if language:
            conv.voice_language, conv.voice_hinted = language, True
            self._wake_brain()
            return "language", language_reply(language)
        if not conv.welcomed and is_greeting_only(msg.text or ""):
            conv.welcomed = True
            self._wake_brain()
            return "welcome", welcome_text(self._voice)

        request = BrainRequest(
            channel_user_ref=ref,
            message=InMessage(content=msg.text or ""),
            conversation_id=conv.conversation_id,
        )
        try:
            response = await self._ask(msg, self._brain.reply(request))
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
            return "brain", welcome_text(self._voice) + "\n\n" + rendered
        return "brain", rendered

    async def _reply_voice(self, msg: IncomingMessage, ref: str, conv: Conversation) -> tuple[str, str, str | None]:
        """Note vocale : réponse écrite, plus une réponse parlée (base64)."""
        if msg.seconds > MAX_NOTE_SECONDS:
            return "voice_too_long", long_note_reply(self._numbers), None

        async def answer():
            audio, mime_type = await self._sender.download_audio(msg.raw or {})
            return await self._brain.reply_voice(
                VoiceRequest(ref, audio, mime_type, conv.voice_language, conv.conversation_id))

        urgent = emergency_reply("general", self._numbers, self._settings.sira_app_url)
        try:
            reply = await self._ask(msg, answer())
        except BrainSafetyNotice:
            return "safety", urgent, await self._spoken(urgent)
        except (BrainNoSpeech, SendError):
            return "no_speech", no_speech_reply(self._numbers), None
        except BrainError:
            return "fallback", fallback_reply(self._numbers), None
        except Exception as exc:  # un bogue ne doit jamais laisser la personne sans réponse
            log_event("brain_crash", kind=type(exc).__name__)
            return "fallback", fallback_reply(self._numbers), None

        conv.conversation_id = reply.response.conversation_id
        emergency = detect_emergency(reply.transcript or "")
        if emergency:
            text = emergency_reply(emergency, self._numbers, self._settings.sira_app_url)
            return "emergency", text, await self._spoken(text)
        if has_safety_notice(reply.response):
            return "safety", urgent, await self._spoken(urgent)
        rendered = render(reply.response, self._settings.sira_app_url)
        if rendered is None:
            return "fallback", fallback_reply(self._numbers), None

        parts = [rendered]
        if reply.transcript:
            parts.insert(0, f"🎙️ J'ai compris : « {reply.transcript} »")
        if not conv.welcomed:
            conv.welcomed = True
            parts.insert(0, welcome_text(voice=True))
        if not conv.voice_hinted:
            conv.voice_hinted = True
            parts.append(voice_hint())
        audio = reply.audio
        if audio is None and conv.voice_language != "en":  # voix locale : française uniquement
            audio = await self._spoken("\n".join(m.content for m in reply.response.messages if m.type == "text"))
        return "brain", "\n\n".join(parts), audio
