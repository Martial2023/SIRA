from sira_whatsapp.config import EmergencyNumber
from sira_whatsapp.messages import (
    emergency_reply,
    fallback_reply,
    media_reply,
    numbers_inline,
    welcome_text,
)

SAMU = EmergencyNumber("SAMU-Bénin", "112")
POMPIERS = EmergencyNumber("Sapeurs-pompiers", "118")


def test_emergency_reply_with_numbers_and_link():
    r = emergency_reply("general", [SAMU], "https://app.test")
    assert "📞 SAMU-Bénin : *112*" in r and "https://app.test/app/annuaire" in r and "fictifs" in r


def test_emergency_reply_exact_without_numbers_or_link():
    assert emergency_reply("general", [], None) == (
        "⚠️ *Ce que vous décrivez peut être une urgence.*\n\n"
        "Appelez tout de suite les secours ou rendez-vous au service de santé le plus proche. N'attendez pas.\n\n"
        "Je ne peux pas évaluer votre situation : seuls les secours ou un professionnel de santé le peuvent."
    )


def test_suicide_reply_lists_numbers():
    r = emergency_reply("suicide", [SAMU, POMPIERS], "https://app.test")
    assert r.startswith("💜 *Merci de m'avoir écrit.") and "📞 Sapeurs-pompiers : *118*" in r
    assert "seul(e)" in r and "http" not in r


def test_numbers_inline():
    assert numbers_inline([SAMU, POMPIERS]) == "SAMU-Bénin 112, Sapeurs-pompiers 118"


def test_fallback_mentions_numbers():
    assert "appelez les secours (SAMU-Bénin 112)" in fallback_reply([SAMU])


def test_fallback_without_numbers():
    assert "Si c'est une urgence, contactez les secours ou rendez-vous" in fallback_reply([])


def test_media_reply():
    r = media_reply([SAMU])
    assert r.startswith("Pour l'instant, je ne peux lire que les messages écrits") and "SAMU-Bénin 112" in r


def test_welcome_text():
    t = welcome_text()
    assert t.startswith("Bonjour, je suis *Sira*") and "_Je ne remplace pas un médecin" in t


def test_no_trailing_whitespace_and_no_diagnosis_claims():
    texts = [
        welcome_text(),
        fallback_reply([]),
        media_reply([]),
        emergency_reply("general", [], None),
        emergency_reply("suicide", [], None),
    ]
    for txt in texts:
        assert txt == txt.rstrip()
        assert "diagnostic" not in txt.replace("ne pose pas de diagnostic", "")
