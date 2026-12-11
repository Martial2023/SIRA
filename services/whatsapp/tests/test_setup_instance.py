import base64
import json

import httpx
import pytest

from sira_whatsapp.setup_instance import WEBHOOK_URL, setup
from tests.helpers import make_settings

pytestmark = pytest.mark.anyio

PNG = b"\x89PNG\r\n\x1a\nfake"


def recorder(create_status=201, connect_json=None):
    calls = []

    def handler(req):
        calls.append((req.method, req.url.path, req.headers.get("apikey"), json.loads(req.content) if req.content else None))
        if req.url.path == "/instance/create":
            return httpx.Response(create_status, json={})
        if req.url.path == "/webhook/set/sira":
            return httpx.Response(201, json={})
        if req.url.path == "/instance/connect/sira":
            return httpx.Response(200, json=connect_json if connect_json is not None else
                                  {"base64": "data:image/png;base64," + base64.b64encode(PNG).decode(), "code": "x"})
        return httpx.Response(404)

    return calls, httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def test_full_sequence_and_qr_written(tmp_path, capsys):
    calls, client = recorder()
    path = await setup(make_settings(), client, tmp_path)
    assert [(m, p) for m, p, *_ in calls] == [
        ("POST", "/instance/create"), ("POST", "/webhook/set/sira"), ("GET", "/instance/connect/sira")]
    assert all(key == "evo-key-test" for _, _, key, _ in calls)
    assert calls[0][3] == {"instanceName": "sira", "integration": "WHATSAPP-BAILEYS", "qrcode": True}
    assert calls[1][3] == {"webhook": {
        "enabled": True, "url": WEBHOOK_URL, "headers": {"X-Webhook-Secret": "webhook-secret-test"},
        "byEvents": False, "base64": False, "events": ["MESSAGES_UPSERT"]}}
    assert path == tmp_path / "qrcode.png" and path.read_bytes() == PNG
    out = capsys.readouterr().out
    assert "evo-key-test" not in out and "webhook-secret-test" not in out and "qrcode.png" in out


@pytest.mark.parametrize("status", [403, 409])
async def test_existing_instance_accepted(tmp_path, status):
    calls, client = recorder(create_status=status)
    assert await setup(make_settings(), client, tmp_path)
    assert len(calls) == 3


async def test_other_create_error_stops(tmp_path):
    calls, client = recorder(create_status=401)
    with pytest.raises(SystemExit):
        await setup(make_settings(), client, tmp_path)
    assert len(calls) == 1


async def test_already_connected_returns_none(tmp_path, capsys):
    _, client = recorder(connect_json={"instance": {"instanceName": "sira", "state": "open"}})
    assert await setup(make_settings(), client, tmp_path) is None
    assert "déjà connectée" in capsys.readouterr().out


async def test_host_and_webhook_urls_come_from_settings(tmp_path):
    seen = []

    def handler(req):
        seen.append(str(req.url))
        return httpx.Response(200, json={"instance": {"state": "open"}})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    settings = make_settings(evolution_host_url="http://localhost:9090", sira_webhook_url="http://autre:8000/webhooks/evolution")
    await setup(settings, client, tmp_path)
    assert all(u.startswith("http://localhost:9090/") for u in seen)


def test_host_url_read_from_env_file(tmp_path):
    from sira_whatsapp.config import Settings

    env = tmp_path / ".env"
    env.write_text("EVOLUTION_HOST_URL=http://localhost:9090\n")
    assert Settings(_env_file=env).evolution_host_url == "http://localhost:9090"
    assert Settings(_env_file=None).evolution_host_url == "http://localhost:8080"


def test_main_reads_given_env_file(tmp_path, monkeypatch):
    import sira_whatsapp.setup_instance as mod

    monkeypatch.chdir(tmp_path)
    (tmp_path / ".env").write_text("EVOLUTION_API_KEY=locale\nWEBHOOK_SECRET=locale\n")
    (tmp_path / ".env.railway").write_text(
        "EVOLUTION_API_KEY=railway\nWEBHOOK_SECRET=railway\nEVOLUTION_HOST_URL=https://evo.example\n")
    seen = {}

    async def fake_setup(settings, client, qr_dir):
        seen["settings"] = settings

    monkeypatch.setattr(mod, "setup", fake_setup)
    mod.main(["--env-file", ".env.railway"])
    assert seen["settings"].evolution_api_key.get_secret_value() == "railway"
    assert seen["settings"].evolution_host_url == "https://evo.example"


def test_main_missing_env_file_stops(tmp_path, monkeypatch):
    import sira_whatsapp.setup_instance as mod

    monkeypatch.chdir(tmp_path)
    with pytest.raises(SystemExit):
        mod.main(["--env-file", "absent.env"])
