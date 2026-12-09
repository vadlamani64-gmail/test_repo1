import { describe, expect, it } from "vitest";
import type { Board } from "./api";
import { findColumnIndex, locateCard, moveCard } from "./board";

const board: Board = {
  columns: [
    { id: 1, title: "A", cards: [{ id: 1, title: "one", details: "" }, { id: 2, title: "two", details: "" }] },
    { id: 2, title: "B", cards: [{ id: 3, title: "three", details: "" }] },
  ],
};

const ids = (b: Board) => b.columns.map((c) => c.cards.map((card) => card.id));

describe("moveCard", () => {
  it("moves within a column", () => {
    expect(ids(moveCard(board, 1, 0, 1))).toEqual([[2, 1], [3]]);
  });

  it("moves between columns at an index", () => {
    expect(ids(moveCard(board, 1, 1, 0))).toEqual([[2], [1, 3]]);
  });

  it("clamps index to the end", () => {
    expect(ids(moveCard(board, 1, 1, Infinity))).toEqual([[2], [3, 1]]);
  });

  it("does not mutate the input and ignores unknown cards", () => {
    moveCard(board, 1, 1, 0);
    expect(ids(board)).toEqual([[1, 2], [3]]);
    expect(moveCard(board, 99, 0, 0)).toBe(board);
  });
});

describe("findColumnIndex", () => {
  it("finds by column key or card key", () => {
    expect(findColumnIndex(board, "column-2")).toBe(1);
    expect(findColumnIndex(board, "card-2")).toBe(0);
    expect(findColumnIndex(board, "card-99")).toBe(-1);
  });
});

describe("locateCard", () => {
  it("returns column and index", () => {
    expect(locateCard(board, 3)).toEqual({ column: 1, index: 0 });
    expect(locateCard(board, 99)).toEqual({ column: -1, index: -1 });
  });
});
