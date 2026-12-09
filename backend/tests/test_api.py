import pytest
from fastapi.testclient import TestClient

from kanban import ai, main


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "test.db")
    with TestClient(main.app) as client:
        yield client


def board(client):
    return client.get("/api/board").json()["columns"]


def test_get_board(client):
    columns = board(client)
    assert len(columns) == 5
    assert columns[0]["cards"][0] == {
        "id": 1,
        "title": "Customer interview synthesis",
        "details": "Summarize findings from the last 12 interviews into themes.",
    }


def test_rename_column(client):
    res = client.patch("/api/columns/1", json={"title": "Ideas"})
    assert res.status_code == 200
    assert board(client)[0]["title"] == "Ideas"


def test_rename_column_errors(client):
    assert client.patch("/api/columns/999", json={"title": "X"}).status_code == 404
    assert client.patch("/api/columns/1", json={"title": ""}).status_code == 422


def test_create_card(client):
    res = client.post("/api/cards", json={"column_id": 2, "title": "Write tests", "details": "Lots"})
    assert res.status_code == 201
    assert res.json()["title"] == "Write tests"
    assert board(client)[1]["cards"][-1]["title"] == "Write tests"


def test_create_card_errors(client):
    assert client.post("/api/cards", json={"column_id": 999, "title": "X"}).status_code == 404
    assert client.post("/api/cards", json={"column_id": 1, "title": ""}).status_code == 422


def test_delete_card(client):
    assert client.delete("/api/cards/1").status_code == 204
    assert all(c["id"] != 1 for col in board(client) for c in col["cards"])
    assert client.delete("/api/cards/1").status_code == 404


def test_move_card(client):
    res = client.post("/api/cards/1/move", json={"column_id": 5, "position": 0})
    assert res.status_code == 200
    assert res.json()["columns"][4]["cards"][0]["id"] == 1
    assert board(client)[4]["cards"][0]["id"] == 1


def test_move_card_errors(client):
    assert client.post("/api/cards/999/move", json={"column_id": 1, "position": 0}).status_code == 404
    assert client.post("/api/cards/1/move", json={"column_id": 999, "position": 0}).status_code == 404
    assert client.post("/api/cards/1/move", json={"column_id": 1, "position": -1}).status_code == 422


def action(type, **kwargs):
    fields = {"card_id": None, "column_id": None, "title": None, "details": None, "position": None}
    return ai.Action(type=type, **(fields | kwargs))


def test_chat_applies_actions(client, monkeypatch):
    calls = []

    def fake_ask(board, messages):
        calls.append((board, messages))
        return ai.AIResult(
            reply="Done.",
            actions=[
                action("create_card", column_id=1, title="From AI", details="Hi"),
                action("move_card", card_id=1, column_id=5, position=0),
                action("rename_column", column_id=2, title="Next"),
                action("delete_card", card_id=2),
            ],
        )

    monkeypatch.setattr(ai, "ask", fake_ask)
    res = client.post("/api/chat", json={"messages": [{"role": "user", "content": "do things"}]})
    assert res.status_code == 200
    data = res.json()
    assert data["reply"] == "Done."
    columns = data["board"]["columns"]
    assert columns[0]["cards"][-1]["title"] == "From AI"
    assert columns[4]["cards"][0]["id"] == 1
    assert columns[1]["title"] == "Next"
    assert all(c["id"] != 2 for col in columns for c in col["cards"])
    assert calls[0][1] == [{"role": "user", "content": "do things"}]
    assert len(calls[0][0]["columns"]) == 5


def test_chat_reports_failed_actions(client, monkeypatch):
    monkeypatch.setattr(
        ai,
        "ask",
        lambda board, messages: ai.AIResult(
            reply="Tried.",
            actions=[action("delete_card", card_id=999), action("create_card", column_id=1, title=None)],
        ),
    )
    res = client.post("/api/chat", json={"messages": [{"role": "user", "content": "x"}]})
    assert res.json()["reply"] == "Tried.\n\n(2 requested change(s) could not be applied.)"


def test_chat_requires_messages(client):
    assert client.post("/api/chat", json={"messages": []}).status_code == 422
