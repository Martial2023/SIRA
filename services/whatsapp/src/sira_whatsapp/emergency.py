"""Filtre d'urgence déterministe, exécuté avant toute source de réponse."""

import json
import re
from functools import lru_cache
from importlib.resources import files
from typing import Literal

from sira_whatsapp.text import normalize

EmergencyKind = Literal["general", "suicide"]


@lru_cache(maxsize=1)
def _patterns() -> tuple[tuple[EmergencyKind, tuple[re.Pattern[str], ...]], ...]:
    data = json.loads((files("sira_whatsapp") / "data" / "emergency_patterns.json").read_text(encoding="utf-8"))
    # Les idées suicidaires sont testées en premier : elles ont une réponse adaptée.
    return tuple((kind, tuple(re.compile(p) for p in data[kind])) for kind in ("suicide", "general"))


def detect_emergency(text: str) -> EmergencyKind | None:
    norm = normalize(text)
    for kind, patterns in _patterns():
        if any(p.search(norm) for p in patterns):
            return kind
    return None
