"""Crée l'instance Evolution, configure le webhook et enregistre le QR code à scanner.

Usage (depuis services/whatsapp, Evolution lancé) : `uv run python -m sira_whatsapp.setup_instance`
Pour une autre installation (Railway) : `uv run python -m sira_whatsapp.setup_instance --env-file .env.railway`
N'affiche jamais de clé ni de secret.
"""

import argparse
import asyncio
import base64
import sys
from pathlib import Path

import httpx

from sira_whatsapp.config import Settings

# Adresse du service vue depuis le conteneur Evolution (réseau Docker Compose).
WEBHOOK_URL = Settings.model_fields["sira_webhook_url"].default


async def setup(settings: Settings, client: httpx.AsyncClient, qr_dir: Path) -> Path | None:
    base = settings.evolution_host_url.rstrip("/")
    webhook_url = settings.sira_webhook_url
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


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Configure l'instance Evolution et récupère le QR code.")
    parser.add_argument("--env-file", default=".env", help="fichier de configuration à lire (défaut : .env)")
    env_file = Path(parser.parse_args(argv).env_file)
    if not env_file.is_file():
        sys.exit(f"Fichier introuvable : {env_file}")
    settings = Settings(_env_file=env_file)
    if not settings.evolution_api_key.get_secret_value() or not settings.webhook_secret.get_secret_value():
        sys.exit(f"EVOLUTION_API_KEY et WEBHOOK_SECRET doivent être renseignés dans {env_file}.")

    async def run() -> None:
        async with httpx.AsyncClient(timeout=30) as client:
            await setup(settings, client, Path("qrcode"))

    asyncio.run(run())


if __name__ == "__main__":
    main()
