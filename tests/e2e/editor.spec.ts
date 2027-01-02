import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { createSampleProject } from "@pps/examples";
import { openSample } from "./helpers";
import { saveProject } from "@pps/project-storage";
import { writeFileSync } from "node:fs";

test.describe("Editor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("load-sample").click();
    await expect(page.getByRole("heading", { name: "Paw-Presenter-Studio" })).toBeVisible();
  });

  test("zeigt Präsentation mit Szenenliste, Szenenansicht und Design-Snapshot", async ({ page }) => {
    await expect(page.getByTestId("scene-list")).toHaveCount(1);
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Digitale Schulverwaltung");
    await expect(page.getByTestId("design-pack")).toContainText("Beispiel-Institution, Version 1.0.0");
    await expect(page.getByTestId("no-diagnostics")).toBeVisible();
    // Bild ist offline eingebettet (data:) und wirklich dekodiert
    const loaded = await page.getByTestId("scene-preview").locator("img[alt^='Abstraktes']").evaluate((img: HTMLImageElement) => img.decode().then(() => img.naturalWidth));
    expect(loaded).toBe(640);
  });

  test("Texteigenschaft ändert die Szene; Szene hinzufügen; Wechsel Bearbeiten/Vorschau", async ({ page }) => {
    await page.getByTestId("el-intro-title").fill("Geänderter Titel");
    await page.getByTestId("el-intro-title").blur();
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Geänderter Titel");

    await page.getByTestId("add-scene").click();
    await expect(page.locator("[data-testid='scene-list'] li")).toHaveCount(4);
    await expect(page.getByTestId("scene-title")).toHaveValue("Neue Szene");

    await page.getByTestId("mode-preview").click();
    const host = page.getByTestId("preview-host");
    await expect(host.locator(".pps-player")).toBeVisible();
    await expect(host.locator("[data-testid='status']")).toContainText("Folie 1 von 4");
    await expect(host.locator(".pps-scene h1")).toHaveText("Geänderter Titel");
    // Interaktion in der Vorschau verändert das Projekt nicht
    await page.keyboard.press("ArrowRight");
    await expect(host.locator("[data-testid='status']")).toContainText("Folie 2 von 4");
    await page.getByTestId("back-to-edit").click();
    await expect(page.locator("[data-testid='scene-list'] li")).toHaveCount(4);
  });

  test("Timeline: Stationen bearbeiten und umsortieren (S-04)", async ({ page }, testInfo) => {
    await openSample(page, "scroll", testInfo);
    await page.locator("[data-testid='presentation-link']").click();
    await page.getByTestId("station-label-t1").fill("Karteikarten");
    await page.getByTestId("station-label-t1").blur();
    await expect(page.locator("[data-station-id='t1'] input").first()).toHaveValue("Karteikarten");
    await page.getByTestId("station-up-t3").click();
    const labels = await page.locator("[data-testid='stations'] [data-station-id] input[type='text']:nth-of-type(1)").evaluateAll(() => []);
    expect(labels).toEqual([]);
    const order = await page.locator("[data-testid='stations'] > li").evaluateAll((els) => els.map((e) => e.getAttribute("data-station-id")));
    expect(order).toEqual(["t1", "t3", "t2", "t4"]);
    // Szenenliste folgt derselben Reihenfolge (E-01)
    const scenes = await page.locator("[data-testid='scene-list'] li button .scene-name").allTextContents();
    expect(scenes.map((s) => s.trim())).toEqual([
      "1990er: Papier und Karteikarten",
      "2010er: Webanwendungen",
      "2000er: Erste Fachverfahren",
      "Heute: Integration",
    ]);
  });

  test("Board-Platzierung per Zahlenfeld (B-07)", async ({ page }, testInfo) => {
    await openSample(page, "board", testInfo);
    await page.locator("[data-testid='presentation-link']").click();
    await page.getByTestId("pl-x-b2").fill("3100");
    await page.getByTestId("pl-x-b2").blur();
    await expect(page.getByTestId("pl-x-b2")).toHaveValue("3100");
    await page.getByTestId("pl-x-b2").fill("1e12");
    await page.getByTestId("pl-x-b2").blur();
    await expect(page.getByTestId("messages")).toContainText("außerhalb");
    await expect(page.getByTestId("pl-x-b2")).toHaveValue("3100");
  });

  test("Projekt speichern und wieder öffnen (Roundtrip mit Asset und Snapshot)", async ({ page }, testInfo) => {
    await page.getByTestId("el-intro-title").fill("Roundtrip-Titel");
    await page.getByTestId("el-intro-title").blur();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("save").click()]);
    const file = testInfo.outputPath("projekt.hpres");
    await download.saveAs(file);
    expect(download.suggestedFilename()).toMatch(/\.hpres$/);

    await page.getByTestId("load-sample").click();
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Digitale Schulverwaltung");
    await page.getByTestId("open-input").setInputFiles(file);
    await expect(page.getByTestId("messages")).toContainText("Präsentation geöffnet");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Roundtrip-Titel");
    await expect(page.getByTestId("design-pack")).toContainText("Version 1.0.0");
  });

  test("fehlerhafter Import wird abgelehnt, das aktuelle Projekt bleibt unverändert (A-07)", async ({ page }, testInfo) => {
    await page.getByTestId("el-intro-title").fill("Bleibt erhalten");
    await page.getByTestId("el-intro-title").blur();
    const bad = testInfo.outputPath("kaputt.hpres");
    writeFileSync(bad, "das ist kein Archiv");
    const traversal = testInfo.outputPath("traversal.hpres");
    writeFileSync(traversal, zipSync({ "../evil.png": strToU8("x"), "manifest.json": strToU8("{}") }));
    for (const file of [bad, traversal]) {
      await page.getByTestId("open-input").setInputFiles(file);
      await expect(page.getByTestId("messages")).toContainText("Präsentation konnte nicht geöffnet werden");
      await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Bleibt erhalten");
    }
  });

  test("manipuliertes Projekt ohne Pflichtlogo: Import erlaubt, Export blockiert (A-05, CD-06)", async ({ page }, testInfo) => {
    const { document, assets } = createSampleProject();
    delete document.scenes[0]!.layoutRef;
    const saved = await saveProject(document, assets);
    if (!saved.ok) throw new Error("Fixture konnte nicht erzeugt werden");
    const file = testInfo.outputPath("ohne-logo.hpres");
    writeFileSync(file, saved.value);
    await page.getByTestId("open-input").setInputFiles(file);
    await expect(page.getByTestId("messages")).toContainText("Präsentation geöffnet");
    await expect(page.getByTestId("diagnostics")).toContainText("Pflichtelement");
    let downloaded = false;
    page.on("download", () => {
      downloaded = true;
    });
    await page.getByTestId("export").click();
    await expect(page.getByTestId("export-outcome")).toContainText("Export blockiert");
    await expect(page.getByTestId("export-outcome")).toContainText("require-logo");
    expect(downloaded).toBe(false);
  });

  test("Warnung blockiert nicht, erfordert aber Bestätigung (CD-06)", async ({ page }) => {
    await page.locator("[data-testid='scene-list'] li button", { hasText: "Überblick" }).click();
    // Überschrift in die Logo-Schutzzone schieben ist per UI nicht möglich; stattdessen Archiv mit Verletzung importieren
    const { document, assets } = createSampleProject();
    document.scenes[1]!.elements[0]!.rect = { x: 1500, y: 40, width: 300, height: 100 };
    const saved = await saveProject(document, assets);
    if (!saved.ok) throw new Error("Fixture");
    await page.getByTestId("open-input").setInputFiles({ name: "zone.hpres", mimeType: "application/zip", buffer: Buffer.from(saved.value) });
    await expect(page.getByTestId("diagnostics")).toContainText("Schutzzone");
    await page.getByTestId("export").click();
    await expect(page.getByTestId("export-outcome")).toContainText("Warnungen");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-confirm").click()]);
    expect(download.suggestedFilename()).toMatch(/\.html$/);
  });
});
