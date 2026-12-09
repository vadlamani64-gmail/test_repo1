"use client";

import { useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { api, type Board, type Card } from "@/lib/api";
import { cardKey, columnKey, findColumnIndex, locateCard, moveCard } from "@/lib/board";
import { CardView } from "./CardView";
import { ColumnView } from "./ColumnView";

type Props = {
  board: Board;
  setBoard: (board: Board) => void;
  reload: () => void;
};

const cardIdOf = (key: string | number) => Number(String(key).replace("card-", ""));

export function BoardView({ board, setBoard, reload }: Props) {
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const startBoard = useRef(board);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragStart({ active }: DragStartEvent) {
    startBoard.current = board;
    const { column, index } = locateCard(board, cardIdOf(active.id));
    setActiveCard(board.columns[column].cards[index]);
  }

  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = findColumnIndex(board, String(active.id));
    const to = findColumnIndex(board, String(over.id));
    if (from === -1 || to === -1 || from === to) return;
    const overIndex = board.columns[to].cards.findIndex((c) => cardKey(c.id) === over.id);
    setBoard(moveCard(board, cardIdOf(active.id), to, overIndex === -1 ? Infinity : overIndex));
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveCard(null);
    if (!over) {
      setBoard(startBoard.current);
      return;
    }
    const id = cardIdOf(active.id);
    const current = locateCard(board, id);
    const overIndex = board.columns[current.column].cards.findIndex((c) => cardKey(c.id) === over.id);
    const next = overIndex !== -1 ? moveCard(board, id, current.column, overIndex) : board;
    const final = locateCard(next, id);
    const start = locateCard(startBoard.current, id);
    if (final.column === start.column && final.index === start.index) {
      setBoard(startBoard.current);
      return;
    }
    setBoard(next);
    api.moveCard(id, next.columns[final.column].id, final.index).catch(reload);
  }

  function renameColumn(columnId: number, title: string) {
    setBoard({
      columns: board.columns.map((col) => (col.id === columnId ? { ...col, title } : col)),
    });
    api.renameColumn(columnId, title).catch(reload);
  }

  async function addCard(columnId: number, title: string, details: string) {
    const card = await api.createCard(columnId, title, details);
    setBoard({
      columns: board.columns.map((col) =>
        col.id === columnId ? { ...col, cards: [...col.cards, card] } : col,
      ),
    });
  }

  function deleteCard(cardId: number) {
    setBoard({
      columns: board.columns.map((col) => ({ ...col, cards: col.cards.filter((c) => c.id !== cardId) })),
    });
    api.deleteCard(cardId).catch(reload);
  }

  // Prefer what is under the pointer; when that is a column, resolve to its nearest card.
  const collisionDetection: CollisionDetection = (args) => {
    const hits = pointerWithin(args);
    const collisions = hits.length ? hits : rectIntersection(args);
    const column = board.columns.find((col) => columnKey(col.id) === collisions[0]?.id);
    if (!column?.cards.length) return collisions;
    const keys = column.cards.map((c) => cardKey(c.id));
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((d) => keys.includes(String(d.id))),
    });
  };

  const activeColumn = activeCard ? locateCard(board, activeCard.id).column : -1;

  return (
    <DndContext
      id="board"
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveCard(null);
        setBoard(startBoard.current);
      }}
    >
      <div className="flex h-full snap-x scroll-px-6 gap-3 overflow-x-auto px-6 pb-6 sm:scroll-px-10 sm:px-10 lg:scroll-px-6 lg:px-6">
        {board.columns.map((column, i) => (
          <ColumnView
            key={column.id}
            column={column}
            highlighted={i === activeColumn}
            onRename={renameColumn}
            onAddCard={addCard}
            onDeleteCard={deleteCard}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
        {activeCard && <CardView card={activeCard} overlay />}
      </DragOverlay>
    </DndContext>
  );
}
