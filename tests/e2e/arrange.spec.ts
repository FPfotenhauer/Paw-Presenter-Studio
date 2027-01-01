import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("load-sample").click();
  await page.getByTestId("tab-tools").click();
});

const z = async (loc: import("@playwright/test").Locator): Promise<number> => Number(await loc.evaluate((e) => (e as HTMLElement).style.zIndex));

test("Ohne gewähltes Element sind Anordnen, Ausrichten und Duplizieren deaktiviert", async ({ page }) => {
  await expect(page.getByTestId("element-duplicate")).toBeDisabled();
  await expect(page.getByTestId("order-front")).toBeDisabled();
  await expect(page.getByTestId("align-left")).toBeDisabled();
  await expect(page.getByTestId("tools-need-element")).toBeVisible();
});

test("Ebenenreihenfolge: nach vorne/hinten ändert die Stapelung, nicht die DOM-Lesereihenfolge", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  await page.getByTestId("insert-shape-ellipse").click();
  const rect = preview.locator('.pps-shape[data-shape="rectangle"]');
  const ellipse = preview.locator('.pps-shape[data-shape="ellipse"]');
  expect(await z(ellipse)).toBeGreaterThan(await z(rect));
  const domOrderBefore = await preview.locator(".pps-shape").evaluateAll((els) => els.map((e) => e.getAttribute("data-shape")));

  // Ellipse ist gewählt (zuletzt eingefügt): ganz nach hinten
  await page.getByTestId("order-back").click();
  expect(await z(ellipse)).toBeLessThan(await z(rect));
  await page.getByTestId("order-front").click();
  expect(await z(ellipse)).toBeGreaterThan(await z(rect));
  await page.getByTestId("order-backward").click();
  expect(await z(ellipse)).toBeLessThan(await z(rect));
  await page.getByTestId("order-forward").click();
  expect(await z(ellipse)).toBeGreaterThan(await z(rect));
  expect(await preview.locator(".pps-shape").evaluateAll((els) => els.map((e) => e.getAttribute("data-shape")))).toEqual(domOrderBefore);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Ausrichten an der Szene", async ({ page }) => {
  await page.getByTestId("insert-shape-rectangle").click();
  const w = Number(await page.getByTestId("sel-w").inputValue());
  const h = Number(await page.getByTestId("sel-h").inputValue());
  await page.getByTestId("align-left").click();
  await expect(page.getByTestId("sel-x")).toHaveValue("0");
  await page.getByTestId("align-top").click();
  await expect(page.getByTestId("sel-y")).toHaveValue("0");
  await page.getByTestId("align-centerH").click();
  const x = Number(await page.getByTestId("sel-x").inputValue());
  await page.getByTestId("align-right").click();
  const xr = Number(await page.getByTestId("sel-x").inputValue());
  expect(xr + w).toBeGreaterThan(x + w);
  await page.getByTestId("align-bottom").click();
  const yb = Number(await page.getByTestId("sel-y").inputValue());
  await page.getByTestId("align-middleV").click();
  const ym = Number(await page.getByTestId("sel-y").inputValue());
  expect(ym).toBeLessThan(yb);
  expect(ym + h / 2).toBeGreaterThan(0);
});

test("Duplizieren per Button und Strg+D; die Kopie ist gewählt; Löschen über die Werkzeuge", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-triangle").click();
  await expect(preview.locator(".pps-shape")).toHaveCount(1);
  const idBefore = await page.locator(".edit-box[aria-pressed='true']").getAttribute("data-element-id");
  await page.getByTestId("element-duplicate").click();
  await expect(preview.locator(".pps-shape")).toHaveCount(2);
  const idAfter = await page.locator(".edit-box[aria-pressed='true']").getAttribute("data-element-id");
  expect(idAfter).not.toBe(idBefore);

  await page.locator(".edit-box[aria-pressed='true']").focus();
  await page.keyboard.press("Control+d");
  await expect(preview.locator(".pps-shape")).toHaveCount(3);
  await page.keyboard.press("Control+Shift+BracketLeft");
  await page.getByTestId("element-delete").click();
  await expect(preview.locator(".pps-shape")).toHaveCount(2);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});
