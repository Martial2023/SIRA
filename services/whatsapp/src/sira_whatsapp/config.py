"""Configuration du service, lue dans `.env` et dans l'environnement."""

from dataclasses import dataclass
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class ConfigError(Exception):
    """Configuration incomplète pour démarrer le serveur."""


@dataclass(frozen=True)
class EmergencyNumber:
    label: str
    number: str


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    evolution_api_url: str = ""
    evolution_api_key: SecretStr = SecretStr("")
    evolution_instance: str = "sira"
    webhook_secret: SecretStr = SecretStr("")
    conversation_secret: SecretStr = SecretStr("")
    sira_brain_url: str | None = None
    sira_brain_api_key: SecretStr | None = None
    # « sira-v1 » : API de l'équipe IA (mode asynchrone, X-API-Key). « care4all-10.3 » : format du rapport §10.3.
    sira_brain_format: Literal["sira-v1", "care4all-10.3"] = "sira-v1"
    # Attente totale de la réponse, réveil des modèles compris (secondes).
    sira_brain_timeout: float = Field(default=180.0, gt=0, le=600)
    sira_app_url: str | None = None
    emergency_numbers: str = ""
    # Voix française des réponses aux notes vocales (modèle Piper). Fourni par l'image Docker ; vide = texte seul.
    sira_voice_model: str | None = None
    # Écoute du serveur. 127.0.0.1 par défaut (invisible du réseau local) ; l'image Docker met BIND_HOST=::
    # (IPv4 et IPv6, nécessaire sur le réseau privé de Railway). PORT est fourni par Railway.
    bind_host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)
    # Utilisés seulement par setup_instance (lancé depuis le Mac, hors Docker).
    evolution_host_url: str = "http://localhost:8080"
    sira_webhook_url: str = "http://whatsapp:8000/webhooks/evolution"

    @field_validator("sira_brain_url", "sira_app_url", "sira_voice_model", mode="before")
    @classmethod
    def _empty_to_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = str(value).strip()
        return value or None

    @field_validator("sira_brain_url")
    @classmethod
    def _brain_url_is_http(cls, value: str | None) -> str | None:
        if value and not value.startswith(("http://", "https://")):
            raise ValueError("SIRA_BRAIN_URL doit commencer par http:// ou https:// (ou rester vide)")
        return value

    @field_validator("sira_app_url")
    @classmethod
    def _strip_trailing_slash(cls, value: str | None) -> str | None:
        return value.rstrip("/") or None if value else None

    @field_validator("sira_brain_api_key", mode="before")
    @classmethod
    def _empty_key_to_none(cls, value):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        return value

    def numbers(self) -> list[EmergencyNumber]:
        """Analyse `"Libellé:numéro,Libellé:numéro"`. Lève ValueError si un élément est mal formé."""
        result: list[EmergencyNumber] = []
        for item in self.emergency_numbers.split(","):
            item = item.strip()
            if not item:
                continue
            label, sep, number = item.rpartition(":")
            label, number = label.strip(), number.strip()
            if not sep or not label or not number:
                raise ValueError("EMERGENCY_NUMBERS mal formé : attendu « Libellé:numéro,Libellé:numéro »")
            result.append(EmergencyNumber(label, number))
        return result

    def require_server_secrets(self) -> None:
        missing = [
            name
            for name, value in [
                ("EVOLUTION_API_URL", self.evolution_api_url),
                ("EVOLUTION_API_KEY", self.evolution_api_key.get_secret_value()),
                ("WEBHOOK_SECRET", self.webhook_secret.get_secret_value()),
                ("CONVERSATION_SECRET", self.conversation_secret.get_secret_value()),
            ]
            if not value.strip()
        ]
        if missing:
            raise ConfigError("Variables obligatoires manquantes : " + ", ".join(missing))
