import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, type Board } from "@/lib/api";
import { KanbanApp } from "./KanbanApp";

const board: Board = {
  columns: [
    { id: 1, title: "Backlog", cards: [{ id: 1, title: "First card", details: "Some details" }] },
    { id: 2, title: "To Do", cards: [] },
    { id: 3, title: "In Progress", cards: [] },
    { id: 4, title: "Review", cards: [] },
    { id: 5, title: "Done", cards: [{ id: 2, title: "Shipped", details: "" }] },
  ],
};

beforeEach(() => {
  vi.spyOn(api, "getBoard").mockResolvedValue(structuredClone(board));
});

async function renderApp() {
  render(<KanbanApp />);
  await screen.findByText("First card");
}

describe("KanbanApp", () => {
  it("renders five columns with cards and a count", async () => {
    await renderApp();
    expect(screen.getAllByRole("region")).toHaveLength(5);
    expect(screen.getByText("Some details")).toBeInTheDocument();
    expect(screen.getByText("2 cards across 5 stages")).toBeInTheDocument();
  });

  it("shows an error when the board fails to load", async () => {
    vi.mocked(api.getBoard).mockRejectedValue(new Error("down"));
    render(<KanbanApp />);
    expect(await screen.findByText(/Could not load the board/)).toBeInTheDocument();
  });

  it("renames a column", async () => {
    const rename = vi.spyOn(api, "renameColumn").mockResolvedValue({ id: 1, title: "Ideas", cards: [] });
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Rename column Backlog" }));
    const input = screen.getByRole("textbox", { name: "Column name" });
    await userEvent.clear(input);
    await userEvent.type(input, "Ideas{Enter}");
    expect(rename).toHaveBeenCalledWith(1, "Ideas");
    expect(screen.getByRole("region", { name: "Ideas" })).toBeInTheDocument();
  });

  it("cancels a rename with Escape", async () => {
    const rename = vi.spyOn(api, "renameColumn");
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Rename column Backlog" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Column name" }), "zzz{Escape}");
    expect(rename).not.toHaveBeenCalled();
    expect(screen.getByRole("region", { name: "Backlog" })).toBeInTheDocument();
  });

  it("adds a card", async () => {
    const create = vi.spyOn(api, "createCard").mockResolvedValue({ id: 10, title: "New task", details: "More" });
    await renderApp();
    const todo = screen.getByRole("region", { name: "To Do" });
    await userEvent.click(within(todo).getByRole("button", { name: "Add card" }));
    await userEvent.type(within(todo).getByRole("textbox", { name: "Card title" }), "New task");
    await userEvent.type(within(todo).getByRole("textbox", { name: "Card details" }), "More");
    await userEvent.click(within(todo).getByRole("button", { name: "Add card" }));
    expect(create).toHaveBeenCalledWith(2, "New task", "More");
    expect(await within(todo).findByText("New task")).toBeInTheDocument();
  });

  it("keeps the form open with a message when adding fails", async () => {
    vi.spyOn(api, "createCard").mockRejectedValue(new Error("fail"));
    await renderApp();
    const todo = screen.getByRole("region", { name: "To Do" });
    await userEvent.click(within(todo).getByRole("button", { name: "Add card" }));
    await userEvent.type(within(todo).getByRole("textbox", { name: "Card title" }), "X{Enter}");
    expect(await within(todo).findByText("Could not add the card. Try again.")).toBeInTheDocument();
  });

  it("deletes a card", async () => {
    const del = vi.spyOn(api, "deleteCard").mockResolvedValue(undefined);
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Delete First card" }));
    expect(del).toHaveBeenCalledWith(1);
    expect(screen.queryByText("First card")).not.toBeInTheDocument();
  });

  it("reloads the board when a delete fails", async () => {
    vi.spyOn(api, "deleteCard").mockRejectedValue(new Error("fail"));
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Delete First card" }));
    expect(await screen.findByText("First card")).toBeInTheDocument();
    expect(api.getBoard).toHaveBeenCalledTimes(2);
  });

  it("chats with the assistant and applies the returned board", async () => {
    const updated = structuredClone(board);
    updated.columns[1].cards.push({ id: 3, title: "From AI", details: "" });
    const chat = vi.spyOn(api, "chat").mockResolvedValue({ reply: "Added it.", board: updated });
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Message" }), "Add From AI to To Do{Enter}");
    expect(await screen.findByText("Added it.")).toBeInTheDocument();
    expect(chat).toHaveBeenCalledWith([{ role: "user", content: "Add From AI to To Do" }]);
    expect(within(screen.getByRole("region", { name: "To Do" })).getByText("From AI")).toBeInTheDocument();
  });

  it("sends conversation history and shows errors", async () => {
    const chat = vi
      .spyOn(api, "chat")
      .mockResolvedValueOnce({ reply: "Hi.", board })
      .mockRejectedValueOnce(new Error("fail"));
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.click(screen.getByRole("button", { name: "Rename Review to QA" }));
    await screen.findByText("Hi.");
    await userEvent.type(screen.getByRole("textbox", { name: "Message" }), "again{Enter}");
    expect(await screen.findByText(/The assistant did not respond/)).toBeInTheDocument();
    expect(chat).toHaveBeenLastCalledWith([
      { role: "user", content: "Rename Review to QA" },
      { role: "assistant", content: "Hi." },
      { role: "user", content: "again" },
    ]);
  });

  it("closes the assistant", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.click(screen.getByRole("button", { name: "Close assistant" }));
    expect(screen.queryByRole("complementary", { name: "AI assistant" })).not.toBeInTheDocument();
  });
});
