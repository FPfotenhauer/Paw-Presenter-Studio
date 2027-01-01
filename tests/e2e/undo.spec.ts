import { expect, test, type Page } from "@playwright/test";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z8Dwn4GBgYGJAQoAHhgCAh6X4CYAAAAASUVORK5CYII=", "base64");
const scenes = (page: Page) => page.getByTestId("scene-item");
const boxes = (page: Page) => page.locator(".edit-box");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("load-sample").click();
});

test("Rückgängig/Wiederholen per Schaltfläche: Szene hinzufügen und löschen", async ({ page }) => {
  await expect(page.getByTestId("undo")).toBeDisabled();
  await expect(page.getByTestId("redo")).toBeDisabled();
  await page.getByTestId("add-scene").click();
  await expect(scenes(page)).toHaveCount(4);
  await expect(page.getByTestId("undo")).toBeEnabled();
  await expect(page.getByTestId("undo")).toHaveAttribute("title", /Szene hinzufügen/);

  await page.getByTestId("undo").click();
  await expect(scenes(page)).toHaveCount(3);
  await expect(page.getByTestId("undo")).toBeDisabled();
  await expect(page.getByTestId("redo")).toBeEnabled();
  await expect(page.getByTestId("redo")).toHaveAttribute("title", /Szene hinzufügen/);
  await expect(page.getByTestId("messages")).toContainText("Rückgängig gemacht: Szene hinzufügen");
  await expect(page.locator("[data-testid='scene-item'][aria-current='true']")).toHaveCount(1); // Auswahl bleibt gültig

  await page.getByTestId("redo").click();
  await expect(scenes(page)).toHaveCount(4);
  await expect(page.getByTestId("redo")).toBeDisabled();

  // Löschen der gewählten Szene lässt sich zurücknehmen; Reihenfolge bleibt
  const titles = await scenes(page).locator(".scene-name").allTextContents();
  await scenes(page).first().click();
  await page.getByTestId("scene-delete").click();
  await page.getByTestId("scene-delete-yes").click();
  await expect(scenes(page)).toHaveCount(3);
  await page.getByTestId("undo").click();
  expect(await scenes(page).locator(".scene-name").allTextContents()).toEqual(titles);
});

test("Tastatur: Strg+Z, Strg+Y und Strg+Umschalt+Z außerhalb von Eingabefeldern", async ({ page }) => {
  await page.getByTestId("add-scene").click();
  await page.getByTestId("add-scene").click();
  await expect(scenes(page)).toHaveCount(5);
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("Control+z");
  await expect(scenes(page)).toHaveCount(4);
  await page.keyboard.press("Control+z");
  await expect(scenes(page)).toHaveCount(3);
  await page.keyboard.press("Control+y");
  await expect(scenes(page)).toHaveCount(4);
  await page.keyboard.press("Control+Shift+z");
  await expect(scenes(page)).toHaveCount(5);

  // In einem Eingabefeld gilt das Browser-Rückgängig, nicht der Dokumentverlauf
  await page.getByTestId("scene-title").focus();
  await page.keyboard.press("Control+z");
  await expect(scenes(page)).toHaveCount(5);
});

test("Eine neue Änderung verwirft den Wiederholen-Zweig", async ({ page }) => {
  await page.getByTestId("add-scene").click();
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("redo")).toBeEnabled();
  await page.getByTestId("add-scene").click();
  await expect(page.getByTestId("redo")).toBeDisabled();
});

test("Schnelle Pfeiltasten-Schritte sind ein Verlaufsschritt; Elemente einfügen/löschen/gruppieren sind umkehrbar", async ({ page }) => {
  await page.getByTestId("tab-tools").click();
  await page.getByTestId("insert-shape-rectangle").click();
  const count = await boxes(page).count();
  const x0 = Number(await page.getByTestId("sel-x").inputValue());
  await boxes(page).last().focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("sel-x")).toHaveValue(String(x0 + 50));
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("sel-x")).toHaveValue(String(x0)); // alle fünf Schritte auf einmal
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("sel-x")).toHaveValue(String(x0 + 50));

  await page.getByTestId("element-duplicate").click();
  await expect(boxes(page)).toHaveCount(count + 1);
  await page.getByTestId("undo").click();
  await expect(boxes(page)).toHaveCount(count);
  await page.getByTestId("undo").click(); // Nudge
  await page.getByTestId("undo").click(); // Einfügen
  await expect(boxes(page)).toHaveCount(count - 1);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Bild einfügen ist ein einziger Schritt und nimmt auch das Medium zurück", async ({ page }) => {
  await page.getByTestId("tab-tools").click();
  const count = await boxes(page).count();
  await page.getByTestId("image-input").setInputFiles({ name: "test.png", mimeType: "image/png", buffer: PNG });
  await expect(boxes(page)).toHaveCount(count + 1);
  await page.getByTestId("undo").click();
  await expect(boxes(page)).toHaveCount(count);
  await expect(page.getByTestId("undo")).toBeDisabled(); // kein zweiter Schritt für das Medium
  await page.getByTestId("redo").click();
  await expect(boxes(page)).toHaveCount(count + 1);
  await expect(page.locator(".pps-image").last()).toBeVisible(); // Medium ist nach Wiederholen wieder da
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Beispiel laden startet einen leeren Verlauf; Designwechsel ist umkehrbar", async ({ page }) => {
  await page.getByTestId("add-scene").click();
  await expect(page.getByTestId("undo")).toBeEnabled();
  await page.getByTestId("load-sample").click();
  await expect(page.getByTestId("undo")).toBeDisabled();

  await page.getByTestId("presentation-link").click();
  const current = await page.getByTestId("design-pack").innerText();
  await page.getByTestId("presentation-design").selectOption({ index: 1 });
  await page.getByTestId("presentation-design-change").click();
  await expect(page.getByTestId("design-pack")).not.toHaveText(current);
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("design-pack")).toHaveText(current);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("In der Vorschau sind Rückgängig und Wiederholen deaktiviert", async ({ page }) => {
  await page.getByTestId("add-scene").click();
  await page.getByTestId("mode-preview").click();
  await expect(page.getByTestId("undo")).toBeDisabled();
  await page.getByTestId("mode-edit").click();
  await expect(page.getByTestId("undo")).toBeEnabled();
});
