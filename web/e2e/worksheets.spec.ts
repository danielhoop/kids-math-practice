import { expect, test } from "@playwright/test";

test("addition saves its addend count and auto-confirms the worksheet", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Addition", exact: true }).click();
  await page.locator("[name=highest]").fill("1");
  await page.getByLabel("Number of addends").fill("5");
  await page.getByLabel("Detailed mode").check();
  await page.getByLabel("Auto-enter").check();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator(".worksheet input")).toBeFocused();
  await page.keyboard.press("5");
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Number of addends")).toHaveValue("5");
  await expect(page.getByLabel("Detailed mode")).toBeChecked();
});

test("subtraction accepts a negative limit and requires manual worksheet confirmation", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Subtraction", exact: true }).click();
  await page.locator("[name=highest]").fill("2");
  await page.locator("[name=lowest]").fill("-1");
  await page.getByLabel("Detailed mode").check();
  await page.getByLabel("Auto-enter").check();
  await page.getByRole("button", { name: "Start" }).click();
  for (let i = 0; i < 4; i++) {
    const expression = await page.locator(".equation").textContent();
    const [, left, right] = /^(\d+) - (\d+)/.exec(expression!)!;
    const result = Number(left) - Number(right);
    if (result < 0) {
      await page.getByRole("button", { name: "Result sign" }).click();
      await page.locator(".worksheet input").focus();
    }
    await page.keyboard.press(String(Math.abs(result)));
    await expect(page.locator("#question-progress")).toHaveText(`Question ${i + 1} of 4`);
    await page.getByRole("button", { name: "Submit" }).click();
  }
  await expect(page.getByText("Perfect round!")).toBeVisible();
});

test("written multiplication defaults to carry-first entry and remembers when it is disabled", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Multiplication practice" }).click();
  await page.locator("[name=minimum]").fill("5");
  await page.locator("[name=highest]").fill("5");
  await page.getByLabel("Detailed mode").check();
  await page.getByLabel("Auto-enter").check();
  const carryFirst = page.getByLabel("Enter the carry before the main digit");
  await expect(carryFirst).toBeChecked();
  const start = page.getByRole("button", { name: "Start" });
  const result = page.getByRole("heading", { name: "Practice complete" });
  const continueButton = page.getByRole("button", { name: "Continue" });

  await start.click();
  await page.keyboard.press("2");
  await expect(page.locator(".worksheet input").first()).toHaveValue("2");
  await expect(result).toBeHidden();
  await page.keyboard.press("5");
  await expect(result).toBeVisible();
  await expect(page.getByText("Perfect round!")).toBeVisible();
  await continueButton.click();

  await carryFirst.uncheck();
  await start.click();
  await page.keyboard.press("5");
  await page.keyboard.press("2");
  await expect(result).toBeVisible();
  await expect(page.getByText("Perfect round!")).toBeVisible();
  await continueButton.click();
  await expect(carryFirst).not.toBeChecked();
});

