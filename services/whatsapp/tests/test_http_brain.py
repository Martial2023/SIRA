import json

import httpx
import pytest
from pydantic import SecretStr

from sira_whatsapp.brains.base import BrainError
from sira_whatsapp.brains.http import HttpBrain
from sira_whatsapp.contract import BrainRequest, InMessage

pytestmark = pytest.mark.anyio

REQ = BrainRequest(channel_user_ref="ref", message=InMessage(content="message très personnel"), conversation_id="c0")
OK = {"conversation_id": "c1", "messages": [{"type": "text", "content": "ok"}]}


def make_brain(handler, key: str | None = "k") -> HttpBrain:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return HttpBrain("http://brain/v1/chat", SecretStr(key) if key else None, client)


async def test_sends_contract_and_bearer():
    seen = {}

    def handler(req):
        seen["url"] = str(req.url)
        seen["json"] = json.loads(req.content)
        seen["auth"] = req.headers.get("authorization")
        return httpx.Response(200, json=OK)

    r = await make_brain(handler).reply(REQ)
    assert r.conversation_id == "c1" and seen["auth"] == "Bearer k" and seen["url"] == "http://brain/v1/chat"
    assert seen["json"] == {
        "channel": "whatsapp",
        "channel_user_ref": "ref",
        "locale": "fr",
        "message": {"type": "text", "content": "message très personnel"},
        "conversation_id": "c0",
    }


async def test_no_auth_header_without_key():
    def handler(req):
        assert "authorization" not in req.headers
        return httpx.Response(200, json=OK)

    await make_brain(handler, key=None).reply(REQ)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(500, text="boom message très personnel"),
        httpx.Response(201, json=OK),
        httpx.Response(200, content=b"pas du json"),
        httpx.Response(200, json={"conversation_id": "c", "messages": []}),
        httpx.Response(200, json={"conversation_id": "", "messages": [{"type": "text", "content": "x"}]}),
        httpx.Response(200, json=["liste"]),
    ],
)
async def test_bad_responses_raise_without_content(response):
    with pytest.raises(BrainError) as e:
        await make_brain(lambda req: response).reply(REQ)
    assert "personnel" not in str(e.value) and "boom" not in str(e.value)


@pytest.mark.parametrize("exc", [httpx.ReadTimeout, httpx.ConnectError, httpx.RemoteProtocolError])
async def test_timeout_and_network_errors_raise_without_retry(exc):
    calls = 0

    def handler(req):
        nonlocal calls
        calls += 1
        raise exc("erreur", request=req)

    with pytest.raises(BrainError):
        await make_brain(handler).reply(REQ)
    assert calls == 1


async def test_timeout_is_20_seconds():
    seen = {}

    def handler(req):
        seen["timeout"] = req.extensions["timeout"]
        return httpx.Response(200, json=OK)

    await make_brain(handler).reply(REQ)
    assert seen["timeout"]["read"] == 20.0 and seen["timeout"]["connect"] == 20.0


@pytest.mark.parametrize(
    "payload",
    [
        {"conversation_id": "c", "messages": [{"type": "safety_notice", "content": ""}]},
        {"conversation_id": "c", "messages": [{"type": "safety_notice", "content": "!"}] + [{"type": "text", "content": "x"}] * 5},
        {"conversation_id": "c", "messages": [{"type": "safety_notice", "content": "!"}, {"type": "cards", "content": "invalide"}]},
        {"messages": [{"type": "safety_notice"}]},
    ],
)
async def test_safety_notice_survives_invalid_reply(payload):
    from sira_whatsapp.brains.base import BrainSafetyNotice

    with pytest.raises(BrainSafetyNotice):
        await make_brain(lambda req: httpx.Response(200, json=payload)).reply(REQ)
