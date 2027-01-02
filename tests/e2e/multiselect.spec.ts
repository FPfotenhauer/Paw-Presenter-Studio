import { expect, test, type Page } from "@playwright/test";

const boxes = (page: Page) => page.locator(".edit-box");
const selected = (page: Page) => page.locator(".edit-box.selected");

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto("/");
  await page.getByTestId("load-sample").click();
  await page.getByTestId("tab-tools").click();
  // Szene leeren: Strg+A wählt alles, Entf löscht die Auswahl (auch ein Mehrfach-Test für sich)
  await boxes(page).first().focus();
  await page.keyboard.press("Control+a");
  await expect(selected(page)).toHaveCount(await boxes(page).count());
  await page.keyboard.press("Delete");
  await expect(boxes(page)).toHaveCount(0);
  for (const shape of ["rectangle", "ellipse", "triangle"]) await page.getByTestId(`insert-shape-${shape}`).click();
  await expect(boxes(page)).toHaveCount(3);
});

async function xOf(page: Page, i: number): Promise<number> {
  return (await boxes(page).nth(i).boundingBox())!.x;
}

test("Umschalt/Strg+Klick ergänzt und entfernt Elemente aus der Auswahl", async ({ page }) => {
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await expect(selected(page)).toHaveCount(1);
  await expect(page.getByTestId("sel-w")).toBeVisible(); // Einzelbearbeitung
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(selected(page)).toHaveCount(2);
  await expect(page.getByTestId("selected-many")).toHaveText("2 Elemente gewählt");
  await expect(page.getByTestId("sel-w")).toHaveCount(0);
  await boxes(page).nth(2).click({ modifiers: ["Control"], position: { x: 10, y: 10 } });
  await expect(selected(page)).toHaveCount(3);
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(selected(page)).toHaveCount(2);
  // Klick ohne Modifier auf ein Mitglied wählt nur dieses
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await expect(selected(page)).toHaveCount(1);
});

test("Gummiband wählt mehrere Elemente; Klick auf leere Fläche und Escape heben die Auswahl auf", async ({ page }) => {
  const area = (await page.locator(".edit-overlay").boundingBox())!;
  await page.mouse.move(area.x + 3, area.y + 3);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width - 3, area.y + area.height - 3, { steps: 6 });
  await page.mouse.up();
  await expect(selected(page)).toHaveCount(3);
  await expect(page.getByTestId("selected-many")).toHaveText("3 Elemente gewählt");

  await page.mouse.click(area.x + 3, area.y + area.height - 4);
  await expect(selected(page)).toHaveCount(0);

  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await page.keyboard.press("Escape");
  await expect(selected(page)).toHaveCount(0);
});

test("Ziehen verschiebt die ganze Auswahl; Pfeiltasten ebenfalls", async ({ page }) => {
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  const before = [await xOf(page, 0), await xOf(page, 1), await xOf(page, 2)];
  const b0 = (await boxes(page).nth(0).boundingBox())!;
  await page.mouse.move(b0.x + 10, b0.y + 10);
  await page.mouse.down();
  await page.mouse.move(b0.x + 90, b0.y + 10, { steps: 5 });
  await page.mouse.up();
  const after = [await xOf(page, 0), await xOf(page, 1), await xOf(page, 2)];
  expect(after[0]! - before[0]!).toBeGreaterThan(40);
  expect(Math.abs(after[1]! - before[1]! - (after[0]! - before[0]!))).toBeLessThan(2);
  expect(after[2]).toBeCloseTo(before[2]!, 0); // nicht gewähltes Element bleibt stehen
  await expect(selected(page)).toHaveCount(2);

  await boxes(page).nth(0).focus();
  await page.keyboard.press("ArrowRight");
  expect(await xOf(page, 0)).toBeGreaterThan(after[0]!);
  expect(Math.abs((await xOf(page, 1)) - after[1]! - ((await xOf(page, 0)) - after[0]!))).toBeLessThan(2);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Ausrichten an der Auswahl, Verteilen (ab drei), Duplizieren und Löschen der Gruppe", async ({ page }) => {
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(page.getByTestId("distribute-horizontal")).toBeDisabled(); // nur zwei gewählt
  await page.getByTestId("align-to").selectOption("selection");
  await page.getByTestId("align-right").click();
  const r0 = (await boxes(page).nth(0).boundingBox())!;
  const r1 = (await boxes(page).nth(1).boundingBox())!;
  expect(Math.abs(r0.x + r0.width - (r1.x + r1.width))).toBeLessThan(2);

  await boxes(page).nth(2).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(page.getByTestId("distribute-horizontal")).toBeEnabled();
  await page.getByTestId("distribute-horizontal").click();
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();

  await page.getByTestId("element-duplicate").click();
  await expect(boxes(page)).toHaveCount(6);
  await expect(selected(page)).toHaveCount(3); // die Kopien sind gewählt
  await page.getByTestId("element-delete").click();
  await expect(boxes(page)).toHaveCount(3);
});

