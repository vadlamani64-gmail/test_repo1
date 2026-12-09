import { expect, test, type Locator, type Page } from "@playwright/test";

const column = (page: Page, name: string) => page.getByRole("region", { name });

async function drag(page: Page, source: Locator, target: Locator, offsetY = 0) {
  await source.scrollIntoViewIfNeeded();
  const from = (await source.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + offsetY, { steps: 20 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Product roadmap" })).toBeVisible();
});

test("loads the board with five columns and dummy data", async ({ page }) => {
  await expect(page.getByRole("region")).toHaveCount(5);
  for (const name of ["Backlog", "To Do", "In Progress", "Review", "Done"]) {
    await expect(column(page, name)).toBeVisible();
  }
  await expect(column(page, "Backlog").getByText("Customer interview synthesis")).toBeVisible();
});

test("renames a column and keeps it after reload", async ({ page }) => {
  await page.getByRole("button", { name: "Rename column In Progress" }).click();
  await page.getByRole("textbox", { name: "Column name" }).fill("Doing");
  await page.keyboard.press("Enter");
  await expect(column(page, "Doing")).toBeVisible();
  await page.reload();
  await expect(column(page, "Doing")).toBeVisible();
});

test("adds and deletes a card", async ({ page }) => {
  const todo = column(page, "To Do");
  await todo.getByRole("button", { name: "Add card" }).click();
  await todo.getByRole("textbox", { name: "Card title" }).fill("Write launch post");
  await todo.getByRole("textbox", { name: "Card details" }).fill("Draft for the blog");
  await todo.getByRole("button", { name: "Add card" }).click();
  await expect(todo.getByText("Write launch post")).toBeVisible();

  await page.reload();
  await expect(column(page, "To Do").getByText("Draft for the blog")).toBeVisible();

  const card = column(page, "To Do").locator("li").filter({ hasText: "Write launch post" });
  await card.hover();
  await card.getByRole("button", { name: "Delete Write launch post" }).click();
  await expect(page.getByText("Write launch post")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Product roadmap" })).toBeVisible();
  await expect(page.getByText("Write launch post")).toHaveCount(0);
});

test("drags a card to another column and keeps it after reload", async ({ page }) => {
  const card = column(page, "Backlog").locator("li").filter({ hasText: "Accessibility audit" });
  await drag(page, card, column(page, "Review").getByRole("list"));
  await expect(column(page, "Review").getByText("Accessibility audit")).toBeVisible();
  await expect(column(page, "Backlog").getByText("Accessibility audit")).toHaveCount(0);
  await page.reload();
  await expect(column(page, "Review").getByText("Accessibility audit")).toBeVisible();
});

test("reorders cards within a column", async ({ page }) => {
  const done = column(page, "Done");
  const titles = done.getByRole("heading", { level: 3 });
  await expect(titles).toHaveText(["Design system tokens", "SSO with Google"]);
  const second = done.locator("li").filter({ hasText: "SSO with Google" });
  const first = done.locator("li").filter({ hasText: "Design system tokens" });
  await drag(page, second, first, -10);
  await expect(titles).toHaveText(["SSO with Google", "Design system tokens"]);
  await page.reload();
  await expect(column(page, "Done").getByRole("heading", { level: 3 })).toHaveText([
    "SSO with Google",
    "Design system tokens",
  ]);
});

test("drags a card into an empty column", async ({ page }) => {
  const todo = column(page, "To Do");
  for (const title of ["Onboarding checklist", "Email digest template"]) {
    await todo.locator("li").filter({ hasText: title }).hover();
    await todo.getByRole("button", { name: `Delete ${title}` }).click();
  }
  await expect(todo.locator("li")).toHaveCount(0);
  const card = column(page, "Backlog").locator("li").filter({ hasText: "Pricing page refresh" });
  await drag(page, card, todo.getByRole("list"));
  await expect(todo.getByText("Pricing page refresh")).toBeVisible();
  await page.reload();
  await expect(column(page, "To Do").getByText("Pricing page refresh")).toBeVisible();
});

test("the assistant opens full screen on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Ask AI" }).click();
  const panel = page.getByRole("complementary", { name: "AI assistant" });
  await expect(panel).toBeVisible();
  expect((await panel.boundingBox())?.width).toBe(390);
  await page.getByRole("button", { name: "Close assistant" }).click();
  await expect(panel).toHaveCount(0);
});

test("the AI assistant changes the board", async ({ page }) => {
  await page.getByRole("button", { name: "Ask AI" }).click();
  await page
    .getByRole("textbox", { name: "Message" })
    .fill("Create a card titled 'Plan beta party' in the Backlog column, and move 'Mobile navigation' to Done.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("[data-role=assistant]")).toBeVisible({ timeout: 45_000 });
  await expect(column(page, "Backlog").getByText("Plan beta party")).toBeVisible();
  await expect(column(page, "Done").getByText("Mobile navigation")).toBeVisible();
  await page.reload();
  await expect(column(page, "Backlog").getByText("Plan beta party")).toBeVisible();
});
