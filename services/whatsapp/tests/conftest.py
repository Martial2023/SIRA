from datetime import date

import pytest

from sira_whatsapp.brains.mechanical import MechanicalBrain
from sira_whatsapp.catalog import Catalog

TODAY = date(2026, 12, 5)


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def cat() -> Catalog:
    return Catalog.load()


@pytest.fixture
def brain(cat) -> MechanicalBrain:
    return MechanicalBrain(cat, lambda: TODAY)
