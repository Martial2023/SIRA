import asyncio
import logging

import pytest

from sira_whatsapp.brains.base import BrainError
from sira_whatsapp.contract import BrainResponse
from sira_whatsapp.evolution import IncomingMessage, SendError
from sira_whatsapp.logs import log_event
from sira_whatsapp.messages import emergency_reply, fallback_reply, media_reply, thinking_text, welcome_text
from sira_whatsapp.pipeline import Pipeline
from tests.helpers import make_settings

pytestmark = pytest.mark.anyio

JID = "22900000000@s.whatsapp.net"
NOW = 1_764_900_000.0
SETTINGS = make_settings()
NUMBERS = SETTINGS.numbers()


class Clock:
    def __init__(self):
        self.now = NOW

    def __call__(self):
        return self.now


class FakeSender:
    def __init__(self, fail=False):
        self.sent: list[tuple[str, str]] = []
        self.fail = fail

    async def send_text(self, number, text):
        if self.fail:
            raise SendError("échec")
        self.sent.append((number, text))


class EchoBrain:
    """Répond « r:<message> » et renvoie conversation_id 'c-<n>' (ou garde celui reçu)."""

    def __init__(self, delays=None):
        self.requests = []
        self.delays = list(delays or [])

    async def reply(self, req):
        self.requests.append(req)
        if self.delays:
            await asyncio.sleep(self.delays.pop(0))
        cid = req.conversation_id or f"c-{len(self.requests)}"
        return BrainResponse.model_validate(
            {"conversation_id": cid, "messages": [{"type": "text", "content": "r:" + req.message.content}]}
        )


class FixedBrain:
    def __init__(self, payload):
        self.payload = payload
        self.requests = []

    async def reply(self, req):
        self.requests.append(req)
        return BrainResponse.model_validate(self.payload)


class RaisingBrain:
    def __init__(self):
        self.requests = []

    async def reply(self, req):
        self.requests.append(req)
        raise BrainError("panne")


_ids = iter(range(1, 10_000))


def msg(text=None, *, id=None, kind="text", ts=NOW, jid=JID):
    return IncomingMessage(id or f"m{next(_ids)}", jid, kind, text, int(ts) if ts is not None else None)


def make(brain=None, sender=None, clock=None):
    brain = brain or EchoBrain()
    sender = sender or FakeSender()
    clock = clock or Clock()
    return Pipeline(SETTINGS, brain, sender, clock=clock), brain, sender, clock


async def test_emergency_wins_even_if_brain_down():
    p, brain, sender, _ = make(brain=RaisingBrain())
    out = await p.handle(msg("mon père n'arrive plus à respirer"))
    assert out == emergency_reply("general", NUMBERS, "https://app.test")
    assert brain.requests == [] and sender.sent == [(JID, out)]


async def test_suicide_reply():
    p, *_ = make()
    assert (await p.handle(msg("je veux en finir"))) == emergency_reply("suicide", NUMBERS, "https://app.test")


async def test_first_greeting_only_welcome():
    p, brain, *_ = make()
    assert (await p.handle(msg("Bonjour"))) == welcome_text()
    assert brain.requests == []


async def test_second_greeting_goes_to_brain():
    p, brain, *_ = make()
    await p.handle(msg("Bonjour"))
    assert (await p.handle(msg("Bonjour"))) == "r:Bonjour"
    assert brain.requests[0].conversation_id is None  # aucune réponse de Sira encore reçue


async def test_welcome_prefixed_once():
    p, *_ = make()
    assert (await p.handle(msg("je cherche un médecin"))) == welcome_text() + "\n\nr:je cherche un médecin"
    assert (await p.handle(msg("à Cotonou"))) == "r:à Cotonou"


async def test_welcome_not_on_emergency_then_next():
    p, *_ = make()
    first = await p.handle(msg("il a perdu connaissance"))
    assert not first.startswith("Bonjour")
    assert (await p.handle(msg("merci"))) == welcome_text() + "\n\nr:merci"


