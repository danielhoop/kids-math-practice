import { test, expect, type Page } from "@playwright/test";

async function solve(page: Page): Promise<void> {
  const equation = await page.locator(".equation").innerText();
  const [, left, sign, right] = /^(\d+) ([+×÷-]) (\d+) = \?$/.exec(equation)!;
  const a = Number(left),
    b = Number(right);
  const value =
    sign === "+" ? a + b : sign === "-" ? a - b : sign === "×" ? a * b : a / b;
  const input = page.getByLabel("Your answer");
  await input.fill(String(value));
  await input.press("Enter");
}

test("all arithmetic modes reach results, including shortened wildcard review", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Settings" }),
  ).toBeEnabled();
  for (const [mode, rounds] of [
    ["Addition", 1],
    ["Subtraction", 1],
    ["Multiplication", 2],
    ["Division", 2],
    ["Mixed", 4],
    ["Wildcard", 1],
  ] as const) {
    await page
      .getByRole("button", {
        name: mode === "Wildcard" ? "Multiplication" : mode,
        exact: true,
      })
      .click();
    if (mode === "Addition") {
      await page.getByLabel("Highest result").fill("2");
    } else if (mode === "Subtraction") {
      await page.getByLabel("Highest minuend").fill("1");
      await page.getByLabel("Lowest result").fill("0");
    } else {
      await page.getByLabel("Highest number").fill("1");
      await page.getByLabel("Exclude 1 and 10").uncheck();
    }
    const start =
      mode === "Addition" || mode === "Subtraction"
        ? "Start"
        : mode === "Wildcard"
          ? "?"
          : "1";
    await page.getByRole("button", { name: start, exact: true }).click();
    for (let i = 0; i < rounds; i++) await solve(page);
    await expect(page.getByText("Perfect round!")).toBeVisible();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    if (mode === "Wildcard")
      await expect(
        page.getByRole("button", { name: "?", exact: true }),
      ).toContainText("🏆🏆🏆");
    await page.getByRole("button", { name: "← Home" }).click();
  }
});

test("educator restrictions, hints and custom signs affect practice after reload", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("PIN", { exact: true }).fill("005");
  await page.getByLabel("Confirm PIN").fill("005");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Multiplication sign").selectOption("·");
  await page.getByLabel("Division sign").selectOption(":");
  const strategy = page.getByRole("group", { name: "Strategy hints" });
  await strategy.getByLabel("Multiplication", { exact: true }).uncheck();
  const tables = page.getByRole("group", {
    name: "Division · Table",
    exact: true,
  });
  for (const box of await tables.getByRole("checkbox").all())
    await box.uncheck();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Division", exact: true }).click();
  await expect(
    page
      .getByRole("group", { name: "Table" })
      .getByRole("button", { name: "?", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "4", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "← Home" }).click();
  await page
    .getByRole("button", { name: "Multiplication", exact: true })
    .click();
  await page.getByLabel("Highest number").fill("1");
  await page.getByLabel("Exclude 1 and 10").uncheck();
  await page.getByRole("button", { name: "12", exact: true }).click();
  await expect(page.locator(".equation")).toContainText("·");
  await expect(
    page.getByRole("button", { name: "Hint", exact: true }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Leading digits" }).click();
  await expect(page.getByLabel("Your answer")).toHaveValue("1");
  await expect(
    page.getByRole("button", { name: "Leading digits" }),
  ).toBeDisabled();
});

test("compact layouts keep the equation, answer and submit within the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Addition", exact: true }).click();
  await page.getByLabel("Highest result").fill("2147483647");
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByLabel("Your answer").focus();
  await expect(page.getByLabel("Your answer")).toBeFocused();
  await expect(page.getByRole("button", { name: "Submit" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
