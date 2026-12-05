import pytest

from sira_whatsapp.contract import BrainResponse
from sira_whatsapp.render import has_safety_notice, render, safe_link

APP = "https://app.test"


def resp(*messages):
    return BrainResponse.model_validate({"conversation_id": "c", "messages": list(messages)})


@pytest.mark.parametrize("path", ["//evil.com", "javascript:alert(1)", "/a b", "\\x", "/a\x01", "", None])
def test_unsafe_paths_dropped(path):
    assert safe_link(APP, path) is None


def test_safe_path_kept():
    assert safe_link(APP, "/app/campagnes?ville=Cotonou") == "https://app.test/app/campagnes?ville=Cotonou"


def test_no_app_url_no_link():
    assert safe_link(None, "/app/aide") is None


def test_render_text_cards_sources():
    out = render(
        resp(
            {"type": "text", "content": "Voici :"},
            {
                "type": "cards",
                "content": [{"title": f"T{i}", "details": "d", "path": "/app/annuaire"} for i in range(5)],
                "sources": ["Annuaire (démo)"],
            },
        ),
        APP,
    )
    assert out.startswith("Voici :\n\n")
    assert "• *T0* — d\nhttps://app.test/app/annuaire" in out
    assert "*T2*" in out and "*T3*" not in out
    assert out.endswith("_Sources : Annuaire (démo)_")


def test_card_without_details_or_link():
    assert render(resp({"type": "cards", "content": [{"title": "Seul"}]}), None) == "• *Seul*"


def test_card_unsafe_path_has_no_link():
    out = render(resp({"type": "cards", "content": [{"title": "X", "path": "//evil.com"}]}), APP)
    assert out == "• *X*"


def test_multiple_sources_joined():
    out = render(resp({"type": "text", "content": "x", "sources": ["a", "b"]}), APP)
    assert out == "x\n_Sources : a ; b_"


def test_action_proposal_with_link():
    msg = {"type": "action_proposal", "content": "Je peux préparer votre inscription.", "intent_id": "i1"}
    out = render(resp(msg | {"path": "/app/campagnes"}), APP)
    assert out == "Je peux préparer votre inscription.\nPour confirmer, ouvrez Care4All : https://app.test/app/campagnes"


def test_action_proposal_without_link_not_shown():
    msg = {"type": "action_proposal", "content": "Je peux préparer votre inscription.", "intent_id": "i1"}
    assert render(resp(msg), APP) is None
    assert render(resp(msg | {"path": "/app/campagnes"}), None) is None


def test_unknown_only_renders_none():
    assert render(resp({"type": "audio", "content": "x"}), APP) is None


def test_unknown_type_skipped_among_others():
    assert render(resp({"type": "audio", "content": "x"}, {"type": "text", "content": "ok"}), APP) == "ok"


def test_truncated():
    out = render(resp({"type": "text", "content": "a" * 10000}), APP)
    assert len(out) == 4000 and out.endswith("…")


def test_safety_notice_detected():
    assert has_safety_notice(resp({"type": "text", "content": "x"}, {"type": "safety_notice", "content": "!"}))
    assert not has_safety_notice(resp({"type": "text", "content": "x"}))
