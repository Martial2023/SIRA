import socket

import pytest

import sira_whatsapp.__main__ as entry
from sira_whatsapp.config import Settings

SECRETS = {"EVOLUTION_API_URL": "http://evolution.test", "EVOLUTION_API_KEY": "k",
           "WEBHOOK_SECRET": "w", "CONVERSATION_SECRET": "c"}


class FakeServer:
    seen: dict = {}

    def __init__(self, config):
        FakeServer.seen = {"config": config}

    def run(self, sockets=None):
        FakeServer.seen["sockets"] = sockets
        for s in sockets or []:
            s.close()


@pytest.fixture
def started(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)  # pas de .env réel
    for k, v in SECRETS.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(entry.uvicorn, "Server", FakeServer)
    return FakeServer


def test_defaults_listen_on_localhost_8000(started, monkeypatch):
    monkeypatch.delenv("PORT", raising=False)
    monkeypatch.delenv("BIND_HOST", raising=False)
    monkeypatch.setattr(entry, "make_socket", lambda host, port: ("sock", host, port))
    monkeypatch.setattr(FakeServer, "run", lambda self, sockets=None: FakeServer.seen.update(sockets=sockets))
    entry.main()
    assert started.seen["sockets"] == [("sock", "127.0.0.1", 8000)]
    assert started.seen["config"].access_log is False


def test_port_and_host_from_environment(started, monkeypatch):
    monkeypatch.setenv("PORT", "9123")
    monkeypatch.setenv("BIND_HOST", "::")
    monkeypatch.setattr(entry, "make_socket", lambda host, port: ("sock", host, port))
    monkeypatch.setattr(FakeServer, "run", lambda self, sockets=None: FakeServer.seen.update(sockets=sockets))
    entry.main()
    assert started.seen["sockets"] == [("sock", "::", 9123)]


def test_invalid_port_refused():
    with pytest.raises(ValueError):
        Settings(_env_file=None, port=0)


@pytest.mark.skipif(not socket.has_dualstack_ipv6(), reason="pas d'IPv6 sur cette machine")
def test_ipv6_any_socket_also_accepts_ipv4():
    sock = entry.make_socket("::", 0)
    try:
        port = sock.getsockname()[1]
        sock.listen()
        with socket.create_connection(("127.0.0.1", port), timeout=2):
            pass
        with socket.create_connection(("::1", port), timeout=2):
            pass
    finally:
        sock.close()


def test_ipv4_socket():
    sock = entry.make_socket("127.0.0.1", 0)
    try:
        assert sock.family == socket.AF_INET
    finally:
        sock.close()
