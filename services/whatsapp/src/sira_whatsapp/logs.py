"""Journalisation minimale : jamais de texte, de numéro, de nom, de référence ni de secret."""

import logging

logger = logging.getLogger("sira_whatsapp")

_ALLOWED = frozenset({"result", "duration_ms", "kind", "request_id"})


def configure_logging() -> None:
    """Configure les logs du serveur. httpx/httpcore écriraient chaque URL appelée (jetons compris) : coupés."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    for name in ("httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)


def log_event(event: str, **fields) -> None:
    unknown = set(fields) - _ALLOWED
    if unknown:
        raise ValueError(f"champs de log non autorisés : {sorted(unknown)}")
    details = " ".join(f"{k}={fields[k]}" for k in sorted(fields))
    logger.info("event=%s %s", event, details)
