"""Application FastAPI : santé du service et webhook Evolution."""

from fastapi import FastAPI

from sira_whatsapp.config import Settings

# Aucune mesure OpenTelemetry de FastAPI : rien ne doit décrire les requêtes reçues.
_NO_TELEMETRY = {"tracing": False, "metrics": False, "logs": False}


def create_app(settings: Settings, **deps) -> FastAPI:
    settings.require_server_secrets()
    settings.numbers()  # échoue au démarrage si EMERGENCY_NUMBERS est mal formé

    app = FastAPI(title="Sira WhatsApp", docs_url=None, redoc_url=None, openapi_url=None, telemetry=_NO_TELEMETRY)

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
