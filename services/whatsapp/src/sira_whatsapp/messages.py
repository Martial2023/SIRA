"""Réponses fixes envoyées par le service (jamais générées)."""

from sira_whatsapp.config import EmergencyNumber
from sira_whatsapp.emergency import EmergencyKind


def numbers_inline(numbers: list[EmergencyNumber]) -> str:
    return ", ".join(f"{n.label} {n.number}" for n in numbers)


def _numbers_block(numbers: list[EmergencyNumber]) -> str:
    if not numbers:
        return ""
    return "".join(f"📞 {n.label} : *{n.number}*\n" for n in numbers) + "\n"


def _call_help(numbers: list[EmergencyNumber]) -> str:
    return f"appelez les secours ({numbers_inline(numbers)})" if numbers else "contactez les secours"


def emergency_reply(kind: EmergencyKind, numbers: list[EmergencyNumber], app_url: str | None) -> str:
    if kind == "suicide":
        text = (
            "💜 *Merci de m'avoir écrit. Ce que vous ressentez compte.*\n\n"
            "Si vous pensez à vous faire du mal, ne restez pas seul(e) : appelez maintenant les secours "
            "ou rejoignez une personne de confiance.\n\n"
            f"{_numbers_block(numbers)}"
            "Vous pouvez aussi vous rendre au service de santé le plus proche. "
            "Vous n'avez pas à traverser cela seul(e)."
        )
    else:
        directory = f"\nLieux de santé (exemples fictifs pour l'instant) : {app_url}/app/annuaire" if app_url else ""
        text = (
            "⚠️ *Ce que vous décrivez peut être une urgence.*\n\n"
            "Appelez tout de suite les secours ou rendez-vous au service de santé le plus proche. N'attendez pas.\n\n"
            f"{_numbers_block(numbers)}"
            "Je ne peux pas évaluer votre situation : seuls les secours ou un professionnel de santé le peuvent."
            f"{directory}"
        )
    return text.rstrip()


def welcome_text() -> str:
    return (
        "Bonjour, je suis *Sira*, l'assistante santé de Care4All 👋\n"
        "Je peux vous informer sur la prévention et vous aider à trouver une campagne de santé "
        "ou un lieu de santé près de chez vous.\n"
        "_Je ne remplace pas un médecin et je ne pose pas de diagnostic._\n\n"
        "Posez-moi votre question, par exemple : « Où donner mon sang à Cotonou ? »"
    )


def thinking_text() -> str:
    return "Sira réfléchit… 💭 La réponse peut prendre une à deux minutes."


def fallback_reply(numbers: list[EmergencyNumber]) -> str:
    return (
        "Désolée, je n'arrive pas à répondre pour le moment. Réessayez dans quelques minutes.\n"
        f"Si c'est une urgence, {_call_help(numbers)} ou rendez-vous au service de santé le plus proche."
    )


def media_reply(numbers: list[EmergencyNumber]) -> str:
    return (
        "Pour l'instant, je ne peux lire que les messages écrits ✍️. Pouvez-vous m'écrire votre question ?\n"
        f"En cas d'urgence, {_call_help(numbers)} ou rendez-vous au service de santé le plus proche."
    )
