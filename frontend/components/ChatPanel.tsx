"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type Board, type ChatMessage } from "@/lib/api";
import { CloseIcon, SendIcon, SparkIcon } from "./icons";

type Props = {
  onClose: () => void;
  onBoard: (board: Board) => void;
};

const SUGGESTIONS = [
  "Add a card to To Do for writing release notes",
  "Move Mobile navigation to Done",
  "Rename Review to QA",
];

export function ChatPanel({ onClose, onBoard }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, pending]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || pending) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setError(false);
    setPending(true);
    try {
      const { reply, board } = await api.chat(next);
      setMessages([...next, { role: "assistant", content: reply }]);
      onBoard(board);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed inset-0 z-20 flex flex-col border-l border-line bg-white md:static md:w-[380px] md:shrink-0"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-secondary/10 text-secondary">
            <SparkIcon />
          </span>
          <div>
            <h2 className="font-display text-lg leading-tight font-semibold text-navy">Board assistant</h2>
            <p className="text-xs text-muted">Describe a change and it happens on the board</p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close assistant"
          className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-navy"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-navy">Try one of these, or write your own:</p>
            <ul className="mt-3 space-y-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    onClick={() => send(s)}
                    className="w-full rounded-lg border border-line px-3 py-2 text-left text-sm text-navy transition hover:border-primary hover:text-primary"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            data-role={m.role}
            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
              m.role === "user"
                ? "ml-auto rounded-br-md bg-navy text-white"
                : "rounded-bl-md bg-canvas text-navy"
            }`}
          >
            {m.content}
          </div>
        ))}
        {pending && (
          <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-canvas px-4 py-3.5" aria-label="Assistant is thinking">
            {[0, 150, 300].map((delay) => (
              <span
                key={delay}
                className="size-1.5 animate-bounce rounded-full bg-muted"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        )}
        {error && (
          <p className="text-sm text-red-700">The assistant did not respond. Check your connection and send again.</p>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="border-t border-line p-4">
        <div className="flex items-end gap-2 rounded-xl border border-line bg-canvas p-2 focus-within:border-primary">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            placeholder="Ask the assistant to change the board"
            aria-label="Message"
            className="flex-1 resize-none bg-transparent px-1.5 py-1 text-sm text-navy outline-none placeholder:text-muted focus-visible:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || pending}
            aria-label="Send"
            className="grid size-9 place-items-center rounded-lg bg-secondary text-white transition hover:bg-[#62307a] disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </div>
      </form>
    </aside>
  );
}
