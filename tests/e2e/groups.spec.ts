import { expect, test, type Page } from "@playwright/test";

const boxes = (page: Page) => page.locator(".edit-box");
const selected = (page: Page) => page.locator(".edit-box.selected");
const click = (page: Page, i: number, shift = false) => boxes(page).nth(i).click({ position: { x: 10, y: 10 }, ...(shift ? { modifiers: ["Shift" as const] } : {}) });

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto("/");
  await page.getByTestId("load-sample").click();
  await page.getByTestId("tab-tools").click();
  await boxes(page).first().focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  for (const s of ["rectangle", "ellipse", "triangle", "rectangle"]) await page.getByTestId(`insert-shape-${s}`).click();
  await expect(boxes(page)).toHaveCount(4);
});

const xOf = async (page: Page, i: number) => (await boxes(page).nth(i).boundingBox())!.x;

test("Gruppieren und Auflösen über die Werkzeuge; Auswahl erweitert sich auf die ganze Gruppe", async ({ page }) => {
  await expect(page.getByTestId("element-group")).toBeDisabled();
  await click(page, 0);
  await click(page, 1, true);
  await expect(page.getByTestId("element-group")).toBeEnabled();
  await expect(page.getByTestId("element-ungroup")).toBeDisabled();
  await page.getByTestId("element-group").click();
  await expect(page.locator(".edit-box[data-group-id]")).toHaveCount(2);
  await expect(page.locator(".edit-group")).toHaveCount(1);
  await expect(page.getByTestId("element-group")).toBeDisabled(); // Auswahl ist genau die Gruppe
  await expect(page.getByTestId("element-ungroup")).toBeEnabled();
  await expect(boxes(page).nth(0)).toHaveAccessibleName(/gruppiert/);

  // Klick auf ein Mitglied wählt die ganze Gruppe, ein anderes Element nur sich selbst
  await click(page, 3);
  await expect(selected(page)).toHaveCount(1);
  await click(page, 1);
  await expect(selected(page)).toHaveCount(2);
  await expect(page.getByTestId("selected-many")).toHaveText("2 Elemente gewählt");

  await page.getByTestId("element-ungroup").click();
  await expect(page.locator(".edit-box[data-group-id]")).toHaveCount(0);
  await expect(page.locator(".edit-group")).toHaveCount(0);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Gruppe bewegt sich gemeinsam; Umschalt-Klick wählt/entfernt die ganze Gruppe; Strg+G per Tastatur", async ({ page }) => {
  await click(page, 0);
  await click(page, 1, true);
  await boxes(page).nth(1).focus();
  await page.keyboard.press("Control+g");
  await expect(page.locator(".edit-group")).toHaveCount(1);

  const before = [await xOf(page, 0), await xOf(page, 1), await xOf(page, 2)];
  await click(page, 0);
  await page.keyboard.press("ArrowRight");
  const after = [await xOf(page, 0), await xOf(page, 1), await xOf(page, 2)];
  expect(after[0]! - before[0]!).toBeGreaterThan(0);
  expect(Math.abs(after[1]! - before[1]! - (after[0]! - before[0]!))).toBeLessThan(2);
  expect(after[2]).toBeCloseTo(before[2]!, 0);

  await click(page, 2);
  await click(page, 0, true);
  await expect(selected(page)).toHaveCount(3); // Element + ganze Gruppe
  await click(page, 1, true);
  await expect(selected(page)).toHaveCount(1); // Gruppe wieder heraus

  await boxes(page).nth(0).focus();
  await page.keyboard.press("Control+Shift+g");
  await expect(page.locator(".edit-group")).toHaveCount(0);
});

test("Gruppe: Ausrichten als Einheit, Duplizieren erzeugt eigene Gruppe, Löschen entfernt alle Mitglieder", async ({ page }) => {
  await click(page, 0);
  await click(page, 1, true);
  await page.getByTestId("element-group").click();
  const gap = (await xOf(page, 1)) - (await xOf(page, 0));
  await page.getByTestId("align-left").click();
  expect((await xOf(page, 1)) - (await xOf(page, 0))).toBeCloseTo(gap, 0); // Abstand in der Gruppe bleibt

  await page.getByTestId("element-duplicate").click();
  await expect(boxes(page)).toHaveCount(6);
  await expect(page.locator(".edit-group")).toHaveCount(2);

  // Die Kopien sind gewählt (eine Gruppe): Gruppe lösen, es bleibt genau eine Gruppe übrig
  await page.getByTestId("element-ungroup").click();
  await expect(page.locator(".edit-group")).toHaveCount(1);
  // Löschen einer gewählten Gruppe entfernt alle Mitglieder
  await boxes(page).nth(0).focus();
  await expect(selected(page)).toHaveCount(2);
  await page.keyboard.press("Delete");
  await expect(boxes(page)).toHaveCount(4);
  await expect(page.locator(".edit-group")).toHaveCount(0);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});
