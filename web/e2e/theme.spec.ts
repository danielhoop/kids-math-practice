import { expect, test } from "@playwright/test";

test("theme follows the system until the user chooses a mode", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");

  const root = page.locator("html");
  const toggle = page.getByRole("button", { name: "Dark mode" });
  const sun = toggle.locator(".theme-sun");
  const moon = toggle.locator(".theme-moon");

  await expect(root).toHaveCSS("background-color", "rgb(32, 28, 39)");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(moon).toBeVisible();
  await expect(sun).toBeHidden();

  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("background-color", "rgb(242, 241, 245)");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(sun).toBeVisible();
  await expect(moon).toBeHidden();

  await toggle.click();
  await expect(root).toHaveCSS("color-scheme", "dark");
  await expect(moon).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(moon).toBeVisible();

  await page.emulateMedia({ colorScheme: "dark" });
  await toggle.press("Space");
  await expect(root).toHaveCSS("color-scheme", "light");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(sun).toBeVisible();
});
