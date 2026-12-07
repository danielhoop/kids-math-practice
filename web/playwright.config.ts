import { defineConfig, devices } from "@playwright/test";

const base = process.env.STATIC_BASE || "/";
if (!/^\/(?:[a-z0-9._-]+\/)*$/i.test(base))
  throw new Error("STATIC_BASE must be a site path with a trailing slash");
const origin = "http://127.0.0.1:4173";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: origin + base,
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `node scripts/serve-fixture.mjs ${base}`,
    url: origin + base,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
    { name: "phone", use: { ...devices["Pixel 7"], locale: "en-US" } },
  ],
});
