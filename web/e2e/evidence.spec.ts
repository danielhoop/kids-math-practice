import { test, expect } from "@playwright/test";

test("captures the parity reference screens", async ({ page }, info) => {
  test.skip(
    process.env.CAPTURE_PARITY !== "1",
    "Set CAPTURE_PARITY=1 to collect screenshots.",
  );
  const shot = async (name: string) => {
    const path = info.outputPath(name + ".png");
    await page.screenshot({ path, fullPage: true });
    await info.attach(name, { path, contentType: "image/png" });
  };
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Settings" }),
  ).toBeEnabled();
  await shot("home");
  await page.getByRole("button", { name: "Multiplication", exact: true }).click();
  await shot("setup");
  await page.getByLabel("Highest number").fill("1");
  await page.getByLabel("Exclude 1 and 10").uncheck();
  await page.getByRole("button", { name: "1", exact: true }).click();
  await expect(page.getByLabel("Your answer")).toBeFocused();
  await shot("practice-focused");
  await page.getByLabel("Your answer").fill("2");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shot("correction");
  await page.getByRole("dialog").getByRole("button", { name: "OK 😊" }).click();
  const retry = page.getByRole("dialog").getByLabel("Your answer");
  await retry.fill("1");
  await retry.press("Enter");
  await page.getByLabel("Your answer").fill("1");
  await page.getByLabel("Your answer").press("Enter");
  await expect(page.getByText("1 mistake")).toBeVisible();
  await shot("results");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "← Home" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("PIN", { exact: true }).fill("001");
  await page.getByLabel("Confirm PIN").fill("001");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("button", { name: "Save settings" }),
  ).toBeVisible();
  await shot("educator-settings");
  await page.getByRole("button", { name: "← Home" }).click();
  await page.getByRole("button", { name: "Timer", exact: true }).click();
  await page.getByRole("button", { name: "History" }).click();
  await shot("history");
});
