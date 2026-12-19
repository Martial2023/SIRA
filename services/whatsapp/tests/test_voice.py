"""Notes vocales WhatsApp : écoute, réponse écrite et parlée, choix de la langue."""

import pytest

from sira_whatsapp.brains.base import BrainError, BrainNoSpeech, VoiceReply
from sira_whatsapp.contract import BrainResponse
from sira_whatsapp.evolution import IncomingMessage, SendError
from sira_whatsapp.messages import emergency_reply, fallback_reply, media_reply, no_speech_reply, welcome_text
from sira_whatsapp.pipeline import Pipeline
from sira_whatsapp.voice import speakable, voice_language
from tests.test_pipeline import JID, NUMBERS, NOW, SETTINGS, Clock, EchoBrain, FakeSender, msg

pytestmark = pytest.mark.anyio


class VoiceSender(FakeSender):
    def __init__(self, download_fails=False, audio_fails=False):
        super().__init__()
        self.audios, self.download_fails, self.audio_fails = [], download_fails, audio_fails

    async def download_audio(self, raw):
        if self.download_fails:
            raise SendError("échec")
        return b"son", "audio/ogg"

    async def send_audio(self, number, audio):
        if self.audio_fails:
            raise SendError("échec")
        self.audios.append((number, audio))


class VoiceBrain(EchoBrain):
    def __init__(self, transcript="où donner mon sang", audio=None, error=None, messages=None):
        super().__init__()
        self.voice, self.error = [], error
        self.answer = VoiceReply(BrainResponse.model_validate({"conversation_id": "c-v", "messages": messages or [
            {"type": "text", "content": "Au *CNTS*.", "sources": ["Fiche"]}]}), transcript, audio)

    async def reply_voice(self, req):
        self.voice.append(req)
        if self.error:
            raise self.error
        return self.answer


def note(id="v1", seconds=6):
    return IncomingMessage(id, JID, "audio", None, int(NOW), {"key": {}, "message": {}}, seconds)


def make(brain=None, sender=None, speak=True):
    brain, sender, spoken = brain or VoiceBrain(), sender or VoiceSender(), []

    async def tts(text):
        spoken.append(text)
        return "d2F2"

    return Pipeline(SETTINGS, brain, sender, clock=Clock(), speak=tts if speak else None), brain, sender, spoken


async def test_voice_note_gets_text_and_female_voice():
    p, brain, sender, spoken = make()
    out = await p.handle(note())
    assert out.startswith(welcome_text(voice=True)) and "J'ai compris : « où donner mon sang »" in out
    assert "Au *CNTS*.\n_Sources : Fiche_" in out and "« fon »" in out
    assert spoken == ["Au CNTS."] and sender.audios == [(JID, "d2F2")] and len(sender.sent) == 1
    assert (brain.voice[0].audio, brain.voice[0].mime_type, brain.voice[0].language) == (b"son", "audio/ogg", "fr")
    second = await p.handle(note("v2"))
    assert "« fon »" not in second and brain.voice[1].conversation_id == "c-v"


async def test_choose_fon_in_plain_words_then_sira_audio_is_used():
    p, brain, sender, spoken = make(VoiceBrain(audio="Zm9u"))
    assert "fon" in await p.handle(msg("Je parle fon"))
    assert brain.requests == []
    await p.handle(note())
    assert brain.voice[0].language == "fon" and sender.audios == [(JID, "Zm9u")] and spoken == []


async def test_emergency_in_voice_note_is_written_and_spoken():
    p, _, sender, spoken = make(VoiceBrain(transcript="mon père ne respire plus"))
    expected = emergency_reply("general", NUMBERS, "https://app.test")
    assert await p.handle(note()) == expected
    assert len(sender.audios) == 1 and "112" in spoken[0] and "http" not in spoken[0]


async def test_emergency_flagged_by_sira():
    p, *_ = make(VoiceBrain(messages=[{"type": "safety_notice", "content": "x"}]))
    assert await p.handle(note()) == emergency_reply("general", NUMBERS, "https://app.test")


@pytest.mark.parametrize("brain, sender, expected", [
    (VoiceBrain(error=BrainError("x")), None, fallback_reply(NUMBERS)),
    (VoiceBrain(error=RuntimeError("x")), None, fallback_reply(NUMBERS)),
    (VoiceBrain(error=BrainNoSpeech("x")), None, no_speech_reply(NUMBERS)),
    (None, VoiceSender(download_fails=True), no_speech_reply(NUMBERS)),
    (EchoBrain(), None, media_reply(NUMBERS)),
])
async def test_voice_failures_always_get_an_answer(brain, sender, expected):
    p, _, sender, _ = make(brain, sender)
    assert await p.handle(note()) == expected
    assert sender.audios == []


async def test_too_long_note_is_not_downloaded():
    p, brain, *_ = make()
    assert "2 minutes" in await p.handle(note(seconds=121)) and brain.voice == []


async def test_text_is_kept_when_speech_fails():
    p, *_ = make(sender=VoiceSender(audio_fails=True))
    assert "Au *CNTS*." in await p.handle(note())

    async def broken(_):
        raise RuntimeError("x")

    p = Pipeline(SETTINGS, VoiceBrain(), VoiceSender(), clock=Clock(), speak=broken)
    assert "Au *CNTS*." in await p.handle(note())


@pytest.mark.parametrize("text, lang", [
    ("fon", "fon"), ("Je parle fon", "fon"), ("en éwé s'il te plaît", "ewe"), ("Parle-moi en français", "fr"),
    ("fɔngbè", "fon"), ("english", "en"), ("je veux parler en ewe", "ewe"),
    ("où trouver un médecin qui parle fon", None), ("au fond du couloir", None), ("bonjour", None),
])
def test_voice_language(text, lang):
    assert voice_language(text) == lang


def test_speakable_removes_marks_links_and_emoji_and_is_bounded():
    assert speakable("*Gras* 📞 _fin_\n• voir https://x.test/a") == "Gras fin. voir"
    long = speakable("Une phrase utile. " * 200)
    assert len(long) <= 900 and long.endswith(".")
