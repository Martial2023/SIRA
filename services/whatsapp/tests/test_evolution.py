import json
from pathlib import Path

import httpx
import pytest
from pydantic import SecretStr

from sira_whatsapp.evolution import EvolutionClient, IncomingMessage, SendError, parse_webhook

FIXTURE = Path(__file__).parent / "fixtures" / "upsert_text.json"


def payload(message, *, event="messages.upsert", instance="sira", jid="22900000000@s.whatsapp.net",
            from_me=False, ts=1764900000):
    return {
        "event": event,
        "instance": instance,
        "apikey": "SECRET",
        "data": {"key": {"remoteJid": jid, "fromMe": from_me, "id": "ABC"}, "message": message, "messageTimestamp": ts},
    }


def test_fixture_parsed():
    msg = parse_webhook(json.loads(FIXTURE.read_text()), "sira")
    assert msg == IncomingMessage("3EB0FAKEMESSAGEID", "22900000000@s.whatsapp.net", "text", "Bonjour Sira", 1764900000)


def test_text():
    assert parse_webhook(payload({"conversation": "salut"}), "sira").text == "salut"


def test_extended():
    assert parse_webhook(payload({"extendedTextMessage": {"text": "hey"}}), "sira").text == "hey"


def test_ephemeral():
    assert parse_webhook(payload({"ephemeralMessage": {"message": {"conversation": "x"}}}), "sira").text == "x"


def test_caption():
    msg = parse_webhook(payload({"imageMessage": {"caption": "c'est quoi ?"}}), "sira")
    assert (msg.kind, msg.text) == ("text", "c'est quoi ?")


def test_video_caption():
    assert parse_webhook(payload({"videoMessage": {"caption": "regarde"}}), "sira").text == "regarde"


@pytest.mark.parametrize("media", ["imageMessage", "videoMessage", "documentMessage", "stickerMessage"])
def test_media_without_caption(media):
    msg = parse_webhook(payload({media: {}}), "sira")
    assert (msg.kind, msg.text) == ("media", None)


def test_lid_accepted():
    assert parse_webhook(payload({"conversation": "a"}, jid="123@lid"), "sira").remote_jid == "123@lid"


def test_string_timestamp():
    assert parse_webhook(payload({"conversation": "a"}, ts="1764900000"), "sira").timestamp == 1764900000


def test_missing_or_bad_timestamp_is_none():
    assert parse_webhook(payload({"conversation": "a"}, ts=None), "sira").timestamp is None
    assert parse_webhook(payload({"conversation": "a"}, ts="abc"), "sira").timestamp is None


def test_upper_event():
    assert parse_webhook(payload({"conversation": "a"}, event="MESSAGES_UPSERT"), "sira")


@pytest.mark.parametrize(
    "kw",
    [
        {"from_me": True},
        {"jid": "123@g.us"},
        {"jid": "status@broadcast"},
        {"jid": "1@newsletter"},
        {"instance": "autre"},
        {"event": "messages.update"},
    ],
)
def test_ignored(kw):
    assert parse_webhook(payload({"conversation": "a"}, **kw), "sira") is None


@pytest.mark.parametrize(
    "message",
    [{"reactionMessage": {"text": "👍"}}, {"protocolMessage": {"type": 0}}, {}, None, {"conversation": "   "}],
)
def test_unreadable_ignored(message):
    assert parse_webhook(payload(message), "sira") is None


@pytest.mark.parametrize("bad", [{}, {"event": "messages.upsert"}, {"event": "messages.upsert", "instance": "sira", "data": "x"}, []])
def test_malformed_payload_ignored(bad):
    assert parse_webhook(bad, "sira") is None


def client_with(handler) -> EvolutionClient:
    http = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return EvolutionClient("http://evolution.test", SecretStr("evo-key"), "sira", http)


@pytest.mark.anyio
async def test_send_text_shape():
    seen = {}

    def handler(req):
        seen.update(url=str(req.url), key=req.headers.get("apikey"), body=json.loads(req.content),
                    timeout=req.extensions["timeout"])
        return httpx.Response(201, json={"key": {"id": "x"}})

    await client_with(handler).send_text("22900000000@s.whatsapp.net", "Bonjour")
    assert seen["url"] == "http://evolution.test/message/sendText/sira"
    assert seen["key"] == "evo-key"
    assert seen["body"] == {"number": "22900000000@s.whatsapp.net", "text": "Bonjour"}
    assert seen["timeout"]["read"] == 10.0


