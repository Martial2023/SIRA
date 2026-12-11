"""Transforme une réponse de Sira en un seul message WhatsApp."""

import re

from sira_whatsapp.contract import BrainResponse, OutMessage

MAX_CHARS = 4000
MAX_CARDS = 3
_SAFE_PATH = re.compile(r"^/(?!/)[^\s\\\x00-\x1f]*$")


def safe_link(app_url: str | None, path: str | None) -> str | None:
    if not app_url or not path or not _SAFE_PATH.match(path):
        return None
    return app_url + path


def has_safety_notice(resp: BrainResponse) -> bool:
    return any(m.type == "safety_notice" for m in resp.messages)


def _render_one(msg: OutMessage, app_url: str | None) -> str | None:
    if msg.type == "text":
        body = msg.content
    elif msg.type == "cards":
        lines = []
        for card in msg.content[:MAX_CARDS]:
            line = f"• *{card.title}*" + (f" — {card.details}" if card.details else "")
            link = safe_link(app_url, card.path)
            lines.append(line + (f"\n{link}" if link else ""))
        body = "\n".join(lines)
    elif msg.type == "action_proposal":
        link = safe_link(app_url, msg.path)
        if not link:
            return None  # rien ne se confirme sur WhatsApp
        body = f"{msg.content}\nPour confirmer, ouvrez Care4All : {link}"
    else:
        return None  # type inconnu, ou safety_notice traité par l'appelant
    if msg.sources:
        body += "\n_Sources : " + " ; ".join(msg.sources) + "_"
    return body


def render(resp: BrainResponse, app_url: str | None) -> str | None:
    parts = [p for p in (_render_one(m, app_url) for m in resp.messages) if p]
    if not parts:
        return None
    text = "\n\n".join(parts)
    if len(text) > MAX_CHARS:
        text = text[: MAX_CHARS - 1] + "…"
    return text
