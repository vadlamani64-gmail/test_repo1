import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS columns (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS cards (
    id INTEGER PRIMARY KEY,
    column_id INTEGER NOT NULL REFERENCES columns(id),
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL
);
"""

SEED = [
    ("Backlog", [
        ("Customer interview synthesis", "Summarize findings from the last 12 interviews into themes."),
        ("Pricing page refresh", "Explore a simpler three-tier layout with an annual toggle."),
        ("Accessibility audit", "Run axe and manual keyboard checks on core flows."),
    ]),
    ("To Do", [
        ("Onboarding checklist", "Guide new users through the first three key actions."),
        ("Email digest template", "Weekly summary of board activity for stakeholders."),
    ]),
    ("In Progress", [
        ("Billing API integration", "Connect subscription webhooks and reconcile invoices."),
        ("Dashboard performance", "Cut initial load time below one second on 4G."),
    ]),
    ("Review", [
        ("Mobile navigation", "New bottom tab bar ready for design review."),
    ]),
    ("Done", [
        ("Design system tokens", "Colors, spacing and type scale published to the team."),
        ("SSO with Google", "Single sign-on live for all workspace accounts."),
    ]),
]


def connect(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = connect(path)
    with conn:
        conn.executescript(SCHEMA)
        if conn.execute("SELECT COUNT(*) FROM columns").fetchone()[0] == 0:
            for col_pos, (title, cards) in enumerate(SEED):
                col_id = conn.execute(
                    "INSERT INTO columns (title, position) VALUES (?, ?)", (title, col_pos)
                ).lastrowid
                conn.executemany(
                    "INSERT INTO cards (column_id, title, details, position) VALUES (?, ?, ?, ?)",
                    [(col_id, t, d, i) for i, (t, d) in enumerate(cards)],
                )
    conn.close()


def get_board(conn: sqlite3.Connection) -> dict:
    columns = [
        dict(row) | {"cards": []}
        for row in conn.execute("SELECT id, title FROM columns ORDER BY position")
    ]
    by_id = {c["id"]: c for c in columns}
    for row in conn.execute("SELECT id, column_id, title, details FROM cards ORDER BY position"):
        by_id[row["column_id"]]["cards"].append(
            {"id": row["id"], "title": row["title"], "details": row["details"]}
        )
    return {"columns": columns}


def _card_ids(conn: sqlite3.Connection, column_id: int) -> list[int]:
    rows = conn.execute("SELECT id FROM cards WHERE column_id = ? ORDER BY position", (column_id,))
    return [r["id"] for r in rows]


def _set_order(conn: sqlite3.Connection, column_id: int, ids: list[int]) -> None:
    conn.executemany(
        "UPDATE cards SET column_id = ?, position = ? WHERE id = ?",
        [(column_id, i, card_id) for i, card_id in enumerate(ids)],
    )


def _column_exists(conn: sqlite3.Connection, column_id: int) -> bool:
    return conn.execute("SELECT 1 FROM columns WHERE id = ?", (column_id,)).fetchone() is not None


def rename_column(conn: sqlite3.Connection, column_id: int, title: str) -> bool:
    with conn:
        return conn.execute("UPDATE columns SET title = ? WHERE id = ?", (title, column_id)).rowcount == 1


def create_card(conn: sqlite3.Connection, column_id: int, title: str, details: str) -> dict | None:
    if not _column_exists(conn, column_id):
        return None
    with conn:
        card_id = conn.execute(
            "INSERT INTO cards (column_id, title, details, position) VALUES (?, ?, ?, ?)",
            (column_id, title, details, len(_card_ids(conn, column_id))),
        ).lastrowid
    return {"id": card_id, "title": title, "details": details}


def delete_card(conn: sqlite3.Connection, card_id: int) -> bool:
    row = conn.execute("SELECT column_id FROM cards WHERE id = ?", (card_id,)).fetchone()
    if row is None:
        return False
    with conn:
        conn.execute("DELETE FROM cards WHERE id = ?", (card_id,))
        _set_order(conn, row["column_id"], _card_ids(conn, row["column_id"]))
    return True


def move_card(conn: sqlite3.Connection, card_id: int, column_id: int, position: int) -> bool:
    row = conn.execute("SELECT column_id FROM cards WHERE id = ?", (card_id,)).fetchone()
    if row is None or not _column_exists(conn, column_id):
        return False
    with conn:
        source = [i for i in _card_ids(conn, row["column_id"]) if i != card_id]
        _set_order(conn, row["column_id"], source)
        target = [i for i in _card_ids(conn, column_id) if i != card_id]
        target.insert(max(0, min(position, len(target))), card_id)
        _set_order(conn, column_id, target)
    return True
