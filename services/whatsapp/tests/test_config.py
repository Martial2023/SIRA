import pytest

from sira_whatsapp.config import ConfigError, EmergencyNumber, Settings


def test_numbers_parsed():
    s = Settings(_env_file=None, emergency_numbers="SAMU-Bénin:112, Sapeurs-pompiers:118")
    assert s.numbers() == [EmergencyNumber("SAMU-Bénin", "112"), EmergencyNumber("Sapeurs-pompiers", "118")]


def test_numbers_empty():
    assert Settings(_env_file=None, emergency_numbers="").numbers() == []


def test_numbers_malformed():
    with pytest.raises(ValueError):
        Settings(_env_file=None, emergency_numbers="SAMU112").numbers()


def test_app_url_trailing_slash_removed():
    assert Settings(_env_file=None, sira_app_url="http://localhost:5173/").sira_app_url == "http://localhost:5173"


def test_empty_app_url_is_none():
    assert Settings(_env_file=None, sira_app_url="").sira_app_url is None


def test_missing_server_secrets_named():
    with pytest.raises(ConfigError) as e:
        Settings(_env_file=None, evolution_api_url="http://x").require_server_secrets()
    for name in ["EVOLUTION_API_KEY", "WEBHOOK_SECRET", "CONVERSATION_SECRET"]:
        assert name in str(e.value)
    assert "EVOLUTION_API_URL" not in str(e.value)


@pytest.mark.parametrize("bad", ["# vide = réponses mécaniques", "brain:8000/v1", "ftp://brain"])
def test_invalid_brain_url_refused(bad):
    with pytest.raises(ValueError):
        Settings(_env_file=None, sira_brain_url=bad)


def test_valid_brain_url_kept():
    assert Settings(_env_file=None, sira_brain_url="https://brain.test/v1/chat").sira_brain_url == "https://brain.test/v1/chat"


def test_brain_format_and_timeout_defaults():
    s = Settings(_env_file=None)
    assert s.sira_brain_format == "sira-v1" and s.sira_brain_timeout == 180.0


def test_brain_format_validated():
    with pytest.raises(ValueError):
        Settings(_env_file=None, sira_brain_format="autre")
