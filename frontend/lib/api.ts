export type Card = { id: number; title: string; details: string };
export type Column = { id: number; title: string; cards: Card[] };
export type Board = { columns: Column[] };
export type ChatMessage = { role: "user" | "assistant"; content: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${path} failed with ${res.status}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  getBoard: () => request<Board>("/board"),
  renameColumn: (columnId: number, title: string) =>
    request<Column>(`/columns/${columnId}`, { method: "PATCH", body: JSON.stringify({ title }) }),
  createCard: (columnId: number, title: string, details: string) =>
    request<Card>("/cards", {
      method: "POST",
      body: JSON.stringify({ column_id: columnId, title, details }),
    }),
  deleteCard: (cardId: number) => request<void>(`/cards/${cardId}`, { method: "DELETE" }),
  moveCard: (cardId: number, columnId: number, position: number) =>
    request<Board>(`/cards/${cardId}/move`, {
      method: "POST",
      body: JSON.stringify({ column_id: columnId, position }),
    }),
  chat: (messages: ChatMessage[]) =>
    request<{ reply: string; board: Board }>("/chat", {
      method: "POST",
      body: JSON.stringify({ messages }),
    }),
};
