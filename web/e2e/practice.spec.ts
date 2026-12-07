import { test, expect } from "@playwright/test";
test("practice handles an incorrect answer and a required retry", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Multiplication", exact: true }).click();
  await page.getByLabel("Highest number").fill("1");
  await page.getByLabel("Exclude 1 and 10").uncheck();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await page.getByLabel("Your answer").fill("2");
  await page.getByRole("button", { name: "Submit" }).click();
  const correction = page.getByRole("dialog", {
    name: "1 × 1 = 1",
    exact: true,
  });
  await expect(correction).toBeVisible();
  await expect(correction.getByRole("heading")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(correction).toBeVisible();
  await correction.getByRole("button", { name: "OK 😊", exact: true }).click();
  const retry = page.getByRole("dialog", { name: "1 × 1", exact: true });
  const retryAnswer = retry.getByLabel("Your answer");
  await expect(retryAnswer).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(retry).toBeVisible();
  await retryAnswer.fill("2");
  await retryAnswer.press("Enter");
  await expect(correction).toBeVisible();
  await correction.getByRole("button", { name: "OK 😊", exact: true }).click();
  await expect(retryAnswer).toHaveValue("");
  await retryAnswer.fill("1");
  await retryAnswer.press("Enter");
  await expect(page.getByText("Question 2 of 2")).toBeVisible();
  await page.getByLabel("Your answer").fill("1");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Practice complete")).toBeVisible();
  await expect(page.getByText("1 mistake")).toBeVisible();
});
test("educator PIN with leading zero persists and gates settings", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("PIN", { exact: true }).fill("0123");
  await page.getByLabel("Confirm PIN").fill("0123");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("button", { name: "Save settings" }),
  ).toBeVisible();
  await page.getByLabel("Repeat errors").fill("5");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByRole("button", { name: "← Home" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("PIN", { exact: true }).fill("0123");
  await expect(page.getByLabel("Repeat errors")).toHaveValue("5");
});
test("stopwatch can be armed and stopped", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Stopwatch" }).click();
  await page.getByRole("button", { name: "Start stopwatch" }).click();
  await page.getByRole("button", { name: "Stopwatch" }).click();
  await expect(
    page.getByRole("button", { name: "Stop current clock" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Stop current clock" }).click();
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByText("No completed sessions yet.")).toBeVisible();
});

test("browser Back preserves a draft and confirmed leave returns to setup", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Division", exact: true }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  const answer = page.getByLabel("Your answer");
  await answer.fill("12");
  await page.goBack();
  await expect(page.getByRole("dialog")).toContainText(
    "Leave this practice set?",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Continue" })
    .click();
  await expect(answer).toHaveValue("12");
  await expect(answer).toBeFocused();
  await page.goBack();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Leave", exact: true })
    .click();
  await expect(page.getByRole("group", { name: "Table" })).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Times Tables" }),
  ).toBeVisible();
});

test("auto-enter and manual entry score a prompt once", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Subtraction", exact: true }).click();
  await page.getByLabel("Highest minuend").fill("1");
  await page.getByLabel("Lowest result").fill("0");
  await page.getByLabel("Auto-enter").check();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByLabel("Your answer").fill("0");
  await page.getByLabel("Your answer").press("Enter");
  await expect(page.getByText("Perfect round!")).toBeVisible();
  const scores = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("times-tables:store")!);
    return state.profilesById[state.activeProfileId].scores;
  });
  expect(scores).toEqual({ multiplication: {}, division: {}, mixed: {} });
});

test("production assets reload offline and reuse the same saved profile", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(page.getByText("Ready for offline practice")).toBeVisible();
  const getId = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("times-tables:store")!).activeProfileId,
    );
  const original = await getId();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Addition", exact: true }).click();
  await page.getByLabel("Highest result").fill("2");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByLabel("Your answer").fill("2");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Perfect round!")).toBeVisible();
  await context.setOffline(false);
  expect(await getId()).toBe(original);
});