@pytest.mark.anyio
async def test_retry_once_on_connect_error():
    calls = 0

    def handler(req):
        nonlocal calls
        calls += 1
        if calls == 1:
            raise httpx.ConnectError("refusé", request=req)
        return httpx.Response(201, json={})

    await client_with(handler).send_text("n", "t")
    assert calls == 2


@pytest.mark.anyio
async def test_no_retry_on_timeout():
    calls = 0

    def handler(req):
        nonlocal calls
        calls += 1
        raise httpx.ReadTimeout("lent", request=req)

    with pytest.raises(SendError):
        await client_with(handler).send_text("n", "t")
    assert calls == 1


@pytest.mark.anyio
async def test_connect_error_twice_raises():
    def handler(req):
        raise httpx.ConnectError("refusé", request=req)

    with pytest.raises(SendError):
        await client_with(handler).send_text("n", "t")


@pytest.mark.anyio
async def test_http_error_status_raises_without_content():
    with pytest.raises(SendError) as e:
        await client_with(lambda req: httpx.Response(400, text="numéro 22900000000 invalide")).send_text("n", "t")
    assert "22900000000" not in str(e.value)


@pytest.mark.parametrize("wrapper", ["viewOnceMessage", "viewOnceMessageV2", "documentWithCaptionMessage"])
def test_wrapped_caption_read(wrapper):
    inner = {"documentMessage": {"caption": "voici mon ordonnance"}} if wrapper == "documentWithCaptionMessage" \
        else {"imageMessage": {"caption": "regarde"}}
    msg = parse_webhook(payload({wrapper: {"message": inner}}), "sira")
    assert msg.kind == "text" and msg.text in {"voici mon ordonnance", "regarde"}


@pytest.mark.parametrize("message", [
    {"viewOnceMessageV2": {"message": {"imageMessage": {}}}},
    {"locationMessage": {"degreesLatitude": 6.4}},
    {"liveLocationMessage": {}},
    {"contactMessage": {"displayName": "x"}},
    {"contactsArrayMessage": {}},
    {"pollCreationMessage": {}},
])
def test_other_user_content_gets_media_reply(message):
    assert parse_webhook(payload(message), "sira").kind == "media"


@pytest.mark.parametrize("wrap", [lambda m: m, lambda m: {"ephemeralMessage": {"message": m}}])
def test_voice_note_keeps_what_evolution_needs_to_download_it(wrap):
    body = wrap({"audioMessage": {"seconds": 6, "mimetype": "audio/ogg; codecs=opus", "mediaKey": "k"}})
    msg = parse_webhook(payload(body), "sira")
    assert (msg.kind, msg.text, msg.seconds) == ("audio", None, 6)
    assert msg.raw["message"] == body and msg.raw["key"]["id"] == "ABC"
    assert "mediaKey" not in repr(msg)


def voice_client(handler):
    return EvolutionClient("http://evo", SecretStr("K"), "sira", httpx.AsyncClient(transport=httpx.MockTransport(handler)))


@pytest.mark.anyio
async def test_download_audio():
    seen = []

    def handler(req):
        seen.append(req)
        return httpx.Response(201, json={"base64": "c29u", "mimetype": "audio/ogg; codecs=opus"})

    raw = {"key": {"id": "ABC"}, "message": {"audioMessage": {}}}
    assert await voice_client(handler).download_audio(raw) == (b"son", "audio/ogg")
    assert seen[0].url.path == "/chat/getBase64FromMediaMessage/sira" and seen[0].headers["apikey"] == "K"
    assert json.loads(seen[0].content) == {"message": raw, "convertToMp4": False}


@pytest.mark.anyio
@pytest.mark.parametrize("answer", [httpx.Response(400), httpx.Response(200, json={}), httpx.Response(200, json=None),
                                    httpx.Response(200, json={"base64": "***"}), httpx.ReadTimeout("x")])
async def test_download_audio_failure(answer):
    def handler(_):
        if isinstance(answer, Exception):
            raise answer
        return answer

    with pytest.raises(SendError):
        await voice_client(handler).download_audio({})


@pytest.mark.anyio
async def test_send_audio():
    seen = []

    def handler(req):
        seen.append(req)
        return httpx.Response(201, json={})

    await voice_client(handler).send_audio("229@s.whatsapp.net", "c29u")
    assert seen[0].url.path == "/message/sendWhatsAppAudio/sira"
    assert json.loads(seen[0].content) == {"number": "229@s.whatsapp.net", "audio": "c29u"}
