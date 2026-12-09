import { describe, expect, it, vi } from "vitest";
import { api } from "./api";

function mockFetch(status: number, body?: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}

describe("api", () => {
  it("gets the board", async () => {
    const fetch = mockFetch(200, { columns: [] });
    expect(await api.getBoard()).toEqual({ columns: [] });
    expect(fetch).toHaveBeenCalledWith("/api/board", expect.objectContaining({ headers: expect.any(Object) }));
  });

  it("sends JSON bodies with the right method", async () => {
    const fetch = mockFetch(201, { id: 9, title: "T", details: "D" });
    await api.createCard(2, "T", "D");
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/cards");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ column_id: 2, title: "T", details: "D" });
  });

  it("handles 204 responses", async () => {
    mockFetch(204);
    await expect(api.deleteCard(1)).resolves.toBeUndefined();
  });

  it("throws on errors", async () => {
    mockFetch(404, { detail: "Card not found" });
    await expect(api.moveCard(1, 2, 0)).rejects.toThrow("POST /cards/1/move failed with 404");
  });
});
