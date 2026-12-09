"""Utilitaires partagés par les tests (jamais importés par le code du service)."""

from sira_whatsapp.config import Settings


def make_settings(**overrides) -> Settings:
    """Settings complets pour les tests, sans lire de fichier .env ni l'environnement."""
    values = {
        "evolution_api_url": "http://evolution.test",
        "evolution_api_key": "evo-key-test",
        "evolution_instance": "sira",
        "webhook_secret": "webhook-secret-test",
        "conversation_secret": "conversation-secret-test",
        "sira_app_url": "https://app.test",
        "emergency_numbers": "SAMU-Bénin:112,Sapeurs-pompiers:118",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)
