import os
import sqlite3
from collections.abc import Iterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from kanban import ai, db

DB_PATH = Path(os.environ.get("KANBAN_DB", "data/kanban.db"))
STATIC_DIR = Path(os.environ.get("KANBAN_STATIC", "static"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db(DB_PATH)
    yield


app = FastAPI(lifespan=lifespan)


def get_conn() -> Iterator[sqlite3.Connection]:
    conn = db.connect(DB_PATH)
    try:
        yield conn
    finally:
        conn.close()


Conn = Annotated[sqlite3.Connection, Depends(get_conn)]
Title = Annotated[str, Field(min_length=1, max_length=200)]


class ColumnRename(BaseModel):
    title: Title


class CardCreate(BaseModel):
    column_id: int
    title: Title
    details: Annotated[str, Field(max_length=2000)] = ""


class CardMove(BaseModel):
    column_id: int
    position: Annotated[int, Field(ge=0)]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    messages: Annotated[list[ChatMessage], Field(min_length=1)]


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found")


@app.get("/api/board")
def get_board(conn: Conn) -> dict:
    return db.get_board(conn)


@app.patch("/api/columns/{column_id}")
def rename_column(column_id: int, body: ColumnRename, conn: Conn) -> dict:
    if not db.rename_column(conn, column_id, body.title):
        raise not_found("Column")
    return {"id": column_id, "title": body.title}


@app.post("/api/cards", status_code=201)
def create_card(body: CardCreate, conn: Conn) -> dict:
    card = db.create_card(conn, body.column_id, body.title, body.details)
    if card is None:
        raise not_found("Column")
    return card


@app.delete("/api/cards/{card_id}", status_code=204)
def delete_card(card_id: int, conn: Conn) -> None:
    if not db.delete_card(conn, card_id):
        raise not_found("Card")


@app.post("/api/cards/{card_id}/move")
def move_card(card_id: int, body: CardMove, conn: Conn) -> dict:
    if not db.move_card(conn, card_id, body.column_id, body.position):
        raise not_found("Card or column")
    return db.get_board(conn)


def apply_action(conn: sqlite3.Connection, action: ai.Action) -> bool:
    match action.type:
        case "create_card":
            return (
                action.column_id is not None
                and bool(action.title)
                and db.create_card(conn, action.column_id, action.title, action.details or "") is not None
            )
        case "delete_card":
            return action.card_id is not None and db.delete_card(conn, action.card_id)
        case "move_card":
            return (
                action.card_id is not None
                and action.column_id is not None
                and db.move_card(conn, action.card_id, action.column_id, max(0, action.position or 0))
            )
        case "rename_column":
            return (
                action.column_id is not None
                and bool(action.title)
                and db.rename_column(conn, action.column_id, action.title)
            )


@app.post("/api/chat")
def chat(body: ChatRequest, conn: Conn) -> dict:
    result = ai.ask(db.get_board(conn), [m.model_dump() for m in body.messages])
    failed = [a for a in result.actions if not apply_action(conn, a)]
    reply = result.reply
    if failed:
        reply += f"\n\n({len(failed)} requested change(s) could not be applied.)"
    return {"reply": reply, "board": db.get_board(conn)}


if STATIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
