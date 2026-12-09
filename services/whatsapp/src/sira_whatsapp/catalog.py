"""Données de démonstration (copie de l'app web) et recherches simples."""

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from importlib.resources import files
from typing import Literal

from sira_whatsapp.text import normalize

Category = Literal["structure", "professionnel", "ong"]
_REGEX_CHARS = re.compile(r"[\\()|\[\]?*+]")


@lru_cache(maxsize=512)
def _keyword_pattern(keyword: str) -> re.Pattern[str]:
    # Un mot-clé simple doit apparaître au début d'un mot ; un motif explicite est pris tel quel.
    return re.compile(keyword if _REGEX_CHARS.search(keyword) else r"\b" + re.escape(keyword))


def has_keyword(norm: str, keywords: Iterable[str]) -> bool:
    return any(_keyword_pattern(k).search(norm) for k in keywords)


@dataclass(frozen=True)
class Activity:
    id: str
    type_label: str
    title: str
    organizer: str
    city: str
    venue: str
    date: date
    time_label: str

    @property
    def online(self) -> bool:
        return self.city.startswith("En ligne")


@dataclass(frozen=True)
class Topic:
    id: str
    title: str
    subtitle: str
    keywords: tuple[str, ...]


@dataclass(frozen=True)
class DirectoryEntry:
    name: str
    kind: str
    category: Category
    city: str


class Catalog:
    def __init__(self, activities: list[Activity], topics: list[Topic], directory: list[DirectoryEntry], cities: list[str]):
        self.activities = sorted(activities, key=lambda a: a.date)
        self.topics = topics
        self.entries = directory
        self._cities = [(c, re.compile(r"\b" + re.escape(normalize(c)) + r"\b")) for c in cities]

    @classmethod
    def load(cls) -> "Catalog":
        return _load()

    def upcoming(self, today: date, city: str | None, limit: int = 3) -> list[Activity]:
        found = [a for a in self.activities if a.date >= today and (city is None or a.city == city)]
        return found[:limit]

    def directory(self, category: str | None, city: str, limit: int = 3) -> list[DirectoryEntry]:
        found = [e for e in self.entries if e.city == city and (category is None or e.category == category)]
        return found[:limit]

    def find_topic(self, norm: str) -> Topic | None:
        return next((t for t in self.topics if t.keywords and has_keyword(norm, t.keywords)), None)

    def find_city(self, norm: str) -> str | None:
        return next((name for name, pattern in self._cities if pattern.search(norm)), None)

    def city_pattern(self, city: str) -> re.Pattern[str]:
        return next(p for name, p in self._cities if name == city)


@lru_cache(maxsize=1)
def _load() -> Catalog:
    data = json.loads((files("sira_whatsapp") / "data" / "catalog.json").read_text(encoding="utf-8"))
    activities = [Activity(**{**a, "date": date.fromisoformat(a["date"])}) for a in data["activities"]]
    topics = [Topic(**{**t, "keywords": tuple(t["keywords"])}) for t in data["topics"]]
    directory = [DirectoryEntry(**e) for e in data["directory"]]
    return Catalog(activities, topics, directory, data["cities"])
