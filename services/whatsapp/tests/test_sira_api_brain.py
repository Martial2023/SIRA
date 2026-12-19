"""Adaptateur vers l'API Sira, en mode asynchrone : POST /v1/chat/async puis GET /v1/chat/jobs/{id}."""

import json

import httpx
import pytest
from pydantic import SecretStr

from sira_whatsapp.brains.base import BrainError, BrainNoSpeech, VoiceRequest
from sira_whatsapp.brains.sira_api import SiraApiBrain
from sira_whatsapp.contract import BrainRequest, InMessage
from sira_whatsapp.render import has_safety_notice, render

pytestmark = pytest.mark.anyio

REQ = BrainRequest(channel_user_ref="ref-anonyme", message=InMessage(content="message très personnel"), conversation_id="s0")
BASE = "https://sira.test"
PENDING = {"job_id": "job1", "status": "pending"}


def answer(**fields):
    base = {"session_id": "s1", "reply": "Buvez de l'eau.", "reply_language": "fr", "intent": "health_info",
            "emergency": False, "referrals": [], "sources": [], "disclaimer": "…", "latency_ms": 900}
    base.update(fields)
    return base


def done(**fields):
    return {"job_id": "job1", "status": "done", "result": answer(**fields)}


class FakeTime:
    """Horloge et attente simulées : les tests ne patientent jamais vraiment."""

    def __init__(self):
        self.now = 0.0
        self.sleeps = []

    def __call__(self):
        return self.now

    async def sleep(self, seconds):
        self.sleeps.append(seconds)
        self.now += seconds


class FakeSira:
    """Faux serveur : `submits` et `polls` sont consommés dans l'ordre, le dernier élément est répété."""

    def __init__(self, polls, submits=None, interval=3):
        self.submits = list(submits or [httpx.Response(202, json={
            "job_id": "job1", "status": "pending", "poll_url": "/v1/chat/jobs/job1", "poll_interval_s": interval})])
        self.polls = list(polls)
        self.requests = []

    @staticmethod
    def _next(items):
        item = items.pop(0) if len(items) > 1 else items[0]
        if isinstance(item, Exception):
            raise item
        return item if isinstance(item, httpx.Response) else httpx.Response(200, json=item)

    def __call__(self, req):
        self.requests.append(req)
        return self._next(self.submits if req.method == "POST" else self.polls)

    @property
    def posts(self):
        return [r for r in self.requests if r.method == "POST"]


def make(fake, *, url=BASE, key: str | None = "cle-sira", timeout=180.0):
    time = FakeTime()
    client = httpx.AsyncClient(transport=httpx.MockTransport(fake))
    return SiraApiBrain(url, SecretStr(key) if key else None, client, timeout, sleep=time.sleep, clock=time), time


async def reply_to(**fields):
    brain, _ = make(FakeSira([done(**fields)]))
    return await brain.reply(REQ)


@pytest.mark.parametrize("url", [BASE, BASE + "/", BASE + "/v1/chat", BASE + "/v1/chat/", BASE + "/v1/chat/async"])
async def test_submits_then_polls(url):
    fake = FakeSira([PENDING, PENDING, done()])
    brain, time = make(fake, url=url)
    r = await brain.reply(REQ)
    assert r.conversation_id == "s1" and render(r, None) == "Buvez de l'eau."
    assert [(q.method, str(q.url)) for q in fake.requests] == [("POST", BASE + "/v1/chat/async")] + [
        ("GET", BASE + "/v1/chat/jobs/job1")] * 3
    assert all(q.headers["x-api-key"] == "cle-sira" for q in fake.requests)
    assert json.loads(fake.posts[0].content) == {
        "message": "message très personnel", "session_id": "s0", "user_id": "ref-anonyme",
        "channel": "whatsapp", "country": "BJ", "response_mode": "text"}
    assert time.sleeps == [3, 3, 3]


async def test_no_key_header_without_key():
    fake = FakeSira([done()])
    await make(fake, key=None)[0].reply(REQ)
    assert all("x-api-key" not in q.headers for q in fake.requests)


@pytest.mark.parametrize("given, used", [(0, 2), (3, 3), (999, 10), ("x", 3)])
async def test_poll_interval_is_bounded(given, used):
    brain, time = make(FakeSira([done()], interval=given))
    await brain.reply(REQ)
    assert time.sleeps == [used]


async def test_gives_up_after_total_timeout():
    brain, time = make(FakeSira([PENDING]), timeout=30)
    with pytest.raises(BrainError):
        await brain.reply(REQ)
    assert 27 <= time.now <= 33


async def test_temporary_poll_failures_are_tolerated():
    fake = FakeSira([httpx.Response(503), httpx.ReadTimeout("lent"), httpx.Response(502), done()])
    assert render(await make(fake)[0].reply(REQ), None) == "Buvez de l'eau."


async def test_submit_503_waits_retry_after_then_retries_once():
    ok = httpx.Response(202, json={"job_id": "job1", "poll_interval_s": 3})
    fake = FakeSira([done()], submits=[httpx.Response(503, headers={"Retry-After": "20"}), ok])
    brain, time = make(fake)
    await brain.reply(REQ)
    assert len(fake.posts) == 2 and time.sleeps[0] == 20
    fake = FakeSira([done()], submits=[httpx.Response(503)])
    with pytest.raises(BrainError):
        await make(fake)[0].reply(REQ)
    assert len(fake.posts) == 2


