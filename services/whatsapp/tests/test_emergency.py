import pytest

from sira_whatsapp.emergency import detect_emergency


@pytest.mark.parametrize(
    "t",
    [
        "mon père n'arrive plus à respirer",
        "jarrive plus a respirer",
        "DOULEUR DANS LA POITRINE",
        "il a perdu connaissance",
        "il est tombé, il ne se réveille pas",
        "mon fils fait des convulsions",
        "elle saigne beaucoup",
        "son visage est déformé",
        "il a bu de la javel",
        "je suis enceinte et je saigne",
        "Mon bébé a 40 de fièvre",
        "mon bb est tout chaud",
        "elle perd les eaux",
        "c'est urgent",
    ],
)
def test_general(t):
    assert detect_emergency(t) == "general"


@pytest.mark.parametrize("t", ["je veux en finir", "j'ai plus envie de vivre", "je pense au suicide"])
def test_suicide(t):
    assert detect_emergency(t) == "suicide"


@pytest.mark.parametrize(
    "t",
    [
        "Bonjour",
        "je cherche un centre de santé à Cotonou",
        "c'est quoi la drépanocytose ?",
        "où donner mon sang",
        "comment se protéger du paludisme",
        "je respire mieux merci",
    ],
)
def test_not_emergency(t):
    assert detect_emergency(t) is None
