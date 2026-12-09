import pytest

from kanban import db


@pytest.fixture
def conn(tmp_path):
    path = tmp_path / "test.db"
    db.init_db(path)
    conn = db.connect(path)
    yield conn
    conn.close()


def titles(conn, col_index):
    return [c["title"] for c in db.get_board(conn)["columns"][col_index]["cards"]]


def column_id(conn, col_index):
    return db.get_board(conn)["columns"][col_index]["id"]


def test_seed_creates_five_columns_with_cards(conn):
    columns = db.get_board(conn)["columns"]
    assert [c["title"] for c in columns] == ["Backlog", "To Do", "In Progress", "Review", "Done"]
    assert all(c["cards"] for c in columns)


def test_init_is_idempotent(tmp_path):
    path = tmp_path / "test.db"
    db.init_db(path)
    db.init_db(path)
    conn = db.connect(path)
    assert len(db.get_board(conn)["columns"]) == 5
    conn.close()


def test_rename_column(conn):
    assert db.rename_column(conn, column_id(conn, 0), "Ideas")
    assert db.get_board(conn)["columns"][0]["title"] == "Ideas"
    assert not db.rename_column(conn, 999, "Nope")


def test_create_card_appends_to_column(conn):
    card = db.create_card(conn, column_id(conn, 3), "New", "Some details")
    assert card["title"] == "New"
    assert titles(conn, 3)[-1] == "New"
    assert db.create_card(conn, 999, "New", "") is None


def test_delete_card_compacts_positions(conn):
    first = db.get_board(conn)["columns"][0]["cards"][0]["id"]
    assert db.delete_card(conn, first)
    assert titles(conn, 0) == ["Pricing page refresh", "Accessibility audit"]
    rows = conn.execute("SELECT position FROM cards WHERE column_id = ? ORDER BY position", (column_id(conn, 0),))
    assert [r[0] for r in rows] == [0, 1]
    assert not db.delete_card(conn, first)


def test_move_within_column(conn):
    first = db.get_board(conn)["columns"][0]["cards"][0]["id"]
    assert db.move_card(conn, first, column_id(conn, 0), 2)
    assert titles(conn, 0) == ["Pricing page refresh", "Accessibility audit", "Customer interview synthesis"]


def test_move_between_columns(conn):
    first = db.get_board(conn)["columns"][0]["cards"][0]["id"]
    assert db.move_card(conn, first, column_id(conn, 4), 1)
    assert titles(conn, 0) == ["Pricing page refresh", "Accessibility audit"]
    assert titles(conn, 4) == ["Design system tokens", "Customer interview synthesis", "SSO with Google"]


def test_move_clamps_position(conn):
    first = db.get_board(conn)["columns"][0]["cards"][0]["id"]
    assert db.move_card(conn, first, column_id(conn, 3), 100)
    assert titles(conn, 3)[-1] == "Customer interview synthesis"


def test_move_unknown_ids(conn):
    first = db.get_board(conn)["columns"][0]["cards"][0]["id"]
    assert not db.move_card(conn, 999, column_id(conn, 0), 0)
    assert not db.move_card(conn, first, 999, 0)
