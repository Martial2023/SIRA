from datetime import date
from importlib.resources import files

from sira_whatsapp.text import normalize

TODAY = date(2026, 12, 5)


def test_past_activity_excluded(cat):  # act-1 = 2026-12-04
    assert "act-1" not in [a.id for a in cat.upcoming(TODAY, None, limit=10)]


def test_upcoming_sorted_and_limited(cat):
    ids = [a.id for a in cat.upcoming(TODAY, None)]
    assert ids == ["act-2", "act-3", "act-4"]


def test_online_only_without_city(cat):
    assert [a.city for a in cat.upcoming(TODAY, "Parakou")] == ["Parakou"]
    assert any(a.city.startswith("En ligne") for a in cat.upcoming(TODAY, None, limit=10))
    assert cat.upcoming(TODAY, "Cotonou") == []  # act-1 est passée


def test_directory_by_city_and_category(cat):
    assert [e.name for e in cat.directory("structure", "Cotonou")] == ["Centre Santé Jeunes Akpakpa"]
    assert cat.directory("structure", "Porto-Novo") == []
    assert [e.category for e in cat.directory(None, "Porto-Novo")] == ["professionnel"]


def test_city_found(cat):
    assert cat.find_city(normalize("à Abomey-Calavi svp")) == "Abomey-Calavi"
    assert cat.find_city(normalize("PORTO NOVO")) == "Porto-Novo"
    assert cat.find_city(normalize("Lokossa")) == "Lokossa"
    assert cat.find_city(normalize("Paris")) is None


def test_topic_word_start(cat):
    assert cat.find_topic(normalize("c'est quoi le VIH ?")).id == "ist-vih"
    assert cat.find_topic(normalize("j'ai beaucoup d'anxiété")).id == "sante-mentale"
    assert cat.find_topic(normalize("est-ce que ça existe ?")) is None


def test_no_phone_and_no_demo_suffix_in_catalog():
    raw = (files("sira_whatsapp") / "data" / "catalog.json").read_text(encoding="utf-8")
    assert "phone" not in raw and "+229" not in raw
    assert "[Démo]" not in raw and "(Démo)" not in raw and "[Fictif]" not in raw
