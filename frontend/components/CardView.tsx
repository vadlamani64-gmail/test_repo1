"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "@/lib/api";
import { cardKey } from "@/lib/board";
import { CloseIcon } from "./icons";

type CardViewProps = {
  card: Card;
  overlay?: boolean;
  onDelete?: () => void;
};

export function CardView({ card, overlay, onDelete }: CardViewProps) {
  return (
    <article
      className={`group relative rounded-lg border bg-white px-4 py-3 ${
        overlay
          ? "rotate-1 cursor-grabbing border-primary/40 shadow-xl shadow-navy/15"
          : "cursor-grab border-line transition-shadow hover:shadow-md hover:shadow-navy/5"
      }`}
    >
      <h3 className="pr-6 text-[15px] leading-snug font-semibold text-navy">{card.title}</h3>
      {card.details && <p className="mt-1.5 text-sm leading-relaxed text-muted">{card.details}</p>}
      {onDelete && (
        <button
          onClick={onDelete}
          onKeyDown={(e) => e.stopPropagation()}
          aria-label={`Delete ${card.title}`}
          className="absolute top-2.5 right-2.5 rounded-md p-1 text-muted opacity-0 transition group-hover:opacity-100 hover:bg-canvas hover:text-navy focus-visible:opacity-100"
        >
          <CloseIcon className="size-3.5" />
        </button>
      )}
    </article>
  );
}

export function SortableCard({ card, onDelete }: { card: Card; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cardKey(card.id),
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "opacity-35" : undefined}
      data-testid={`card-${card.id}`}
      {...attributes}
      {...listeners}
    >
      <CardView card={card} onDelete={onDelete} />
    </li>
  );
}
