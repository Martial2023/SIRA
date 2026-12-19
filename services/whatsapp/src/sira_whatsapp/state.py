"""États gardés en mémoire uniquement (un seul processus, effacés au redémarrage)."""

import asyncio
import hashlib
import hmac
from collections import OrderedDict, deque
from collections.abc import Callable
from dataclasses import dataclass

from pydantic import SecretStr

Clock = Callable[[], float]


def user_ref(remote_jid: str, secret: SecretStr) -> str:
    """Référence anonyme et stable d'une personne : HMAC-SHA256 de son identifiant WhatsApp."""
    return hmac.new(secret.get_secret_value().encode(), remote_jid.encode(), hashlib.sha256).hexdigest()


@dataclass
class Conversation:
    conversation_id: str | None = None
    welcomed: bool = False
    last_seen: float = 0.0
    voice_language: str = "fr"
    voice_hinted: bool = False


class ConversationStore:
    def __init__(self, clock: Clock, idle_seconds: float = 1800):
        self._clock = clock
        self._idle = idle_seconds
        self._items: OrderedDict[str, Conversation] = OrderedDict()

    def get(self, ref: str) -> Conversation:
        self._prune()
        conv = self._items.get(ref)
        if conv is None:
            return Conversation(last_seen=self._clock())
        return conv

    def save(self, ref: str, conv: Conversation) -> None:
        conv.last_seen = self._clock()
        self._items[ref] = conv
        self._items.move_to_end(ref)

    def _prune(self) -> None:
        limit = self._clock() - self._idle
        while self._items:
            ref, conv = next(iter(self._items.items()))
            if conv.last_seen >= limit:
                break
            del self._items[ref]


class Deduplicator:
    def __init__(self, clock: Clock, ttl: float = 3600):
        self._clock = clock
        self._ttl = ttl
        self._seen: OrderedDict[str, float] = OrderedDict()

    def seen(self, message_id: str) -> bool:
        now = self._clock()
        while self._seen and next(iter(self._seen.values())) <= now - self._ttl:
            self._seen.popitem(last=False)
        if message_id in self._seen:
            return True
        self._seen[message_id] = now
        return False


class RateLimiter:
    def __init__(self, clock: Clock, limit: int = 10, window: float = 60):
        self._clock = clock
        self._limit = limit
        self._window = window
        self._hits: dict[str, deque[float]] = {}

    def allow(self, ref: str) -> bool:
        now = self._clock()
        hits = self._hits.setdefault(ref, deque())
        while hits and hits[0] <= now - self._window:
            hits.popleft()
        if len(hits) >= self._limit:
            return False
        hits.append(now)
        return True


class KeyedLocks:
    def __init__(self) -> None:
        self._locks: dict[str, asyncio.Lock] = {}

    def lock(self, ref: str) -> asyncio.Lock:
        return self._locks.setdefault(ref, asyncio.Lock())
