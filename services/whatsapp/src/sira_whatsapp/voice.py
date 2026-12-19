"""Notes vocales : langue choisie, texte à prononcer et voix féminine française de Sira."""

import asyncio
import base64
import io
import re
import wave
from typing import Literal

from sira_whatsapp.text import normalize

VoiceLanguage = Literal["fr", "en", "fon", "ewe"]
MAX_NOTE_SECONDS = 120
MAX_SPOKEN_CHARS = 900

_LANGUAGES: dict[str, VoiceLanguage] = {
    "fon": "fon", "fongbe": "fon", "f ngbe": "fon",  # « fɔngbè » une fois normalisé
    "ewe": "ewe", "eve": "ewe", "francais": "fr", "anglais": "en", "english": "en",
}
_CHOICE = re.compile(
    r"(?:(?:je (?:parle|prefere|veux(?: parler)?|voudrais(?: parler)?)|(?:on )?parle(?:r|z)?(?: moi)?|"
    r"repond(?:s|ez)(?: moi)?|langue) )?(?:en |le |l )?"
    rf"({'|'.join(_LANGUAGES)})(?: (?:stp|svp|merci|s il (?:te|vous) plait))?"
)


def voice_language(text: str) -> VoiceLanguage | None:
    """Langue demandée en toutes lettres (« je parle fon »), si le message ne dit que cela."""
    match = _CHOICE.fullmatch(normalize(text))
    return _LANGUAGES[match[1]] if match else None


def speakable(text: str) -> str:
    """Texte prêt à être prononcé : sans lien, emoji ni mise en forme, coupé à la fin d'une phrase."""
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"[*_~`#]|[^\w\s.,;:!?'’()«»%/°\-–—…+&]", "", text)
    lines = [re.sub(r"\s+", " ", line).strip(" -") for line in text.splitlines()]
    result = " ".join(line if line[-1] in ".!?:;,…" else line + "." for line in lines if line).strip()
    if text.strip() and not text.rstrip().endswith((".", "!", "?", "…")) and result.endswith("."):
        result = result[:-1]
    if len(result) <= MAX_SPOKEN_CHARS:
        return result
    cut = result[:MAX_SPOKEN_CHARS]
    end = max(cut.rfind(c) for c in ".!?")
    return cut[: end + 1] if end > 0 else cut


class FrenchVoice:
    """Synthèse locale (Piper) : rien n'est envoyé à un service tiers. Modèle chargé au premier usage."""

    def __init__(self, model_path: str):
        self._path = model_path
        self._voice = None
        self._lock = asyncio.Lock()

    def _synthesize(self, text: str) -> str:
        if self._voice is None:
            import onnxruntime
            from piper_tts import PiperVoice

            onnxruntime.disable_telemetry_events()
            self._voice = PiperVoice.load(self._path)
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav:
            self._voice.synthesize_wav(text, wav)
        return base64.b64encode(buffer.getvalue()).decode()

    async def __call__(self, text: str) -> str:
        async with self._lock:
            return await asyncio.to_thread(self._synthesize, text)
