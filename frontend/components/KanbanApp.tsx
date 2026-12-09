"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Board } from "@/lib/api";
import { BoardView } from "./BoardView";
import { ChatPanel } from "./ChatPanel";
import { SparkIcon } from "./icons";

export function KanbanApp() {
  const [board, setBoard] = useState<Board | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const reload = useCallback(() => {
    api.getBoard().then(setBoard, () => setLoadError(true));
  }, []);

  useEffect(reload, [reload]);

  const cardCount = board?.columns.reduce((n, col) => n + col.cards.length, 0) ?? 0;

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-7 pb-5 sm:px-10 lg:px-6">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-navy sm:text-5xl">
              Product roadmap
            </h1>
            <div className="mt-3 h-1 w-24 rounded-full bg-accent" />
            <p className="mt-3 text-sm text-muted">
              {board ? `${cardCount} cards across ${board.columns.length} stages` : "Loading board"}
            </p>
          </div>
          {!chatOpen && (
            <button
              onClick={() => setChatOpen(true)}
              className="flex items-center gap-2 rounded-full bg-secondary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#62307a]"
            >
              <SparkIcon />
              Ask AI
            </button>
          )}
        </header>
        <main className="min-h-0 flex-1">
          {board ? (
            <BoardView board={board} setBoard={setBoard} reload={reload} />
          ) : loadError ? (
            <p className="px-10 text-navy">Could not load the board. Check that the server is running, then refresh.</p>
          ) : null}
        </main>
      </div>
      {chatOpen && <ChatPanel onClose={() => setChatOpen(false)} onBoard={setBoard} />}
    </div>
  );
}
