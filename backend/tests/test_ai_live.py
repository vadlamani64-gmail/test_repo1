import os

import pytest

from kanban import ai

pytestmark = pytest.mark.skipif(not os.environ.get("OPENROUTER_API_KEY"), reason="OPENROUTER_API_KEY not set")


def test_live_create_card():
    board = {"columns": [{"id": 1, "title": "To Do", "cards": []}]}
    result = ai.ask(board, [{"role": "user", "content": "Add a card called Buy milk to To Do"}])
    assert result.reply
    assert [(a.type, a.column_id) for a in result.actions] == [("create_card", 1)]
    assert "milk" in result.actions[0].title.lower()
