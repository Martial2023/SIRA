"""Normalisation du texte des messages, partagée par toutes les règles."""

import re
import unicodedata

_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_GREETINGS = frozenset({"bonjour", "bonsoir", "salut", "slt", "bjr", "hello", "coucou", "hey", "cc", "sira", "yo"})


def normalize(text: str) -> str:
    """Minuscules, sans accents ni ponctuation, espaces simples."""
    text = text.lower().replace("’", "'").replace("`", "'")
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return _NON_ALNUM.sub(" ", text).strip()


def is_greeting_only(text: str) -> bool:
    words = normalize(text).split()
    return bool(words) and all(w in _GREETINGS for w in words)
