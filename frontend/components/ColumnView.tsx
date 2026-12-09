"use client";

import { useState, type FormEvent } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Column } from "@/lib/api";
import { cardKey, columnKey } from "@/lib/board";
import { SortableCard } from "./CardView";
import { PlusIcon } from "./icons";

type Props = {
  column: Column;
  highlighted: boolean;
  onRename: (columnId: number, title: string) => void;
  onAddCard: (columnId: number, title: string, details: string) => Promise<void>;
  onDeleteCard: (cardId: number) => void;
};

export function ColumnView({ column, highlighted, onRename, onAddCard, onDeleteCard }: Props) {
  const { setNodeRef } = useDroppable({ id: columnKey(column.id) });

  return (
    <section
      aria-label={column.title}
      data-testid={`column-${column.id}`}
      className={`flex min-w-[228px] flex-1 basis-0 snap-start flex-col rounded-xl border-2 transition-colors ${
        highlighted ? "border-accent bg-accent/10" : "border-transparent bg-lane"
      }`}
    >
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <ColumnTitle title={column.title} onRename={(title) => onRename(column.id, title)} />
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
          {column.cards.length}
        </span>
      </div>
      <SortableContext items={column.cards.map((c) => cardKey(c.id))} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-16 flex-1 flex-col gap-2.5 overflow-y-auto px-3 pb-2">
          {column.cards.map((card) => (
            <SortableCard key={card.id} card={card} onDelete={() => onDeleteCard(card.id)} />
          ))}
        </ul>
      </SortableContext>
      <AddCard onAdd={(title, details) => onAddCard(column.id, title, details)} />
    </section>
  );
}

function ColumnTitle({ title, onRename }: { title: string; onRename: (title: string) => void }) {
  const [editing, setEditing] = useState(false);

  function commit(value: string) {
    setEditing(false);
    const next = value.trim();
    if (next && next !== title) onRename(next);
  }

  if (editing) {
    return (
      <input
        autoFocus
        defaultValue={title}
        aria-label="Column name"
        maxLength={200}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(e.currentTarget.value);
          if (e.key === "Escape") setEditing(false);
        }}
        className="min-w-0 flex-1 rounded-md border border-primary bg-white px-2 py-0.5 font-display text-lg font-semibold text-navy outline-none"
      />
    );
  }
  return (
    <button
      onClick={() => setEditing(true)}
      title="Rename column"
      aria-label={`Rename column ${title}`}
      className="min-w-0 flex-1 truncate rounded-md px-2 py-0.5 text-left font-display text-lg font-semibold text-navy hover:bg-white/70"
    >
      {title}
    </button>
  );
}

function AddCard({ onAdd }: { onAdd: (title: string, details: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await onAdd(title.trim(), details.trim());
      setTitle("");
      setDetails("");
      setError(false);
      setOpen(false);
    } catch {
      setError(true);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mx-3 mb-3 flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-muted transition hover:bg-white/70 hover:text-navy"
      >
        <PlusIcon />
        Add card
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="mx-3 mb-3 rounded-lg border border-line bg-white p-3 shadow-sm focus-within:border-primary">
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder="Card title"
        aria-label="Card title"
        maxLength={200}
        className="w-full text-[15px] font-semibold text-navy outline-none focus-visible:outline-none placeholder:font-normal placeholder:text-muted"
      />
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder="Details (optional)"
        aria-label="Card details"
        maxLength={2000}
        rows={2}
        className="mt-1 w-full resize-none text-sm text-navy outline-none focus-visible:outline-none placeholder:text-muted"
      />
      {error && <p className="mb-2 text-xs text-red-700">Could not add the card. Try again.</p>}
      <div className="mt-1 flex gap-2">
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded-md bg-secondary px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-[#62307a] disabled:opacity-40"
        >
          Add card
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-3 py-1.5 text-sm font-medium text-muted hover:text-navy"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
