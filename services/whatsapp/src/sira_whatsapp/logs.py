"""Journalisation minimale : jamais de texte, de numéro, de nom, de référence ni de secret."""

import logging

logger = logging.getLogger("sira_whatsapp")

_ALLOWED = frozenset({"result", "duration_ms", "kind", "request_id"})


def log_event(event: str, **fields) -> None:
    unknown = set(fields) - _ALLOWED
    if unknown:
        raise ValueError(f"champs de log non autorisés : {sorted(unknown)}")
    details = " ".join(f"{k}={fields[k]}" for k in sorted(fields))
    logger.info("event=%s %s", event, details)
