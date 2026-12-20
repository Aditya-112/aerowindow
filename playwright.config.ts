import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: process.platform === "win32" ? 1 : 2,
  expect: { timeout: 10000 },
  use: {
    baseURL: "http://127.0.0.1:5174",
    trace: "retain-on-failure",
    launchOptions: { channel: "chrome" },
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        launchOptions: { channel: "chrome" },
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5174",
    reuseExistingServer: false,
    env: {
      DATA_MODE: "demo",
      PLAN_TEST_MODE: "1",
      BEDROCK_MODEL_ID: "",
      REPOSITORY: "local",
      WEB_PORT: "5174",
      PORT: "3002",
      VITE_DEV_API_TARGET: "http://127.0.0.1:3002",
      VITE_AUTH_AUTHORITY: "",
      VITE_AUTH_CLIENT_ID: "",
      VITE_API_URL: "",
    },
  },
  reporter: "list",
});