test("Gemeinsame Formatierung: Füllung, Kontur, Stärke und Größe für alle gewählten Formen; gemischte Werte", async ({ page }) => {
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await boxes(page).nth(2).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(page.getByTestId("selection-format")).toBeVisible();
  // Textfelder gibt es bei reinen Formen nicht
  await expect(page.getByTestId("fmt-role")).toHaveCount(0);

  const fills = async () => page.locator(".pps-shape").evaluateAll((els) => els.map((e) => e.querySelector("rect,ellipse,polygon")?.getAttribute("fill")));
  await page.getByTestId("fmt-fill-enabled").check(); // Füllung einschalten (Standard: keine)
  await page.getByTestId("fmt-fill").getByRole("radio").nth(1).click();
  const f = await fills();
  expect(new Set(f).size).toBe(1);
  expect(f[0]).toMatch(/^#[0-9a-fA-F]{6}$/);

  await page.getByTestId("fmt-stroke").getByRole("radio").nth(1).click();
  await page.getByTestId("fmt-stroke-width-value").fill("7");
  await page.getByTestId("fmt-stroke-width-value").blur();
  const widths = await page.locator(".pps-shape").evaluateAll((els) => els.map((e) => e.querySelector("rect,ellipse,polygon")?.getAttribute("stroke-width")));
  expect(widths).toEqual(["7", "7", "7"]);

  await page.getByTestId("fmt-width").fill("222");
  await page.getByTestId("fmt-width").blur();
  await expect(page.getByTestId("fmt-width")).toHaveValue("222");
  const sizes = await page.locator(".edit-box.selected").evaluateAll((els) => els.map((e) => (e as HTMLElement).style.width));
  expect(sizes).toEqual(["222px", "222px", "222px"]);

  // Eine abweichende Höhe macht den Wert „gemischt“
  await boxes(page).nth(0).click({ position: { x: 10, y: 10 } });
  await page.getByTestId("sel-h").fill("500");
  await page.getByTestId("sel-h").blur();
  await boxes(page).nth(1).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(page.getByTestId("fmt-height")).toHaveValue("");
  await expect(page.getByTestId("fmt-height")).toHaveAttribute("placeholder", "gemischt");
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Gemeinsame Formatierung bei Text und Markdown: Textrolle und Textfarbe; Einzeltext hat Textfarbe", async ({ page }) => {
  await page.getByTestId("insert-text").click();
  await expect(page.getByTestId("fmt-text-color")).toBeVisible();
  await page.getByTestId("insert-markdown").click();
  await boxes(page).nth(3).click({ modifiers: ["Shift"], position: { x: 10, y: 10 } });
  await expect(page.getByTestId("selected-many")).toContainText("2 Elemente");
  await page.getByTestId("fmt-role").selectOption("heading");
  await page.getByTestId("fmt-text-color").getByRole("radio").nth(2).click();
  await expect(page.getByTestId("fmt-fill")).toHaveCount(0); // keine Formen gewählt
  const colors = await page.locator(".pps-text, .pps-md").evaluateAll((els) => els.slice(-2).map((e) => (e as HTMLElement).style.color));
  expect(colors[0]).toBeTruthy();
  expect(colors[0]).toBe(colors[1]);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});
