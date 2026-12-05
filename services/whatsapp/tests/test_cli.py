import io

import pytest

from sira_whatsapp.cli import run_cli
from sira_whatsapp.config import Settings

pytestmark = pytest.mark.anyio


async def test_cli_scenario():
    buf = io.StringIO()
    lines = ["Bonjour", "", "je cherche un centre de santé", "Cotonou", "mon bébé a de la fièvre", "/quitter", "ignoré"]
    await run_cli(lines, buf, Settings(_env_file=None, emergency_numbers="SAMU-Bénin:112"))
    out = buf.getvalue()
    assert "je suis *Sira*" in out and "Dans quelle ville" in out and "exemple fictif" in out
    assert "📞 SAMU-Bénin : *112*" in out and "ignoré" not in out
    assert out.count("Sira >") == 4  # la ligne vide est ignorée


async def test_cli_needs_no_evolution_or_secrets():
    buf = io.StringIO()
    await run_cli(["salut"], buf, Settings(_env_file=None))
    assert "Sira >" in buf.getvalue()