async def test_conversation_id_round_trip_and_expiry():
    p, brain, _, clock = make()
    await p.handle(msg("q1"))
    await p.handle(msg("q2"))
    assert [r.conversation_id for r in brain.requests] == [None, "c-1"]
    clock.now += 1801
    out = await p.handle(msg("q3", ts=clock.now))
    assert brain.requests[-1].conversation_id is None and out.startswith(welcome_text())


async def test_safety_notice_replaces_answer():
    brain = FixedBrain({"conversation_id": "c", "messages": [
        {"type": "text", "content": "réponse"}, {"type": "safety_notice", "content": "danger"}]})
    p, *_ = make(brain=brain)
    assert (await p.handle(msg("question"))) == emergency_reply("general", NUMBERS, "https://app.test")


async def test_brain_error_fallback_without_welcome():
    p, *_ = make(brain=RaisingBrain())
    assert (await p.handle(msg("question"))) == fallback_reply(NUMBERS)


async def test_unrenderable_answer_fallback():
    brain = FixedBrain({"conversation_id": "c", "messages": [{"type": "audio", "content": "x"}]})
    p, *_ = make(brain=brain)
    assert (await p.handle(msg("question"))) == fallback_reply(NUMBERS)


async def test_media_reply():
    p, brain, *_ = make()
    assert (await p.handle(msg(kind="media"))) == media_reply(NUMBERS)
    assert brain.requests == []


async def test_duplicate_ignored():
    p, _, sender, _ = make()
    assert await p.handle(msg("q", id="same"))
    assert await p.handle(msg("q", id="same")) is None
    assert len(sender.sent) == 1


async def test_stale_ignored_but_unknown_timestamp_accepted():
    p, _, sender, _ = make()
    assert await p.handle(msg("q", ts=NOW - 601)) is None
    assert await p.handle(msg("q", ts=NOW - 599))
    assert await p.handle(msg("q", ts=None))
    assert len(sender.sent) == 2


async def test_rate_limit_also_applies_to_emergencies():
    p, _, sender, _ = make()
    for i in range(10):
        assert await p.handle(msg(f"q{i}"))
    assert await p.handle(msg("j'arrive plus à respirer")) is None
    assert len(sender.sent) == 10


async def test_same_user_ordered():
    p, _, sender, _ = make(brain=EchoBrain(delays=[0.05, 0]))
    await asyncio.gather(p.handle(msg("q1", id="1")), p.handle(msg("q2", id="2")))
    assert [t.split("\n\n")[-1] for _, t in sender.sent] == ["r:q1", "r:q2"]


async def test_brain_gets_ref_not_number():
    p, brain, *_ = make()
    await p.handle(msg("question"))
    ref = brain.requests[0].channel_user_ref
    assert ref != JID and "22900000000" not in ref and len(ref) == 64


async def test_reply_sent_to_jid_as_received():
    p, _, sender, _ = make()
    await p.handle(msg("question", jid="123456@lid"))
    assert sender.sent[0][0] == "123456@lid"


async def test_send_failure_returns_none():
    p, *_ = make(sender=FakeSender(fail=True))
    assert await p.handle(msg("question")) is None


async def test_logs_have_no_content(caplog):
    caplog.set_level(logging.DEBUG)
    p, brain, *_ = make()
    for text in ["Bonjour", "je cherche un médecin secret", "j'arrive plus à respirer"]:
        await p.handle(msg(text))
    await p.handle(msg(kind="media"))
    ref = brain.requests[0].channel_user_ref
    assert caplog.records, "les événements doivent être journalisés"
    for forbidden in ["22900000000", "secret", "respirer", "Bonjour", ref, "médecin"]:
        assert forbidden not in caplog.text


def test_log_event_rejects_unknown_fields():
    with pytest.raises(ValueError):
        log_event("reply", text="contenu")


class CrashingBrain:
    async def reply(self, req):
        raise RuntimeError("bogue imprévu")


async def test_unexpected_brain_crash_gets_fallback():
    p, _, sender, _ = make(brain=CrashingBrain())
    assert (await p.handle(msg("question"))) == fallback_reply(NUMBERS)
    assert len(sender.sent) == 1