test("two tabs share one profile and hand off the write lock", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Retry saving" })).toBeHidden();
  const readId = () =>
    JSON.parse(localStorage.getItem("times-tables:store")!).activeProfileId;
  const original = await page.evaluate(readId);
  const second = await context.newPage();
  await second.goto("./");
  expect(await second.evaluate(readId)).toBe(original);
  await page.close();
  await expect(
    second.getByRole("button", { name: "Retry saving" }),
  ).toBeHidden();
  await second.getByRole("button", { name: "Settings" }).click();
  await expect(second.getByLabel("PIN", { exact: true })).toBeVisible();
});

test("an expired timer produces one shared history record and leaves practice usable", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Settings" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Timer", exact: true }).click();
  await page.getByLabel("Minutes").fill("1");
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.getByRole("button", { name: "Division", exact: true }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByLabel("Your answer").fill("99");
  await page.clock.runFor(29000);
  await page.getByRole("button", { name: "Submit" }).click();
  const correction = page
    .getByRole("dialog")
    .filter({ has: page.getByRole("button", { name: "OK 😊" }) });
  await correction.getByRole("button", { name: "OK 😊" }).click();
  await page.clock.runFor(20000);
  const retryAnswer = page.getByRole("dialog").getByLabel("Your answer");
  await retryAnswer.fill("99");
  await retryAnswer.press("Enter");
  await page.clock.runFor(15000);
  const expiry = page.getByRole("dialog").filter({ hasText: "Time is up!" });
  await expect(expiry).toBeVisible();
  await expiry.getByRole("button", { name: "Continue" }).click();
  await expect(correction).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Stopwatch", exact: true }).click();
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("Timer · 1:00");
});

test("all eight languages render localized setup and errors", async ({
  browser,
  baseURL,
}) => {
  const examples = [
    ["en-US", "Times Tables", "Addition"],
    ["de-CH", "", "Addition"],
    ["de-DE", "", "Addition"],
    ["de-AT", "", "Addition"],
    ["es-ES", "", "Suma"],
    ["fr-FR", "", "Addition"],
    ["it-IT", "", "Addizione"],
    ["nl-NL", "", "Optellen"],
  ];
  for (const [locale, title, operation] of examples) {
    const context = await browser.newContext({ locale });
    try {
      const page = await context.newPage();
      await page.goto(baseURL!);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      if (title)
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await page.getByRole("button", { name: operation, exact: true }).click();
      await page.locator("form button").click();
      await expect(page.locator("#error")).not.toBeEmpty();
    } finally {
      await context.close();
    }
  }
});

for (const repetitions of [0, 2]) {
  test(`errors-only review respects ${repetitions} repetitions`, async ({ page }) => {
    await page.goto("./");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByLabel("PIN", { exact: true }).fill("1234");
    await page.getByLabel("Confirm PIN").fill("1234");
    await page.getByRole("button", { name: "Continue" }).click();
    const mix = page.getByLabel("Mix correct calculations into review");
    await expect(mix).toBeChecked();
    await mix.uncheck();
    await page.getByLabel("Repeat errors").fill(String(repetitions));
    await page.getByRole("button", { name: "Save settings" }).click();
    await page.getByRole("button", { name: "← Home" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Multiplication", exact: true }).click();
    await page.getByLabel("Highest number").fill("1");
    await page.getByLabel("Exclude 1 and 10").uncheck();
    await page.getByRole("button", { name: "1", exact: true }).click();
    await page.getByLabel("Your answer").fill("2");
    await page.getByRole("button", { name: "Submit" }).click();
    await page.getByRole("dialog", { name: "1 × 1 = 1" }).getByRole("button", { name: "OK 😊" }).click();
    const retry = page.getByRole("dialog", { name: "1 × 1", exact: true });
    await retry.getByLabel("Your answer").fill("1");
    await retry.getByRole("button", { name: "Submit" }).click();
    for (let i = 0; i < repetitions; i++) {
      await expect(page.getByText(`Question ${i + 2} of ${repetitions + 1}`)).toBeVisible();
      await page.getByLabel("Your answer").fill("1");
      await page.getByRole("button", { name: "Submit" }).click();
    }
    await expect(page.getByText("Practice complete")).toBeVisible();
  });
}
