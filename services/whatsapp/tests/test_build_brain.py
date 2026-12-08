import httpx

from sira_whatsapp.app import build_brain
from sira_whatsapp.brains.http import HttpBrain
from sira_whatsapp.brains.mechanical import MechanicalBrain
from sira_whatsapp.brains.sira_api import SiraApiBrain
from tests.helpers import make_settings


def test_no_url_gives_mechanical():
    assert isinstance(build_brain(make_settings(), httpx.AsyncClient()), MechanicalBrain)


def test_default_format_is_sira_api():
    brain = build_brain(make_settings(sira_brain_url="https://sira.test/v1/chat"), httpx.AsyncClient())
    assert isinstance(brain, SiraApiBrain)


def test_contract_format_gives_http_brain():
    s = make_settings(sira_brain_url="https://sira.test/x", sira_brain_format="care4all-10.3")
    assert isinstance(build_brain(s, httpx.AsyncClient()), HttpBrain)
