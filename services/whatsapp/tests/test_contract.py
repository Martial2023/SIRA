import pytest
from pydantic import ValidationError

from sira_whatsapp.contract import BrainRequest, BrainResponse, InMessage


def test_request_shape():
    req = BrainRequest(channel_user_ref="ref", message=InMessage(content="salut"))
    assert req.model_dump(mode="json") == {
        "channel": "whatsapp",
        "channel_user_ref": "ref",
        "locale": "fr",
        "message": {"type": "text", "content": "salut"},
        "conversation_id": None,
    }


@pytest.mark.parametrize(
    "bad",
    [
        {"conversation_id": "", "messages": [{"type": "text", "content": "x"}]},
        {"conversation_id": "c", "messages": []},
        {"conversation_id": "c", "messages": [{"type": "text", "content": ""}]},
        {"conversation_id": "c", "messages": [{"type": "cards", "content": "pas une liste"}]},
        {"conversation_id": "c", "messages": [{"type": "cards", "content": []}]},
        {"conversation_id": "c", "messages": [{"type": "safety_notice", "content": ["x"]}]},
        {"conversation_id": "c", "messages": [{"type": "text", "content": "x"}] * 6},
        {"messages": [{"type": "text", "content": "x"}]},
    ],
)
def test_invalid_responses(bad):
    with pytest.raises(ValidationError):
        BrainResponse.model_validate(bad)


def test_unknown_fields_ignored():
    r = BrainResponse.model_validate(
        {"conversation_id": "c", "x": 1, "messages": [{"type": "text", "content": "ok", "y": 2}]}
    )
    assert r.messages[0].content == "ok"


def test_unknown_type_accepted_by_model():
    r = BrainResponse.model_validate({"conversation_id": "c", "messages": [{"type": "audio", "content": 3}]})
    assert r.messages[0].type == "audio"
