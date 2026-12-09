import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: "http://localhost:8001", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "docker run --rm --name kanban-e2e -p 8001:8000 --env-file ../.env kanban",
    url: "http://localhost:8001/api/board",
    reuseExistingServer: false,
  },
  globalTeardown: "./e2e/teardown.ts",
});
