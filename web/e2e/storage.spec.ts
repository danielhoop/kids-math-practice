import { expect, test } from "@playwright/test";

test("a failed write leaves the saved revision intact until retry", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Settings" }),
  ).toBeEnabled();
  const raw = () =>
    page.evaluate(() => localStorage.getItem("times-tables:store"));
  const before = await raw();
  await page.evaluate(() => {
    Reflect.set(window, "originalSetItem", Storage.prototype.setItem);
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page
    .getByRole("button", { name: "Multiplication", exact: true })
    .click();
  await page.getByLabel("Highest number").fill("3");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await expect(
    page.getByText("Progress could not be saved.", { exact: false }),
  ).toBeVisible();
  expect(await raw()).toBe(before);
  await page.evaluate(() => {
    Storage.prototype.setItem = Reflect.get(window, "originalSetItem");
  });
  await page.getByRole("button", { name: "Retry saving" }).click();
  await expect(page.getByRole("button", { name: "Retry saving" })).toBeHidden();
  const next = JSON.parse((await raw())!);
  expect(
    next.profilesById[next.activeProfileId].tableSetup.multiplication.highest,
  ).toBe(3);
});

test("concurrent first visits create one learner", async ({
  context,
  baseURL,
}) => {
  const tabs = await Promise.all([context.newPage(), context.newPage()]);
  await Promise.all(tabs.map((tab) => tab.goto(baseURL!)));
  const read = () =>
    JSON.parse(localStorage.getItem("times-tables:store") || "null");
  await expect.poll(() => tabs[0].evaluate(read)).not.toBeNull();
  const stores = await Promise.all(tabs.map((tab) => tab.evaluate(read)));
  expect(stores[0].activeProfileId).toBe(stores[1].activeProfileId);
  expect(Object.keys(stores[0].profilesById)).toEqual([
    stores[0].activeProfileId,
  ]);
});

test("hiding the page checkpoints the clock and hidden time does not count", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "Settings" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Stopwatch", exact: true }).click();
  await page.getByRole("button", { name: "Start stopwatch" }).click();
  await page.getByRole("button", { name: "Division", exact: true }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByLabel("Your answer").fill("9");
  await page.clock.runFor(4000);
  const setHidden = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const savedClock = () =>
    page.evaluate(() => {
      const store = JSON.parse(localStorage.getItem("times-tables:store")!);
      return store.profilesById[store.activeProfileId].clock;
    });
  await setHidden(true);
  const parked = await savedClock();
  expect(parked.elapsed).toBeGreaterThanOrEqual(4000);
  expect(parked.elapsed).toBeLessThan(5000);
  await page.clock.runFor(90000);
  expect(await savedClock()).toEqual(parked);
  await setHidden(false);
  await expect(page.getByRole("button", { name: "Retry saving" })).toBeHidden();
  await page.clock.runFor(4000);
  expect(await savedClock()).toEqual(parked);
  await page.getByLabel("Your answer").fill("99");
  await page.clock.runFor(2000);
  await page.getByRole("button", { name: "← Leave" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Leave", exact: true })
    .click();
  const resumed = await savedClock();
  expect(resumed.id).toBe(parked.id);
  expect(resumed.elapsed - parked.elapsed).toBeGreaterThanOrEqual(2000);
  expect(resumed.elapsed - parked.elapsed).toBeLessThan(3000);
});
