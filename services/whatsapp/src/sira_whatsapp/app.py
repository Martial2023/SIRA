"""Application FastAPI : santé du service et webhook Evolution."""

import asyncio
import hmac
from contextlib import asynccontextmanager
from datetime import datetime
from zoneinfo import ZoneInfo

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from sira_whatsapp.brains.base import Brain
from sira_whatsapp.brains.http import HttpBrain
from sira_whatsapp.brains.sira_api import SiraApiBrain
from sira_whatsapp.brains.mechanical import MechanicalBrain
from sira_whatsapp.catalog import Catalog
from sira_whatsapp.config import Settings
from sira_whatsapp.evolution import EvolutionClient, IncomingMessage, parse_webhook
from sira_whatsapp.logs import log_event
from sira_whatsapp.pipeline import Pipeline, Sender
from sira_whatsapp.voice import FrenchVoice

# Aucune mesure OpenTelemetry de FastAPI : rien ne doit décrire les requêtes reçues.
_NO_TELEMETRY = {"tracing": False, "metrics": False, "logs": False}
_TZ = ZoneInfo("Africa/Porto-Novo")
_SHUTDOWN_GRACE_SECONDS = 25


def today_in_benin():
    return datetime.now(_TZ).date()


def build_brain(settings: Settings, client: httpx.AsyncClient) -> Brain:
    if settings.sira_brain_url and settings.sira_brain_format == "care4all-10.3":
        return HttpBrain(settings.sira_brain_url, settings.sira_brain_api_key, client, settings.sira_brain_timeout)
    if settings.sira_brain_url:
        return SiraApiBrain(settings.sira_brain_url, settings.sira_brain_api_key, client, settings.sira_brain_timeout)
    return MechanicalBrain(Catalog.load(), today_in_benin)


def create_app(settings: Settings, *, brain: Brain | None = None, sender: Sender | None = None) -> FastAPI:
    settings.require_server_secrets()
    client = httpx.AsyncClient()
    brain = brain or build_brain(settings, client)
    sender = sender or EvolutionClient(
        settings.evolution_api_url, settings.evolution_api_key, settings.evolution_instance, client
    )
    speak = FrenchVoice(settings.sira_voice_model) if settings.sira_voice_model else None
    pipeline = Pipeline(settings, brain, sender, speak=speak)
    tasks: set[asyncio.Task] = set()
    expected_secret = settings.webhook_secret.get_secret_value().encode()

    async def process(msg: IncomingMessage) -> None:
        try:
            await pipeline.handle(msg)
        except Exception as exc:  # jamais de contenu dans les logs, seulement le type d'erreur
            log_event("error", kind=type(exc).__name__)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        kind = {HttpBrain: "http", SiraApiBrain: "sira-api"}.get(type(brain), "mechanical")
        log_event("startup", kind=kind)
        yield
        if tasks:  # laisser finir les réponses en cours avant l'arrêt
            await asyncio.wait(tasks, timeout=_SHUTDOWN_GRACE_SECONDS)
        await client.aclose()

    app = FastAPI(
        title="Sira WhatsApp", docs_url=None, redoc_url=None, openapi_url=None,
        telemetry=_NO_TELEMETRY, lifespan=lifespan,
    )
    app.state.brain = brain

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/webhooks/evolution")
    async def webhook(request: Request) -> JSONResponse:
        given = request.headers.get("x-webhook-secret", "").encode()
        if not hmac.compare_digest(given, expected_secret):
            return JSONResponse({"status": "unauthorized"}, status_code=401)
        try:
            payload = await request.json()
        except ValueError:
            return JSONResponse({"status": "invalid_json"}, status_code=422)
        msg = parse_webhook(payload, settings.evolution_instance)
        if msg is None:
            return JSONResponse({"status": "ignored"})
        task = asyncio.create_task(process(msg))
        tasks.add(task)
        task.add_done_callback(tasks.discard)
        return JSONResponse({"status": "accepted"})

    return app
