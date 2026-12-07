import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { extname } from "node:path";
import type { AddressInfo } from "node:net";

test("an update waits for the active round and preserves the saved profile", async ({
  browser,
  baseURL,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "The update lifecycle is exercised on desktop Chromium.",
  );
  test.skip(
    !!process.env.STATIC_BASE,
    "This fixture serves its own site at the origin root.",
  );
  let updated = false;
  const types: Record<string, string> = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
  };
  const server = createServer(async (req, res) => {
    const file = req.url === "/" ? "/index.html" : req.url!;
    if (!/^\/(?:index\.html|sw\.js|assets\/[a-zA-Z0-9_.-]+)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const original = await fetch(new URL(file, baseURL));
    if (!original.ok) return res.writeHead(original.status).end();
    let body = await original.text();
    if (updated && file === "/index.html")
      body = body.replace("<head>", '<head><meta name="release" content="2">');
    if (updated && file === "/sw.js")
      body = body.replace(/const CACHE = (.*);/, 'const CACHE = $1 + "-2";');
    res
      .writeHead(200, {
        "Content-Type": types[extname(file)],
        "Cache-Control": "no-cache",
      })
      .end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(origin);
    await expect(page.getByText("Ready for offline practice")).toBeVisible();
    const profile = await page.evaluate(() => {
      const key = "times-tables:store";
      return JSON.parse(localStorage.getItem(key)!).activeProfileId as string;
    });
    await page.getByRole("button", { name: "Division", exact: true }).click();
    await page.getByRole("button", { name: "4", exact: true }).click();
    await page.getByLabel("Your answer").fill("77");
    updated = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect
      .poll(() =>
        page.evaluate(
          async () => !!(await navigator.serviceWorker.ready).waiting,
        ),
      )
      .toBe(true);
    await expect(page.getByLabel("Your answer")).toHaveValue("77");
    await page.close();
    const next = await context.newPage();
    await expect
      .poll(async () => {
        await next.goto(origin);
        const version = await next.locator("meta[name=release]").count();
        if (!version) await next.goto("about:blank");
        return version;
      })
      .toBe(1);
    await expect(
      next.getByRole("button", { name: "Settings" }),
    ).toBeEnabled();
    expect(
      await next.evaluate(
        () =>
          JSON.parse(localStorage.getItem("times-tables:store")!)
            .activeProfileId,
      ),
    ).toBe(profile);
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

