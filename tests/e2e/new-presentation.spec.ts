import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.describe("Neue Präsentation und Werkzeugleiste", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("load-sample").click();
  });

  test("Dialog erzeugt ein neues Projekt mit Titelfolie, Design-Snapshot und gültigem Zustand (P-01)", async ({ page }) => {
    await page.getByTestId("new").click();
    const dialog = page.getByTestId("new-dialog");
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("new-name")).toBeFocused();
    await expect(page.getByTestId("new-dirty")).toHaveCount(0);
    await expect(page.getByTestId("new-format")).toContainText("16:9");

    // leerer Titel: Fehler statt Erstellen
    await page.getByTestId("new-create").click();
    await expect(page.getByTestId("new-name-error")).toBeVisible();
    await expect(dialog).toBeVisible();

    await page.getByTestId("new-name").fill("Mein <b>Vortrag</b>");
    await page.getByTestId("new-create").click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("project-name")).toContainText("Mein <b>Vortrag</b>");
    await expect(page.locator("[data-section-id]")).toHaveCount(1);
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Mein <b>Vortrag</b>");
    await expect(page.getByTestId("scene-preview").locator("b")).toHaveCount(0);
    await expect(page.getByTestId("design-pack")).toContainText("Version 1.0.0");
    await expect(page.getByTestId("no-diagnostics")).toBeVisible();
    await expect(page.getByTestId("messages")).toContainText("Neue Präsentation");
  });

  test("neues Projekt ist bearbeitbar, exportierbar und im Export lauffähig", async ({ page }, testInfo) => {
    await page.getByTestId("new").click();
    await page.getByTestId("new-name").fill("Frisch");
    await page.getByTestId("new-start-content").check();
    await page.getByTestId("new-create").click();
    await page.getByTestId("tab-tools").click();
    await page.getByTestId("toolbar-add-scene").click();
    await page.getByTestId("tab-scenes").click();
    await expect(page.locator("[data-section-id='section-1'] li")).toHaveCount(2);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
    const file = testInfo.outputPath("frisch.html");
    await download.saveAs(file);
    expect(readFileSync(file, "utf8")).toContain("Frisch");
    const viewer = await page.context().browser()!.newContext({ offline: true });
    const v = await viewer.newPage();
    await v.goto(`file://${file}`);
    await expect(v.getByTestId("status")).toContainText("Folie 1 von 2");
    await expect(v.locator("[data-fixed-id='logo'] , img[alt^='Logo']").first()).toBeVisible();
    await viewer.close();
  });

  test("Abbrechen und Esc ändern nichts; ungespeicherte Änderungen werden angezeigt und gewarnt", async ({ page }) => {
    await expect(page.getByTestId("project-name")).not.toContainText("ungespeichert");
    await page.getByTestId("el-intro-title").fill("Geändert");
    await page.getByTestId("el-intro-title").blur();
    await expect(page.getByTestId("project-name")).toContainText("ungespeichert");

    await page.getByTestId("new").click();
    await expect(page.getByTestId("new-dirty")).toBeVisible();
    await page.getByTestId("new-cancel").click();
    await expect(page.getByTestId("new-dialog")).toBeHidden();
    await page.getByTestId("new").click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("new-dialog")).toBeHidden();
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Geändert");
    await expect(page.getByTestId("project-name")).toContainText("Digitale Schulverwaltung");
  });

  test("Werkzeugleiste: Pfeiltasten bewegen den Fokus, Tab verlässt die Leiste (Q-08)", async ({ page }) => {
    await expect(page.getByRole("toolbar", { name: "Werkzeugleiste" })).toBeVisible();
    await page.getByTestId("new").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("open")).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.getByTestId("export")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(page.getByTestId("new")).toBeFocused();
    await page.keyboard.press("Tab");
    const inToolbar = await page.evaluate(() => Boolean(document.activeElement?.closest("[role='toolbar']")));
    expect(inToolbar).toBe(false);
  });

  test("„Szene hinzufügen“ im Reiter Werkzeuge wirkt im gewählten Abschnitt; in der Vorschau gibt es die Seitenleiste nicht", async ({ page }) => {
    await page.locator("[data-section-id='story'] .link").click();
    await page.getByTestId("tab-tools").click();
    await page.getByTestId("toolbar-add-scene").click();
    await page.getByTestId("tab-scenes").click();
    await expect(page.locator("[data-section-id='story'] li")).toHaveCount(5);
    await page.getByTestId("mode-preview").click();
    await expect(page.getByTestId("tab-tools")).toHaveCount(0);
  });

  test("Reiter Szenen/Werkzeuge: Klick und Pfeiltasten wechseln den Inhalt (WAI-ARIA-Tabs)", async ({ page }) => {
    const scenes = page.getByTestId("tab-scenes");
    const tools = page.getByTestId("tab-tools");
    await expect(page.getByRole("tablist")).toBeVisible();
    await expect(scenes).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("panel-scenes")).toBeVisible();
    await expect(page.getByTestId("panel-tools")).toHaveCount(0);
    await tools.click();
    await expect(tools).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("insert-text")).toBeVisible();
    await expect(page.locator("[data-section-id]")).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    await expect(scenes).toBeFocused();
    await expect(scenes).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-section-id]").first()).toBeVisible();
  });
});

test.describe("Start", () => {
  test("Das Programm startet mit einer leeren Präsentation; das Beispiel ist nur auf Wunsch geladen", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("project-name")).toContainText("Unbenannte Präsentation");
    await expect(page.getByTestId("project-name")).not.toContainText("ungespeichert");
    await expect(page.locator("[data-section-id]")).toHaveCount(1);
    await expect(page.locator("[data-section-id] li")).toHaveCount(1);
    await expect(page.locator(".edit-box")).toHaveCount(0);
    await expect(page.getByTestId("design-pack")).toHaveText("Ohne Designpaket");
    // sofort benutzbar
    await page.getByTestId("tab-tools").click();
    await page.getByTestId("insert-text").click();
    await expect(page.locator(".edit-box")).toHaveCount(1);
    await expect(page.getByTestId("project-name")).toContainText("ungespeichert");
  });
});