@pytest.mark.parametrize("submit", [
    httpx.Response(401, json={"detail": "message très personnel"}),
    httpx.Response(404, text="workspace is disabled"),
    httpx.Response(202, content=b"pas du json"),
    httpx.Response(202, json={"job_id": "../../secret"}),
    httpx.Response(202, json=["liste"]),
    httpx.ReadTimeout("message très personnel"),
])
async def test_bad_submission_raises_without_content(submit):
    fake = FakeSira([done()], submits=[submit])
    with pytest.raises(BrainError) as e:
        await make(fake)[0].reply(REQ)
    assert "personnel" not in str(e.value) and len(fake.requests) == 1


@pytest.mark.parametrize("poll", [
    httpx.Response(404),
    httpx.Response(401),
    httpx.Response(200, content=b"pas du json"),
    {"status": "error", "error": {"code": "llm", "message": "message très personnel"}},
    {"status": "done", "result": None},
    {"status": "inconnu"},
    {"status": "done", "result": answer(session_id="")},
    {"status": "done", "result": answer(reply="  ")},
])
async def test_bad_job_raises_without_content(poll):
    with pytest.raises(BrainError) as e:
        await make(FakeSira([poll]))[0].reply(REQ)
    assert "personnel" not in str(e.value)


@pytest.mark.parametrize("fields", [{"emergency": True, "reply": "Appelez"}, {"emergency": True, "reply": ""},
                                    {"intent": "emergency"}])
async def test_emergency_becomes_safety_notice(fields):
    assert has_safety_notice(await reply_to(**fields))


async def test_sources_are_shown_once_with_their_origin():
    refs = ["OMS – Paludisme, aide-mémoire", "OMS – Lignes directrices", "Ministère de la Santé du Togo"]
    src = [{"id": "p", "title": "Paludisme", "section": s, "references": refs} for s in ("En bref", "Prévention")]
    text = render(await reply_to(sources=[*src, "x", {"id": "d", "title": "Diarrhée"}]), None)
    assert text == "Buvez de l'eau.\n_Sources : Paludisme (OMS, Ministère de la Santé du Togo) ; Diarrhée_"


async def test_referrals_become_cards_marked_fictional():
    refs = [
        {"kind": "professional", "id": "p1", "name": "Dr Ada (démo)", "specialty": "Cardiologue", "city": "Porto-Novo",
         "district": "Ouando", "hours": "8h-17h", "teleconsultation": True, "phone": "+22900000000",
         "contact": "contact-demo", "url": "/app/annuaire/p1", "demo": True},
        {"kind": "campaign", "id": "c1", "name": "Dépistage", "where": "Place Bayol", "city": "Porto-Novo",
         "starts_at": "2026-12-12T08:00:00", "url": "https://ailleurs.example/c1", "demo": False},
        {"kind": "facility"}, "x",
        {"kind": "facility", "id": "f1", "name": "CS Akpakpa", "facility_type": "Centre de santé"},
        {"kind": "facility", "id": "f2", "name": "Quatrième"},
    ]
    text = render(await reply_to(referrals=refs), "https://app.test")
    assert ("• *Dr Ada (démo)* — Cardiologue · Ouando, Porto-Novo · 8h-17h · téléconsultation possible · exemple fictif"
            "\nhttps://app.test/app/annuaire/p1") in text
    assert "• *Dépistage* — Place Bayol · Porto-Novo · 12/12/2026\n" in text
    assert "• *CS Akpakpa* — Centre de santé · exemple fictif" in text  # sans indication : prudence
    for absent in ("Quatrième", "ailleurs.example", "22900000000", "contact-demo"):
        assert absent not in text


async def test_referrals_only_is_enough():
    r = await reply_to(reply=" ", referrals=[{"kind": "facility", "id": "f", "name": "CS"}])
    assert "CS" in render(r, None)


async def test_warmup_posts_and_never_raises():
    fake = FakeSira([done()], submits=[httpx.Response(202, json={"status": "warming"})])
    await make(fake)[0].warmup()
    assert str(fake.posts[0].url) == BASE + "/v1/warmup" and fake.posts[0].headers["x-api-key"] == "cle-sira"
    await make(FakeSira([done()], submits=[httpx.ConnectError("x")]))[0].warmup()


async def ask_voice(language, poll):
    fake = FakeSira([poll])
    brain, _ = make(fake)
    reply = await brain.reply_voice(VoiceRequest("ref-anonyme", b"son", "audio/ogg", language, "s0"))
    return reply, fake.posts[0]


async def test_french_voice_note_asks_for_text_only():
    """La voix française de Sira est masculine : elle n'est pas demandée."""
    reply, post = await ask_voice("fr", done(transcript="comment éviter le palu"))
    body = post.content.decode("utf-8", "replace")
    assert str(post.url) == BASE + "/v1/chat/voice/async"
    for field, value in [("language", "fr"), ("response_mode", "text"), ("session_id", "s0"),
                         ("user_id", "ref-anonyme"), ("channel", "whatsapp"), ("country", "BJ")]:
        assert f'name="{field}"\r\n\r\n{value}\r\n' in body
    assert 'filename="note.ogg"' in body and "son" in body
    assert (reply.transcript, reply.audio) == ("comment éviter le palu", None)
    assert render(reply.response, None) == "Buvez de l'eau."


async def test_fon_voice_note_gets_fon_audio_and_french_text():
    reply, post = await ask_voice("fon", done(
        reply="Nu sin", reply_pivot="Buvez de l'eau.", reply_language="fon", transcript="nu ce",
        transcript_translation="ma question", audio={"language": "fon", "mime_type": "audio/ogg", "base64": "c29u"}))
    assert b'name="response_mode"\r\n\r\nboth\r\n' in post.content
    assert (reply.transcript, reply.audio) == ("ma question", "c29u")
    assert render(reply.response, None) == "Buvez de l'eau."


async def test_voice_without_speech():
    with pytest.raises(BrainNoSpeech):
        await ask_voice("fr", {"status": "error", "error": {"code": "empty_transcript", "message": "x"}})
