import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from sira_whatsapp.app import create_app
from sira_whatsapp.brains.http import HttpBrain
from sira_whatsapp.brains.mechanical import MechanicalBrain
from sira_whatsapp.config import ConfigError, Settings
from tests.helpers import make_settings

SECRET = {"X-Webhook-Secret": "webhook-secret-test"}
FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "upsert_text.json").read_text())


class FakeSender:
    def __init__(self):
        self.sent = []

    async def send_text(self, number, text):
        self.sent.append((number, text))


def upsert(text, msg_id="ID1"):
    payload = json.loads(json.dumps(FIXTURE))
    payload["data"]["message"] = {"conversation": text}
    payload["data"]["key"]["id"] = msg_id
    payload["data"].pop("messageTimestamp")  # horodatage inconnu : jamais trop ancien dans les tests
    return payload


def run(payloads, headers=SECRET, settings=None):
    sender = FakeSender()
    with TestClient(create_app(settings or make_settings(), sender=sender)) as client:
        responses = [client.post("/webhooks/evolution", json=p, headers=headers) for p in payloads]
    return responses, sender  # la sortie du client attend la fin des traitements


@pytest.mark.parametrize("headers", [{}, {"X-Webhook-Secret": "faux"}])
def test_bad_secret_rejected(headers):
    (resp,), sender = run([upsert("Bonjour")], headers=headers)
    assert resp.status_code == 401 and sender.sent == []


def test_invalid_json_422():
    sender = FakeSender()
    with TestClient(create_app(make_settings(), sender=sender)) as client:
        resp = client.post("/webhooks/evolution", content=b"{pas du json", headers=SECRET)
    assert resp.status_code == 422


def test_other_event_ignored():
    payload = upsert("Bonjour") | {"event": "messages.update"}
    (resp,), sender = run([payload])
    assert resp.status_code == 200 and resp.json() == {"status": "ignored"} and sender.sent == []


def test_text_message_accepted_and_answered():
    (resp,), sender = run([upsert("Bonjour")])
    assert resp.status_code == 200 and resp.json() == {"status": "accepted"}
    assert sender.sent and sender.sent[0][0] == "22900000000@s.whatsapp.net"
    assert sender.sent[0][1].startswith("Bonjour, je suis *Sira*")


def test_mechanical_brain_by_default():
    (_, _), sender = run([upsert("Bonjour", "a"), upsert("je cherche un centre de santé à Cotonou", "b")])
    assert "exemple fictif" in sender.sent[1][1]
    app = create_app(make_settings(), sender=FakeSender())
    assert isinstance(app.state.brain, MechanicalBrain)


def test_sira_api_brain_when_url_set():
    from sira_whatsapp.brains.sira_api import SiraApiBrain

    app = create_app(make_settings(sira_brain_url="http://brain.test/v1/chat"), sender=FakeSender())
    assert isinstance(app.state.brain, SiraApiBrain)


def test_http_brain_with_contract_format():
    settings = make_settings(sira_brain_url="http://brain.test/v1/chat", sira_brain_format="care4all-10.3")
    assert isinstance(create_app(settings, sender=FakeSender()).state.brain, HttpBrain)


def test_missing_secrets_refuse_to_start():
    with pytest.raises(ConfigError):
        create_app(Settings(_env_file=None))


@pytest.mark.parametrize("overrides, kind", [
    ({}, "mechanical"),
    ({"sira_brain_url": "https://sira.test/v1/chat"}, "sira-api"),
    ({"sira_brain_url": "https://sira.test/x", "sira_brain_format": "care4all-10.3"}, "http"),
])
def test_startup_log_names_the_brain(caplog, overrides, kind):
    import logging

    caplog.set_level(logging.INFO, logger="sira_whatsapp")
    with TestClient(create_app(make_settings(**overrides), sender=FakeSender())):
        pass
    assert f"event=startup kind={kind}" in caplog.text
