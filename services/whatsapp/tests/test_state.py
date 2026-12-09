import pytest
from pydantic import SecretStr

from sira_whatsapp.state import ConversationStore, Deduplicator, KeyedLocks, RateLimiter, user_ref

JID = "22900000000@s.whatsapp.net"


class Clock:
    def __init__(self, now: float = 1000.0):
        self.now = now

    def __call__(self) -> float:
        return self.now


def test_user_ref_stable_secret_dependent_and_anonymous():
    a = user_ref(JID, SecretStr("s1"))
    assert a == user_ref(JID, SecretStr("s1"))
    assert a != user_ref(JID, SecretStr("s2"))
    assert "22900000000" not in a and len(a) == 64


def test_conversation_kept_then_expired():
    clock = Clock()
    store = ConversationStore(clock)
    conv = store.get("r")
    assert conv.conversation_id is None and not conv.welcomed
    conv.conversation_id, conv.welcomed = "c1", True
    store.save("r", conv)
    clock.now += 1799
    assert store.get("r").conversation_id == "c1"
    store.save("r", store.get("r"))
    clock.now += 1801
    fresh = store.get("r")
    assert fresh.conversation_id is None and not fresh.welcomed


def test_conversations_are_separate():
    store = ConversationStore(Clock())
    conv = store.get("a")
    conv.conversation_id = "ca"
    store.save("a", conv)
    assert store.get("b").conversation_id is None


def test_deduplicator_ttl():
    clock = Clock()
    dedup = Deduplicator(clock)
    assert dedup.seen("m1") is False
    assert dedup.seen("m1") is True
    clock.now += 3599
    assert dedup.seen("m1") is True
    clock.now += 3601
    assert dedup.seen("m1") is False


def test_rate_limiter_sliding_window():
    clock = Clock()
    rate = RateLimiter(clock)
    assert all(rate.allow("r") for _ in range(10))
    assert rate.allow("r") is False
    assert rate.allow("autre") is True
    clock.now += 60.1
    assert rate.allow("r") is True


@pytest.mark.anyio
async def test_keyed_locks_same_object():
    locks = KeyedLocks()
    assert locks.lock("a") is locks.lock("a")
    assert locks.lock("a") is not locks.lock("b")
