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
        # Relecture finale : formulations courantes qui n'étaient pas détectées
        "il ne respire pas",
        "il respire pas",
        "mon fils ne respire pas bien",
        "mon enfant a 40 de fièvre",
        "il a 41 de fièvre",
        "39,5 degrés depuis hier",
        "fièvre très forte",
        "une forte fièvre",
        "il a bu de l'eau de javel",
        "il a avalé du produit",
        "elle saigne trop",
        "il saigne bcp",
        "il ne répond plus",
        "il ne réagit plus",
        "il est tombé et ne bouge plus",
        "douleur poitrine",
        "mordu par un serpent",
        "morsure de serpent",
        "accident de moto",
    ],
)
def test_general(t):
    assert detect_emergency(t) == "general"


@pytest.mark.parametrize("t", ["je veux en finir", "j'ai plus envie de vivre", "je pense au suicide",
                               "je vais me pendre", "je veux plus vivre", "j'en peux plus de vivre"])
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