class SafetyRaisingBrain:
    async def reply(self, req):
        from sira_whatsapp.brains.base import BrainSafetyNotice

        raise BrainSafetyNotice("réponse invalide avec safety_notice")


async def test_safety_notice_in_invalid_reply_gives_emergency():
    p, *_ = make(brain=SafetyRaisingBrain())
    assert (await p.handle(msg("question"))) == emergency_reply("general", NUMBERS, "https://app.test")


async def test_real_http_clients_do_not_log_urls(caplog):
    import httpx
    from pydantic import SecretStr

    from sira_whatsapp.brains.http import HttpBrain
    from sira_whatsapp.evolution import EvolutionClient
    from sira_whatsapp.logs import configure_logging

    configure_logging()
    caplog.set_level(logging.INFO)

    def handler(req):
        if "brain" in str(req.url):
            return httpx.Response(200, json={"conversation_id": "c", "messages": [{"type": "text", "content": "ok"}]})
        return httpx.Response(201, json={})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    brain = HttpBrain("http://brain.test/v1?token=SECRETTOKEN", None, client)
    sender = EvolutionClient("http://evolution.test", SecretStr("k"), "sira", client)
    p = Pipeline(SETTINGS, brain, sender, clock=Clock())
    assert await p.handle(msg("question"))
    assert "SECRETTOKEN" not in caplog.text and "evolution.test" not in caplog.text and "HTTP Request" not in caplog.text


class SlowBrain(EchoBrain):
    """Répond seulement quand `release` est déclenché."""

    def __init__(self):
        super().__init__()
        self.release = asyncio.Event()
        self.warmups = 0

    async def reply(self, req):
        await self.release.wait()
        return await super().reply(req)

    async def warmup(self):
        self.warmups += 1


async def until(condition):
    async with asyncio.timeout(2):
        while not condition():
            await asyncio.sleep(0.001)


def make_slow(sender=None, wait=0.01):
    brain, sender = SlowBrain(), sender or FakeSender()
    return Pipeline(SETTINGS, brain, sender, clock=Clock(), thinking_after=wait), brain, sender


async def test_thinking_message_when_answer_is_slow():
    p, brain, sender = make_slow()
    task = asyncio.create_task(p.handle(msg("question")))
    await until(lambda: sender.sent)
    assert sender.sent == [(JID, thinking_text())]
    brain.release.set()
    assert (await task).endswith("r:question")
    assert len(sender.sent) == 2


async def test_no_thinking_message_when_answer_is_fast():
    p, _, sender, _ = make()
    await p.handle(msg("question"))
    assert len(sender.sent) == 1


async def test_failed_thinking_message_does_not_lose_the_answer():
    class FirstFails(FakeSender):
        tries = 0

        async def send_text(self, number, text):
            self.tries += 1
            if self.tries == 1:
                raise SendError("échec")
            await super().send_text(number, text)

    p, brain, sender = make_slow(FirstFails())
    task = asyncio.create_task(p.handle(msg("question")))
    await until(lambda: sender.tries)
    brain.release.set()
    assert (await task).endswith("r:question")


async def test_emergency_is_answered_while_sira_is_thinking():
    p, brain, sender = make_slow(wait=60)
    slow = asyncio.create_task(p.handle(msg("question")))
    await asyncio.sleep(0)
    out = await asyncio.wait_for(p.handle(msg("il ne respire pas")), 1)
    assert out == emergency_reply("general", NUMBERS, "https://app.test") and sender.sent == [(JID, out)]
    brain.release.set()
    await slow


async def test_duplicate_of_a_message_in_progress_is_ignored_at_once():
    p, brain, _ = make_slow(wait=60)
    slow = asyncio.create_task(p.handle(msg("question", id="same")))
    await asyncio.sleep(0)
    assert await asyncio.wait_for(p.handle(msg("question", id="same")), 1) is None
    brain.release.set()
    await slow


async def test_first_greeting_wakes_sira_up():
    p, brain, _ = make_slow()
    assert await p.handle(msg("Bonjour")) == welcome_text()
    await until(lambda: brain.warmups == 1)
