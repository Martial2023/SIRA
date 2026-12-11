from fastapi.testclient import TestClient

from sira_whatsapp.app import create_app
from tests.helpers import make_settings


def test_health():
    with TestClient(create_app(make_settings())) as client:
        assert client.get("/health").json() == {"status": "ok"}
