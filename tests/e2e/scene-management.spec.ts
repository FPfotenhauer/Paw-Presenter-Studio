import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openSample } from "./helpers";

const items = (page: Page) => page.getByTestId("scene-item");
const titles = async (page: Page) => (await items(page).locator(".scene-name").allTextContents()).map((s) => s.trim());

test.describe("Szenen verwalten (linke Spalte)", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await openSample(page, "slides", testInfo);
    await page.getByTestId("tab-scenes").click();
  });

  test("Schaltflächen: hinzufügen, duplizieren, verschieben, löschen mit Bestätigung", async ({ page }) => {
    const start = await titles(page);
    expect(start).toHaveLength(3);

    await page.getByTestId("add-scene").click();
    await expect(items(page)).toHaveCount(4);
    await expect(items(page).last()).toHaveAttribute("aria-current", "true");

    await items(page).first().click();
    await page.getByTestId("scene-duplicate").click();
    await expect(items(page)).toHaveCount(5);
    expect((await titles(page))[1]).toBe(`${start[0]} (Kopie)`);
    await expect(items(page).nth(1)).toHaveAttribute("aria-current", "true"); // Kopie ist gewählt

    await page.getByTestId("scene-down").click();
    expect((await titles(page))[2]).toBe(`${start[0]} (Kopie)`);
    await page.getByTestId("scene-up").click();
    await page.getByTestId("scene-up").click();
    expect((await titles(page))[0]).toBe(`${start[0]} (Kopie)`);
    await expect(page.getByTestId("scene-up")).toBeDisabled();

    // Löschen: erst Bestätigung, Abbrechen ändert nichts
    await page.getByTestId("scene-delete").click();
    await page.getByTestId("scene-delete-no").click();
    await expect(items(page)).toHaveCount(5);
    await page.getByTestId("scene-delete").click();
    await page.getByTestId("scene-delete-yes").click();
    await expect(items(page)).toHaveCount(4);
    // Nachbarszene ist gewählt, kein Fehler, keine Diagnosen
    await expect(page.locator("[data-testid='scene-item'][aria-current='true']")).toHaveCount(1);
    await expect(page.getByTestId("no-diagnostics")).toBeVisible();
  });

  test("Rechtsklick öffnet das Kontextmenü mit denselben Aktionen; Escape schließt es", async ({ page }) => {
    const start = await titles(page);
    await items(page).nth(1).click({ button: "right" });
    const menu = page.getByTestId("scene-menu");
    await expect(menu).toBeVisible();
    await expect(items(page).nth(1)).toHaveAttribute("aria-current", "true");
    await expect(menu.getByRole("menuitem")).toHaveCount(4);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    await items(page).nth(1).click({ button: "right" });
    await page.getByTestId("menu-up").click();
    expect((await titles(page))[0]).toBe(start[1]);

    await items(page).nth(0).click({ button: "right" });
    await expect(page.getByTestId("menu-up")).toBeDisabled();
    await page.getByTestId("menu-duplicate").click();
    await expect(items(page)).toHaveCount(4);

    await items(page).nth(2).click({ button: "right" });
    await page.getByTestId("menu-delete").click();
    await expect(page.getByTestId("scene-delete-confirm")).toBeVisible();
    await page.getByTestId("scene-delete-yes").click();
    await expect(items(page)).toHaveCount(3);
  });

  test("Tastatur: Alt+Pfeil verschiebt, Entf fragt nach, Menütaste öffnet das Menü", async ({ page }) => {
    const start = await titles(page);
    await items(page).first().focus();
    await page.keyboard.press("Alt+ArrowDown");
    expect((await titles(page))[1]).toBe(start[0]);
    await expect(items(page).nth(1)).toBeFocused(); // Fokus bleibt an der verschobenen Szene

    await page.keyboard.press("ContextMenu");
    await expect(page.getByTestId("scene-menu")).toBeVisible();
    await expect(page.getByTestId("menu-duplicate")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByTestId("menu-up")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(items(page).nth(1)).toBeFocused();

    await page.keyboard.press("Delete");
    await expect(page.getByTestId("scene-delete-confirm")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("scene-delete-confirm")).toHaveCount(0);
    await expect(items(page)).toHaveCount(3);
  });

  test("Ziehen sortiert um", async ({ page }) => {
    const start = await titles(page);
    await items(page).first().dragTo(items(page).last());
    expect((await titles(page))[2]).toBe(start[0]);
  });
});

test("Scroll-Modus: Reihenfolge und Löschen halten die Timeline konsistent", async ({ page }, testInfo) => {
  await openSample(page, "scroll", testInfo);
  await page.getByTestId("tab-scenes").click();
  const before = await titles(page);
  await items(page).last().click();
  await page.getByTestId("scene-up").click();
  expect((await titles(page))[2]).toBe(before[3]);
  await page.getByTestId("scene-delete").click();
  await page.getByTestId("scene-delete-yes").click();
  await expect(items(page)).toHaveCount(3);
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Board-Modus: Duplizieren und Verschieben", async ({ page }, testInfo) => {
  await openSample(page, "board", testInfo);
  await page.getByTestId("tab-scenes").click();
  await items(page).first().click();
  await page.getByTestId("scene-duplicate").click();
  await expect(items(page)).toHaveCount(4);
  // Im Board liegt die Kopie räumlich am Ende der Fläche und ist gewählt: nach oben schieben.
  await expect(page.getByTestId("scene-down")).toBeDisabled();
  await page.getByTestId("scene-up").click();
  await expect(items(page).nth(2)).toHaveAttribute("aria-current", "true");
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});
