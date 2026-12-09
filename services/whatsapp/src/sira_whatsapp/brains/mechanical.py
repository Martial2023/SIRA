"""Réponses mécaniques : règles de mots-clés sur les données de démonstration.

Respecte le même format que le service d'intelligence ; ne renvoie jamais de safety_notice
(les urgences sont traitées avant, par le filtre déterministe).
"""

from collections import OrderedDict
from collections.abc import Callable
from datetime import date
from uuid import uuid4

from sira_whatsapp.catalog import Activity, Catalog, DirectoryEntry, has_keyword
from sira_whatsapp.contract import BrainRequest, BrainResponse, Card, OutMessage
from sira_whatsapp.text import is_greeting_only, normalize

ANNUAIRE, CAMPAGNES, CONSEILS, AIDE = "/app/annuaire", "/app/campagnes", "/app/sante-conseils", "/app/aide"
FICTIF = "exemple fictif"
MAX_PENDING = 10_000

MEDICAL_ADVICE = ["diagnosti", "quel medicament", "posologie", "dosage", "ordonnance", "quel traitement",
                  "combien de (comprimes|cachets)"]
VIOLENCE = ["violence", "viol", "frappe", "harcel", "sextorsion", "chantage", "agress", "abus"]
ACTIVITIES = ["campagne", "depistage", "vaccin", "collecte", "activite", "atelier", "live",
              "donner (mon|du) sang", "ou donner"]
DIRECTORY: list[tuple[str, list[str]]] = [
    ("structure", ["centre de sante", "hopital", "clinique", "structure", "dispensaire"]),
    ("professionnel", ["medecin", "docteur", "sage femme", "infirmi", "specialiste"]),
    ("ong", [r"\bong\b", "association"]),
]
CAPABILITIES = ["que sais tu faire", "tu fais quoi", "tu peux faire quoi", "aide moi", "comment ca marche"]
# Mots tolérés autour d'une ville donnée seule (« à Cotonou », « je suis à Parakou svp »).
_FILLERS = {"a", "au", "en", "sur", "dans", "je", "j", "suis", "ville", "de", "la", "le", "svp", "stp", "merci", "c", "est"}


def _text(content: str) -> OutMessage:
    return OutMessage(type="text", content=content)


def _cards(cards: list[Card], sources: list[str] | None = None) -> OutMessage:
    return OutMessage(type="cards", content=cards, sources=sources or [])


class MechanicalBrain:
    def __init__(self, catalog: Catalog, today: Callable[[], date]):
        self._catalog = catalog
        self._today = today
        self._pending: OrderedDict[str, str] = OrderedDict()  # conversation_id → catégorie d'annuaire attendue

    async def reply(self, req: BrainRequest) -> BrainResponse:
        cid = req.conversation_id or uuid4().hex
        messages = self._answer(cid, normalize(req.message.content))
        return BrainResponse(conversation_id=cid, messages=messages)

    def _answer(self, cid: str, norm: str) -> list[OutMessage]:
        cat = self._catalog
        if has_keyword(norm, MEDICAL_ADVICE):
            return [_text(
                "Je ne peux pas poser de diagnostic, ni conseiller un médicament, un traitement ou un dosage. "
                "Pour votre situation, le mieux est de consulter un professionnel de santé "
                "(médecin, sage-femme, infirmier ou pharmacien).\n"
                "Je peux en revanche vous aider à trouver un lieu de santé : dites-moi dans quelle ville vous êtes."
            )]
        if has_keyword(norm, VIOLENCE):
            return [
                _text("Merci de m'en parler. Vous n'êtes pas responsable de ce qui vous arrive.\n"
                      "Care4All propose un espace discret avec des informations et des contacts d'aide.\n"
                      "En cas de danger immédiat, contactez les secours."),
                _cards([Card(title="Aide & protection", details="Espace discret de Care4All", path=AIDE)]),
            ]
        city = cat.find_city(norm)
        if has_keyword(norm, ACTIVITIES):
            return self._activities(city)
        category = next((c for c, kws in DIRECTORY if has_keyword(norm, kws)), None)
        if category:
            if city:
                self._pending.pop(cid, None)
                return self._directory(category, city)
            self._remember(cid, category)
            return [_text("Dans quelle ville cherchez-vous ? Par exemple : Cotonou, Porto-Novo ou Parakou.")]
        if city and cid in self._pending and self._only_city(norm, city):
            return self._directory(self._pending.pop(cid), city)
        topic = cat.find_topic(norm)
        if topic:
            return [
                _text(f"*{topic.title}* : {topic.subtitle}.\n"
                      "Vous trouverez des fiches simples sur ce sujet dans Santé & conseils."),
                _cards([Card(title="Santé & conseils", details=topic.title, path=CONSEILS)]),
            ]
        if has_keyword(norm, CAPABILITIES):
            return [_text(
                "Je peux vous informer sur la prévention et la santé, et vous aider à trouver une campagne "
                "de santé ou un lieu de santé. Par exemple :\n"
                "• « Où donner mon sang à Cotonou ? »\n"
                "• « Je cherche un médecin à Porto-Novo »\n"
                "• « Comment gérer le stress ? »"
            )]
        if has_keyword(norm, ["merci"]):
            return [_text("Avec plaisir ! Posez-moi votre question quand vous voulez.")]
        if is_greeting_only(norm):
            return [_text("Bonjour ! Comment puis-je vous aider ?")]
        return [_text(
            "Je n'ai pas bien compris. Pouvez-vous reformuler ? Par exemple :\n"
            "• « Je cherche un centre de santé à Cotonou »\n"
            "• « Y a-t-il un dépistage à Abomey-Calavi ? »"
        )]

    def _activities(self, city: str | None) -> list[OutMessage]:
        found = self._catalog.upcoming(self._today(), city)
        where = f" à {city}" if city else ""
        if not found:
            return [
                _text(f"Je n'ai trouvé aucune activité à venir{where} pour le moment."),
                _cards([Card(title="Voir les campagnes", details="Toutes les campagnes et activités", path=CAMPAGNES)]),
            ]
        return [
            _text(f"Voici les prochaines activités{where} :"),
            _cards([self._activity_card(a) for a in found], ["Campagnes Care4All (démo)"]),
        ]

    @staticmethod
    def _activity_card(a: Activity) -> Card:
        when = a.date.strftime("%d/%m")
        return Card(title=a.title, details=f"{a.type_label} · {a.city} · {when} {a.time_label} · {FICTIF}", path=CAMPAGNES)

    def _directory(self, category: str, city: str) -> list[OutMessage]:
        found = self._catalog.directory(category, city)
        if not found:
            return [
                _text(f"Je n'ai trouvé aucune fiche pour {city} pour le moment."),
                _cards([Card(title="Voir l'annuaire", details="Tous les lieux et acteurs référencés", path=ANNUAIRE)]),
            ]
        return [
            _text(f"Voici ce que j'ai trouvé à {city} :"),
            _cards([self._entry_card(e) for e in found], ["Annuaire Care4All (démo)"]),
        ]

    @staticmethod
    def _entry_card(e: DirectoryEntry) -> Card:
        return Card(title=e.name, details=f"{e.kind} · {e.city} · {FICTIF}", path=ANNUAIRE)

    def _remember(self, cid: str, category: str) -> None:
        self._pending[cid] = category
        self._pending.move_to_end(cid)
        while len(self._pending) > MAX_PENDING:
            self._pending.popitem(last=False)

    def _only_city(self, norm: str, city: str) -> bool:
        rest = self._catalog.city_pattern(city).sub(" ", norm).split()
        return all(w in _FILLERS for w in rest)

