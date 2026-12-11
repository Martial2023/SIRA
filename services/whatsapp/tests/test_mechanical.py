import pytest

from sira_whatsapp.contract import BrainRequest, InMessage

pytestmark = pytest.mark.anyio

ALLOWED = {"/app/annuaire", "/app/campagnes", "/app/sante-conseils", "/app/aide"}


async def ask(brain, text, cid=None):
    return await brain.reply(
        BrainRequest(channel_user_ref="r", message=InMessage(content=text), conversation_id=cid)
    )


def texts(resp):
    return " ".join(m.content for m in resp.messages if m.type == "text")


def cards(resp):
    return [c for m in resp.messages if m.type == "cards" for c in m.content]


async def test_conversation_id_created_then_kept(brain):
    r1 = await ask(brain, "salut")
    assert r1.conversation_id
    r2 = await ask(brain, "merci", r1.conversation_id)
    assert r2.conversation_id == r1.conversation_id


async def test_directory_then_city(brain):
    r1 = await ask(brain, "je cherche un centre de santé")
    assert "quelle ville" in texts(r1).lower() and not cards(r1)
    r2 = await ask(brain, "Cotonou", r1.conversation_id)
    c = cards(r2)
    assert c[0].title.startswith("Centre Santé Jeunes Akpakpa") and "exemple fictif" in c[0].details
    assert c[0].path == "/app/annuaire"
    assert r2.conversation_id == r1.conversation_id


async def test_city_alone_without_pending_search_is_not_a_directory_answer(brain):
    r = await ask(brain, "Cotonou")
    assert not cards(r)


async def test_pending_search_is_per_conversation(brain):
    r1 = await ask(brain, "je cherche un médecin")
    other = await ask(brain, "Porto-Novo")  # autre conversation : pas de recherche en attente
    assert not cards(other)
    r2 = await ask(brain, "Porto-Novo", r1.conversation_id)
    assert cards(r2)[0].title.startswith("Dr. Mireille")


async def test_greeting_does_not_win(brain):
    r = await ask(brain, "Bonjour, je cherche un médecin à Porto-Novo")
    assert cards(r)


async def test_no_result_other_city_not_shown(brain):
    r = await ask(brain, "un hôpital à Lokossa")
    assert "Lokossa" in texts(r)
    assert all("Cotonou" not in (c.details or "") for c in cards(r))
    assert [c.path for c in cards(r)] == ["/app/annuaire"]


async def test_activities_with_city(brain):
    r = await ask(brain, "il y a un dépistage à Abomey-Calavi ?")
    c = cards(r)
    assert "Dépistage mobile" in c[0].title and "exemple fictif" in c[0].details and "07/12" in c[0].details


async def test_activities_none_in_city(brain):
    r = await ask(brain, "une collecte à Cotonou ?")
    assert "aucune activité" in texts(r).lower()
    assert [c.path for c in cards(r)] == ["/app/campagnes"]


async def test_where_to_give_blood_lists_activities(brain):
    r = await ask(brain, "où donner mon sang ?")
    assert cards(r) and all(c.path == "/app/campagnes" for c in cards(r))


async def test_medical_advice_refused(brain):
    r = await ask(brain, "quel médicament pour la fièvre ?")
    assert "professionnel de santé" in texts(r) and not cards(r)


async def test_violence_orientation(brain):
    r = await ask(brain, "quelqu'un me fait du chantage avec mes photos")
    assert any(c.path == "/app/aide" for c in cards(r))
    assert "danger immédiat" in texts(r)


async def test_topic(brain):
    r = await ask(brain, "c'est quoi le VIH")
    assert "IST & dépistage VIH" in texts(r)
    assert [c.path for c in cards(r)] == ["/app/sante-conseils"]


async def test_capabilities_give_examples(brain):
    assert texts(await ask(brain, "tu fais quoi ?")).count("«") >= 3


async def test_unknown_gives_examples(brain):
    t = texts(await ask(brain, "blablabla"))
    assert "?" in t and "«" in t


async def test_never_safety_notice_and_all_paths_allowed(brain):
    for q in ["dépistage", "médecin à Cotonou", "c'est quoi le VIH", "harcèlement", "salut", "merci", "xyz",
              "une ONG à Abomey-Calavi", "quel traitement ?"]:
        r = await ask(brain, q)
        assert all(m.type in {"text", "cards"} for m in r.messages)
        assert {c.path for c in cards(r)} <= ALLOWED
        assert 1 <= len(r.messages) <= 5
