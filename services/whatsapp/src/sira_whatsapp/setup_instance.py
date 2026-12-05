"""Crée l'instance Evolution, configure le webhook et enregistre le QR code à scanner.

Usage (depuis services/whatsapp, Evolution lancé) : `uv run python -m sira_whatsapp.setup_instance`
N'affiche jamais de clé ni de secret.
"""

import asyncio
import base64
import os
import sys
from pathlib import Path

import httpx

from sira_whatsapp.config import Settings

# Adresse du service vue depuis le conteneur Evolution (réseau Docker Compose).
WEBHOOK_URL = "http://whatsapp:8000/webhooks/evolution"


async def setup(settings: Settings, host_url: str, client: httpx.AsyncClient, qr_dir: Path,
                webhook_url: str = WEBHOOK_URL) -> Path | None:
    base = host_url.rstrip("/")
    instance = settings.evolution_instance
    headers = {"apikey": settings.evolution_api_key.get_secret_value()}

    created = await client.post(f"{base}/instance/create", headers=headers, json={
        "instanceName": instance, "integration": "WHATSAPP-BAILEYS", "qrcode": True})
    if created.status_code in (403, 409):
        print(f"Instance « {instance} » : déjà existante, on la réutilise.")
    elif created.status_code >= 400:
        raise SystemExit(f"Création de l'instance refusée par Evolution (statut {created.status_code}). "
                         "Vérifiez EVOLUTION_API_KEY et que Evolution est démarré.")
    else:
        print(f"Instance « {instance} » créée.")

    hooked = await client.post(f"{base}/webhook/set/{instance}", headers=headers, json={"webhook": {
        "enabled": True,
        "url": webhook_url,
        "headers": {"X-Webhook-Secret": settings.webhook_secret.get_secret_value()},
        "byEvents": False,
        "base64": False,
        "events": ["MESSAGES_UPSERT"],
    }})
    if hooked.status_code >= 400:
        raise SystemExit(f"Configuration du webhook refusée (statut {hooked.status_code}).")
    print(f"Webhook configuré vers {webhook_url}.")

    connect = await client.get(f"{base}/instance/connect/{instance}", headers=headers)
    data = connect.json() if connect.status_code < 400 else {}
    qr = data.get("base64") if isinstance(data, dict) else None
    if not qr:
        state = (data.get("instance") or {}).get("state") if isinstance(data, dict) else None
        if state == "open":
            print("L'instance est déjà connectée à WhatsApp : rien à scanner.")
        else:
            print("Pas de QR code disponible pour le moment : relancez cette commande dans quelques secondes.")
        return None
    qr_dir.mkdir(parents=True, exist_ok=True)
    path = qr_dir / "qrcode.png"
    path.write_bytes(base64.b64decode(qr.split(",", 1)[-1]))
    print(f"QR code enregistré dans {path} : dans WhatsApp (numéro dédié), ouvrez "
          "« Appareils connectés » > « Connecter un appareil » et scannez-le. Il expire vite : relancez si besoin.")
    return path


def main() -> None:
    settings = Settings()
    if not settings.evolution_api_key.get_secret_value() or not settings.webhook_secret.get_secret_value():
        sys.exit("EVOLUTION_API_KEY et WEBHOOK_SECRET doivent être renseignés dans .env.")
    host_url = os.environ.get("EVOLUTION_HOST_URL", "http://localhost:8080")
    webhook_url = os.environ.get("SIRA_WEBHOOK_URL", WEBHOOK_URL)

    async def run() -> None:
        async with httpx.AsyncClient(timeout=30) as client:
            await setup(settings, host_url, client, Path("qrcode"), webhook_url)

    asyncio.run(run())


if __name__ == "__main__":
    main()
