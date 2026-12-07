import { expect, test } from "@playwright/test";

test.describe("Android setup and correction details", () => {
  test.use({ locale: "de-CH" });

  test("table buttons precede settings and form three columns at every width", async ({
    page,
  }) => {
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("lang", "de-CH");
    for (const mode of ["multiplication", "division", "mixed"]) {
      await page.locator(`button[data-mode="${mode}"]`).click();
      const wildcard = page.getByRole("button", { name: "?", exact: true });
      await expect(wildcard).toHaveText("?");
      for (const width of [320, 768, 1200]) {
        await page.setViewportSize({ width, height: 800 });
        const tiles = page.locator(".tiles button");
        const positions = await tiles.evaluateAll((buttons) =>
          buttons.map((button) => {
            const { x, y, bottom } = button.getBoundingClientRect();
            return { x, y, bottom };
          }),
        );
        expect(positions).toHaveLength(13);
        expect(new Set(positions.slice(0, 12).map((tile) => tile.x)).size).toBe(
          3,
        );
        expect(new Set(positions.slice(0, 12).map((tile) => tile.y)).size).toBe(
          4,
        );
        expect(positions[12].x).toBe(positions[1].x);
        expect(positions[12].y).toBeGreaterThan(positions[11].y);
        const highest = await page.getByLabel("Höchste Zahl").boundingBox();
        expect(highest!.y).toBeGreaterThan(positions[12].bottom);
        for (const setting of await page.getByRole("checkbox").all()) {
          const position = await setting.boundingBox();
          expect(position!.y).toBeGreaterThan(positions[12].bottom);
        }
      }
      await page.locator("#back").click();
    }
  });

  test("Swiss German correction shows only the equation and OK with a smiley", async ({
    page,
  }) => {
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("lang", "de-CH");
    await page
      .getByRole("button", { name: "Multiplikation", exact: true })
      .click();
    await page.getByRole("button", { name: "1", exact: true }).click();
    await page.locator("#answer").fill("99");
    await page.locator("#answer").press("Enter");
    const correction = page.getByRole("dialog");
    await expect(correction.getByRole("heading")).toHaveCount(0);
    await expect(correction.locator(".dialog-equation")).toHaveText(
      /^[2-9] × 1 = [2-9]$|^1 × [2-9] = [2-9]$/,
    );
    await expect(correction.getByRole("button")).toHaveText("OK 😊");
    await correction
      .getByRole("button", { name: "OK 😊", exact: true })
      .click();
    await expect(page.locator("#retry-answer")).toBeFocused();
  });
});
