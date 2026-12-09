import type { Board, Card } from "./api";

export const cardKey = (id: number) => `card-${id}`;
export const columnKey = (id: number) => `column-${id}`;

/** Returns the index of the column that a drag id (card or column key) belongs to, or -1. */
export function findColumnIndex(board: Board, key: string): number {
  return board.columns.findIndex(
    (col) => columnKey(col.id) === key || col.cards.some((c) => cardKey(c.id) === key),
  );
}

/** Returns a new board with the card moved to the given column index and position. */
export function moveCard(board: Board, cardId: number, toColumn: number, toIndex: number): Board {
  let moved: Card | undefined;
  const columns = board.columns.map((col) => {
    const card = col.cards.find((c) => c.id === cardId);
    if (!card) return col;
    moved = card;
    return { ...col, cards: col.cards.filter((c) => c.id !== cardId) };
  });
  if (!moved) return board;
  const target = columns[toColumn];
  const cards = [...target.cards];
  cards.splice(Math.max(0, Math.min(toIndex, cards.length)), 0, moved);
  columns[toColumn] = { ...target, cards };
  return { columns };
}

/** Locates a card, returning its column index and position. */
export function locateCard(board: Board, cardId: number): { column: number; index: number } {
  for (const [column, col] of board.columns.entries()) {
    const index = col.cards.findIndex((c) => c.id === cardId);
    if (index !== -1) return { column, index };
  }
  return { column: -1, index: -1 };
}
