import pytest

from sira_whatsapp.text import is_greeting_only, normalize


def test_normalize():
    assert normalize("  J’ARRIVE plus à RESPIRER !! ") == "j arrive plus a respirer"


def test_normalize_backtick_and_hyphen():
    assert normalize("l`enfant d'Abomey-Calavi") == "l enfant d abomey calavi"


@pytest.mark.parametrize("t", ["Bonjour", "slt sira", "Bonsoir !", "cc"])
def test_greeting_only(t):
    assert is_greeting_only(t)


@pytest.mark.parametrize("t", ["Bonjour, je cherche un médecin", "", "   ", "merci"])
def test_not_greeting_only(t):
    assert not is_greeting_only(t)
