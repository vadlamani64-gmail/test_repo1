import json
import os
from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

MODEL = "openai/gpt-oss-120b"

SYSTEM_PROMPT = """You manage a single Kanban board for the user.
You can create cards, delete cards, move cards between or within columns, and rename columns.
Cards have only a title and details. There are always exactly 5 columns; never add or remove columns.
Positions are zero-based within a column; use a large number to place a card at the bottom.
Return only the actions the user asked for. If a request is unclear or unsupported, return no actions and say so briefly.
Reply concisely in plain text, describing what you did.

Current board (JSON):
{board}"""


class Action(BaseModel):
    type: Literal["create_card", "delete_card", "move_card", "rename_column"]
    card_id: int | None
    column_id: int | None
    title: str | None
    details: str | None
    position: int | None


class AIResult(BaseModel):
    reply: str
    actions: list[Action]


def ask(board: dict, messages: list[dict]) -> AIResult:
    client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=os.environ["OPENROUTER_API_KEY"])
    completion = client.chat.completions.parse(
        model=MODEL,
        messages=[{"role": "system", "content": SYSTEM_PROMPT.format(board=json.dumps(board))}, *messages],
        response_format=AIResult,
        extra_body={"provider": {"require_parameters": True}},
    )
    return completion.choices[0].message.parsed
