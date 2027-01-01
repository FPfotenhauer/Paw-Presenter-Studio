import { expect, test } from "@playwright/test";
import { createSchoolDesignPack } from "@pps/examples";
import { createExampleDesigns } from "@pps/examples";
import { saveDesignPack } from "@pps/project-storage";
import { readFileSync, writeFileSync } from "node:fs";
import type { TestInfo } from "@playwright/test";

/** Eine „Firmen“-Vorlage: Beispielpaket mit eigener ID, Name und Primärfarbe, als .hdesign-Datei. */
async function customPackFile(testInfo: TestInfo, version = "2.1.0"): Promise<string> {
  const school = createExampleDesigns().find((d) => d.pack.id === "schule-am-park")!;
  const pack = { ...createSchoolDesignPack(), id: "meine-firma", name: "Meine Firma", version };
  pack.tokens = { ...pack.tokens, "color.primary": "#7C3AED" };
  const saved = await saveDesignPack(pack, school.assets());
  if (!saved.ok) throw new Error("Fixture konnte nicht erzeugt werden");
  const file = testInfo.outputPath(`meine-firma-${version}.hdesign`);
  writeFileSync(file, saved.value);
  return file;
}

test.describe("Designpakete: Bibliothek, Import und Export", () => {
  test("alle mitgelieferten Pakete lassen sich für ein neues Projekt verwenden", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("new").click();
    const options = page.getByTestId("new-design").locator("option");
    await expect(options).toHaveCount(5); // vier Beispielpakete + „Ohne Designpaket“
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId("new-design").selectOption({ index: i });
      await page.getByTestId("new-name").fill(`Test ${i}`);
      await page.getByTestId("new-create").click();
      await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toBeVisible();
      await expect(page.getByTestId("no-diagnostics")).toBeVisible();
      await page.getByTestId("new").click();
    }
    await page.getByTestId("new-cancel").click();
  });

  test("das dunkle Paket „Studio Nacht“ zeichnet eine dunkle Szenenfläche", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("new").click();
    await page.getByTestId("new-design").selectOption({ label: "Studio Nacht (Beispiel, dunkel), Version 1.0.0" });
    await page.getByTestId("new-name").fill("Dunkel");
    await page.getByTestId("new-create").click();
    await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toHaveCSS("background-color", "rgb(17, 24, 39)");
  });

  test("ein Paket nachladen, in einem neuen Projekt verwenden und das Projekt darauf umstellen", async ({ page }, testInfo) => {
    const file = await customPackFile(testInfo);
    await page.goto("/");
    // über den Dialog „Neue Präsentation“
    await page.getByTestId("new").click();
    await page.getByTestId("new-import-design").click();
    await page.getByTestId("design-import-input").setInputFiles(file);
    await expect(page.getByTestId("messages")).toContainText("Meine Firma");
    await expect(page.getByTestId("new-design").locator("option:checked")).toContainText("Meine Firma, Version 2.1.0");
    await page.getByTestId("new-name").fill("Mit Firmendesign");
    await page.getByTestId("new-create").click();
    await expect(page.getByTestId("design-pack")).toContainText("Meine Firma");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveCSS("color", "rgb(124, 58, 237)");

    // ein zweites Projekt mit dem Beispielpaket auf das importierte Paket umstellen
    await page.getByTestId("new").click();
    await page.getByTestId("new-design").selectOption({ index: 0 });
    await page.getByTestId("new-name").fill("Umstellen");
    await page.getByTestId("new-create").click();
    await page.getByTestId("presentation-link").click();
    await page.getByTestId("presentation-design").selectOption({ label: "Meine Firma 2.1.0 (importiert)" });
    await page.getByTestId("presentation-design-change").click();
    await expect(page.getByTestId("messages")).toContainText("Designpaket gewechselt");
    await expect(page.getByTestId("design-pack")).toContainText("Meine Firma");
  });

  test("Export erzeugt eine .hdesign-Datei, die sich wieder importieren lässt (Ersetzen bei gleicher Version)", async ({ page }, testInfo) => {
    await page.goto("/");
    await page.getByTestId("new").click();
    await page.getByTestId("new-design").selectOption({ index: 2 });
    await page.getByTestId("new-name").fill("Export");
    await page.getByTestId("new-create").click();
    await page.getByTestId("presentation-link").click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("design-export-project").click()]);
    expect(download.suggestedFilename()).toBe("kanzlei-lindgruen-1.0.0.hdesign");
    const file = testInfo.outputPath("export.hdesign");
    await download.saveAs(file);
    expect(readFileSync(file).subarray(0, 2).toString()).toBe("PK"); // ZIP

    await page.getByTestId("design-import-input").setInputFiles(file);
    await expect(page.getByTestId("messages")).toContainText("wurde ersetzt");
  });

  test("ungültige Dateien werden abgelehnt und ändern die Bibliothek nicht", async ({ page }, testInfo) => {
    await page.goto("/");
    await page.getByTestId("presentation-link").click();
    const before = await page.getByTestId("presentation-design").locator("option").count();
    const bad = testInfo.outputPath("kaputt.hdesign");
    writeFileSync(bad, "das ist kein Designpaket");
    await page.getByTestId("design-import-input").setInputFiles(bad);
    await expect(page.getByTestId("messages")).toContainText("konnte nicht importiert werden");
    await expect(page.getByTestId("presentation-design").locator("option")).toHaveCount(before);
  });
});