test("written multiplication resets the carry and checks the shifted rows", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Multiplication practice" }).click();
  await page.locator("[name=minimum]").fill("89");
  await page.locator("[name=highest]").fill("89");
  await page.locator("[name=highestResult]").fill("7921");
  await page.getByLabel("Detailed mode").check();
  await page.getByLabel("Early error detection").check();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#question-progress")).toHaveText("Question 1 of 1");
  const top = page.locator("[data-multiplicand-place]");
  const bottom = page.locator("[data-active-stage]");
  const carry = page.locator(".work-carry:visible input");
  const firstCarryCell = page.locator(".work-carry:visible").first();
  const firstPosition = await firstCarryCell.evaluate((element) => ({
    row: Number(element.style.gridRow),
    col: Number.parseInt(element.style.gridColumn),
  }));
  await expect(top.filter({ hasText: "9" })).toHaveClass(/active-multiplier/);
  await expect(bottom.filter({ hasText: "9" })).toHaveClass(/active-multiplier/);
  await expect(carry).toBeFocused();
  await page.keyboard.press("8");
  await expect(top.filter({ hasText: "9" })).toHaveClass(/active-multiplier/);
  await page.keyboard.press("1");
  await expect(top.filter({ hasText: "8" })).toHaveClass(/active-multiplier/);
  await page.keyboard.press("8");
  await expect(carry).toHaveValue("8");
  await page.keyboard.press("0");
  await expect(carry).toHaveValue("");
  await expect(carry).toBeFocused();
  await expect(firstCarryCell).toHaveCSS("padding", "0px");
  await expect(firstCarryCell).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(carry).toHaveCSS("outline-style", "none");
  const secondPosition = await firstCarryCell.evaluate((element) => ({
    row: Number(element.style.gridRow),
    col: Number.parseInt(element.style.gridColumn),
  }));
  expect(secondPosition).toEqual({ row: firstPosition.row + 1, col: firstPosition.col - 1 });
  const spacing = await page.locator(".worksheet").evaluate((grid) => {
    const mainFields = Array.from(grid.querySelectorAll<HTMLElement>(".work-cell:not(.work-carry)"));
    const atRow = (row: number) => mainFields.find((field) => Number(field.style.gridRow) === row)!.getBoundingClientRect();
    const first = atRow(4), second = atRow(5);
    const carry = grid.querySelector<HTMLElement>(".work-carry-next-row:not([hidden])")!.getBoundingClientRect();
    return { gap: second.top - first.bottom, carryTop: carry.top, carryBottom: carry.bottom, firstBottom: first.bottom, secondTop: second.top };
  });
  expect(spacing.gap).toBeGreaterThanOrEqual(10);
  expect(spacing.carryTop).toBeLessThan(spacing.firstBottom);
  expect(spacing.carryBottom).toBeGreaterThan(spacing.secondTop);
  await expect(top.filter({ hasText: "9" })).toHaveClass(/active-multiplier/);
  await expect(bottom.filter({ hasText: "8" })).toHaveClass(/active-multiplier/);
  for (const digit of "72710102097") await page.keyboard.press(digit);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();
  await expect(page.getByText("Perfect round!")).toBeVisible();
});

test("written division checks the work and retries on the worksheet", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Division practice" }).click();
  await page.locator("[name=highest]").fill("1");
  await page.locator("[name=maxDivisor]").fill("1");
  await page.getByLabel("Early error detection").check();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByLabel("Quotient")).toBeFocused();
  for (const digit of "120") await page.keyboard.press(digit);
  await expect(page.locator('[data-feedback="wrong"] input')).toHaveValue("2");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.locator('dialog[data-dialog="correction"] button').click();
  await expect(page.getByLabel("Quotient")).toHaveValue("");
  for (const digit of "110") await page.keyboard.press(digit);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeVisible();
});

test("simple division can automatically confirm quotients with remainders", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Division practice" }).click();
  await page.locator("[name=highest]").fill("4");
  await page.locator("[name=maxDivisor]").fill("3");
  await page.getByLabel("Allow remainders").check();
  await page.getByLabel("Detailed mode").uncheck();
  await page.getByLabel("Auto-enter").check();
  await page.getByRole("button", { name: "Start" }).click();
  let sawRemainder = false;
  for (let i = 1; i <= 6; i++) {
    await expect(page.locator("#question-progress")).toHaveText(`Question ${i} of 6`);
    const [, left, right] = /^(\d+) ÷ (\d+)/.exec((await page.locator(".equation").textContent())!)!;
    const divisor = Number(right), dividend = Number(left);
    sawRemainder ||= dividend % divisor > 0;
    await page.keyboard.press(String(Math.floor(dividend / divisor)));
    await expect(page.getByRole("textbox", { name: "Remainder" })).toBeFocused();
    await page.keyboard.press(String(dividend % divisor));
  }
  expect(sawRemainder).toBe(true);
  await expect(page.getByText("Perfect round!")).toBeVisible();
});


