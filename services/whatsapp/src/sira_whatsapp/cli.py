"""Discuter avec Sira dans le terminal, sans WhatsApp ni Evolution : `python -m sira_whatsapp.cli`.

Utilise exactement le même traitement que WhatsApp (urgence, accueil, réponses, affichage).
Quitter avec Ctrl-D ou /quitter.
"""

import asyncio
import sys
from collections.abc import Iterable
from typing import TextIO
from uuid import uuid4

import httpx
from pydantic import SecretStr

from sira_whatsapp.app import build_brain
from sira_whatsapp.config import Settings
from sira_whatsapp.evolution import IncomingMessage
from sira_whatsapp.pipeline import Pipeline

CLI_JID = "cli@s.whatsapp.net"


class PrintSender:
    def __init__(self, out: TextIO):
        self._out = out

    async def send_text(self, number: str, text: str) -> None:
        self._out.write(f"Sira > {text}\n\n")
        self._out.flush()


async def run_cli(lines: Iterable[str], out: TextIO, settings: Settings) -> None:
    if not settings.conversation_secret.get_secret_value():
        settings = settings.model_copy(update={"conversation_secret": SecretStr("cli")})
    async with httpx.AsyncClient() as client:
        pipeline = Pipeline(settings, build_brain(settings, client), PrintSender(out))
        for line in lines:
            line = line.strip()
            if line == "/quitter":
                break
            if line:
                await pipeline.handle(IncomingMessage(uuid4().hex, CLI_JID, "text", line, None))


def main() -> None:
    settings = Settings()
    mode = "service d'intelligence" if settings.sira_brain_url else "réponses mécaniques"
    print(f"Sira ({mode}). Écrivez votre message, /quitter pour sortir.\n")
    asyncio.run(run_cli(sys.stdin, sys.stdout, settings))


if __name__ == "__main__":
    main()
