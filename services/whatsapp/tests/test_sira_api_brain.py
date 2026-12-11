import json

import httpx
import pytest
from pydantic import SecretStr

from sira_whatsapp.brains.base import BrainError
from sira_whatsapp.brains.sira_api import SiraApiBrain
from sira_whatsapp.contract import BrainRequest, InMessage
from sira_whatsapp.render import has_safety_notice, render

pytestmark = pytest.mark.anyio

REQ = BrainRequest(channel_user_ref="ref-anonyme", message=InMessage(content="message très personnel"), conversation_id="s0")
URL = "https://sira.test/v1/chat"


def answer(**fields):
    base = {"session_id": "s1", "reply": "Buvez de l'eau.", "reply_language": "fr", "intent": "health_info",
            "emergency": False, "referrals": [], "disclaimer": "Je ne remplace pas un médecin.", "latency_ms": 900}
    base.update(fields)
    return base


def make_brain(handler, key: str | None = "cle-sira") -> SiraApiBrain:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return SiraApiBrain(URL, SecretStr(key) if key else None, client)


def ok(payload):
    return lambda req: httpx.Response(200, json=payload)


async def test_sends_sira_v1_request_with_api_key():
    seen = {}

    def handler(req):
        seen.update(url=str(req.url), body=json.loads(req.content), key=req.headers.get("x-api-key"),
                    auth=req.headers.get("authorization"), timeout=req.extensions["timeout"])
        return httpx.Response(200, json=answer())

    await make_brain(handler).reply(REQ)
    assert seen["url"] == URL and seen["key"] == "cle-sira" and seen["auth"] is None
    assert seen["body"] == {"message": "message très personnel", "session_id": "s0", "user_id": "ref-anonyme",
                            "channel": "whatsapp", "country": "BJ", "response_mode": "text"}
    assert seen["timeout"]["read"] == 20.0


async def test_new_conversation_sends_null_session():
    seen = {}

    def handler(req):
        seen["body"] = json.loads(req.content)
        return httpx.Response(200, json=answer())

    await make_brain(handler).reply(BrainRequest(channel_user_ref="r", message=InMessage(content="salut")))
    assert seen["body"]["session_id"] is None


async def test_no_key_header_without_key():
    def handler(req):
        assert "x-api-key" not in req.headers
        return httpx.Response(200, json=answer())

    await make_brain(handler, key=None).reply(REQ)


async def test_plain_reply_becomes_text():
    r = await make_brain(ok(answer())).reply(REQ)
    assert r.conversation_id == "s1"
    assert render(r, "https://app.test") == "Buvez de l'eau."


async def test_emergency_becomes_safety_notice():
    r = await make_brain(ok(answer(emergency=True, intent="emergency", reply="Appelez le 15"))).reply(REQ)
    assert has_safety_notice(r)


async def test_emergency_with_empty_reply_still_safety_notice():
    r = await make_brain(ok(answer(emergency=True, reply=""))).reply(REQ)
    assert has_safety_notice(r)


async def test_referrals_become_cards_max_three():
    refs = [
        {"kind": "professional", "id": "p1", "name": "Dr Ada", "specialty": "Pédiatre", "city": "Cotonou",
         "phone": "+22900000000", "url": "/app/annuaire/p1"},
        {"kind": "campaign", "id": "c1", "name": "Don de sang", "city": "Parakou", "starts_at": "2026-12-12T08:00:00",
         "url": "https://ailleurs.example/c1"},
        {"kind": "facility", "id": "f1", "name": "CS Akpakpa"},
        {"kind": "facility", "id": "f2", "name": "Quatrième"},
    ]
    text = render(await make_brain(ok(answer(referrals=refs))).reply(REQ), "https://app.test")
    assert "• *Dr Ada* — Pédiatre · Cotonou\nhttps://app.test/app/annuaire/p1" in text
    assert "• *Don de sang* — Parakou · 12/12/2026" in text
    assert "• *CS Akpakpa*" in text and "Quatrième" not in text
    assert "ailleurs.example" not in text and "22900000000" not in text


async def test_malformed_referral_skipped_not_fatal():
    refs = [{"kind": "facility"}, "x", {"kind": "facility", "id": "f1", "name": "CS Akpakpa"}]
    text = render(await make_brain(ok(answer(referrals=refs))).reply(REQ), None)
    assert "Buvez de l'eau." in text and "CS Akpakpa" in text


async def test_referrals_only_is_enough():
    r = await make_brain(ok(answer(reply=" ", referrals=[{"kind": "facility", "id": "f", "name": "CS"}]))).reply(REQ)
    assert "CS" in render(r, None)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(401, json={"detail": "clé invalide"}),
        httpx.Response(502, text="message très personnel"),
        httpx.Response(200, content=b"pas du json"),
        httpx.Response(200, json=["liste"]),
        httpx.Response(200, json=answer(session_id="")),
        httpx.Response(200, json=answer(reply="  ", referrals=[])),
        httpx.Response(200, json={"reply": "x"}),
    ],
)
async def test_bad_responses_raise_without_content(response):
    with pytest.raises(BrainError) as e:
        await make_brain(lambda req: response).reply(REQ)
    assert "personnel" not in str(e.value)


@pytest.mark.parametrize("exc", [httpx.ReadTimeout, httpx.ConnectError])
async def test_network_errors_raise_without_retry(exc):
    calls = 0

    def handler(req):
        nonlocal calls
        calls += 1
        raise exc("erreur", request=req)

    with pytest.raises(BrainError):
        await make_brain(handler).reply(REQ)
    assert calls == 1


async def test_custom_timeout():
    seen = {}

    def handler(req):
        seen["t"] = req.extensions["timeout"]["read"]
        return httpx.Response(200, json=answer())

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    await SiraApiBrain(URL, None, client, timeout=45.0).reply(REQ)
    assert seen["t"] == 45.0
