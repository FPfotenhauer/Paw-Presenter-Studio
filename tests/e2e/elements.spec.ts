import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// 2×2-Pixel-PNG (rot), gültige Signatur und Struktur
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z8Dwn4GBgYGJAQoAHhgCAh6X4CYAAAAASUVORK5CYII=",
  "base64",
);

async function newWithoutDesign(page: Page, start: "title" | "content" = "content"): Promise<void> {
  await page.getByTestId("new").click();
  await page.getByTestId("new-name").fill("Ohne Design");
  await page.getByTestId("new-design").selectOption({ label: "Ohne Designpaket (neutrale Grundgestaltung)" });
  await page.getByTestId(`new-start-${start}`).check();
  await page.getByTestId("new-create").click();
  await expect(page.getByTestId("new-dialog")).toBeHidden();
  await page.getByTestId("tab-tools").click();
}

async function rectOf(page: Page, _testId: string): Promise<{ x: number; y: number; w: number; h: number }> {
  return {
    x: Number(await page.getByTestId("sel-x").inputValue()),
    y: Number(await page.getByTestId("sel-y").inputValue()),
    w: Number(await page.getByTestId("sel-w").inputValue()),
    h: Number(await page.getByTestId("sel-h").inputValue()),
  };
}

test.describe("Designpaket optional", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("Projekt ohne Designpaket: neutrale Gestaltung, Hinweis im Designbereich, Export ohne Warnungen und offline lauffähig", async ({ page }, testInfo) => {
    await newWithoutDesign(page, "title");
    await expect(page.getByTestId("design-pack")).toHaveText("Ohne Designpaket");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene h1")).toHaveText("Ohne Design");
    await expect(page.locator("[data-fixed-id]")).toHaveCount(0);
    await expect(page.getByTestId("no-diagnostics")).toBeVisible();
    await page.getByTestId("toolbar-add-scene").click();
    await page.getByTestId("tab-scenes").click();
    await expect(page.locator("[data-testid='scene-list'] li")).toHaveCount(2);

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
    const file = testInfo.outputPath("ohne-design.html");
    await download.saveAs(file);
    expect(readFileSync(file, "utf8")).toContain("Ohne Design");
    const viewer = await page.context().browser()!.newContext({ offline: true });
    const v = await viewer.newPage();
    await v.goto(`file://${file}`);
    await expect(v.getByTestId("status")).toContainText("Folie 1 von 2");
    await viewer.close();
  });

  test("Das Designpaket bleibt als Auswahl verfügbar (Standard: Beispielpaket)", async ({ page }) => {
    await page.getByTestId("new").click();
    const options = await page.getByTestId("new-design").locator("option").allTextContents();
    expect(options.map((o) => o.trim())).toEqual([
      "Beispiel-Institution, Version 1.0.0",
      "Schule Am Park (Beispiel), Version 1.0.0",
      "Kanzlei Lindgrün (Beispiel), Version 1.0.0",
      "Studio Nacht (Beispiel, dunkel), Version 1.0.0",
      "Ohne Designpaket (neutrale Grundgestaltung)",
    ]);
  });
});

test.describe("Elemente einfügen und platzieren", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await newWithoutDesign(page);
  });

  test("Text einfügen, auswählen, per Eingabefeld, Maus und Tastatur platzieren und löschen", async ({ page }) => {
    await page.getByTestId("insert-text").click();
    const boxes = page.locator(".edit-box");
    await expect(boxes).toHaveCount(3);
    const box = boxes.last();
    await expect(box).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("scene-preview").getByText("Neuer Text")).toBeVisible();
    const id = (await box.getAttribute("data-element-id"))!;

    // Eingabefeld
    await page.getByTestId("sel-x").fill("300");
    await page.getByTestId("sel-x").blur();
    expect((await rectOf(page, `box-${id}`)).x).toBe(300);

    // Maus: Ziehen verschiebt um den Zeigerweg in logischen Einheiten
    const before = await rectOf(page, `box-${id}`);
    const frame = await page.locator(".pps-frame").boundingBox();
    const scale = frame!.width / 1920;
    const b = (await box.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 100, b.y + b.height / 2 + 50, { steps: 5 });
    await page.mouse.up();
    const after = await rectOf(page, `box-${id}`);
    expect(Math.abs(after.x - (before.x + 100 / scale))).toBeLessThanOrEqual(2);
    expect(Math.abs(after.y - (before.y + 50 / scale))).toBeLessThanOrEqual(2);

    // Größe ändern über die Ecke
    const handle = (await page.getByTestId(`handle-${id}`).boundingBox())!;
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 40, handle.y + handle.height / 2 + 20, { steps: 4 });
    await page.mouse.up();
    const resized = await rectOf(page, `box-${id}`);
    expect(resized.w).toBeGreaterThan(after.w);
    expect(resized.h).toBeGreaterThan(after.h);

    // Tastatur: Pfeil verschiebt um 10, Umschalt+Pfeil ändert die Größe, Fokus bleibt erhalten
    await page.getByTestId(`box-${id}`).focus();
    await page.keyboard.press("ArrowRight");
    expect((await rectOf(page, `box-${id}`)).x).toBe(resized.x + 10);
    await expect(page.getByTestId(`box-${id}`)).toBeFocused();
    await page.keyboard.press("Shift+ArrowDown");
    expect((await rectOf(page, `box-${id}`)).h).toBe(resized.h + 10);

    // Löschen
    await page.keyboard.press("Delete");
    await expect(boxes).toHaveCount(2);
    await expect(page.getByTestId("selected-none")).toBeVisible();
  });

  test("Neues Element erscheint in der Eigenschaftenliste, Text ist editierbar und wird als Text gerendert", async ({ page }) => {
    await page.getByTestId("insert-markdown").click();
    const id = (await page.locator(".edit-box.selected").getAttribute("data-element-id"))!;
    await page.getByTestId(`el-${id}`).fill("# Hallo\n\n<script>alert(1)</script> **fett**");
    await page.getByTestId(`el-${id}`).blur();
    const scene = page.getByTestId("scene-preview");
    await expect(scene.locator("strong", { hasText: "fett" })).toBeVisible();
    await expect(scene.locator("script")).toHaveCount(0);
    await page.getByTestId("sel-role").selectOption("caption");
    await expect(page.getByTestId("sel-role")).toHaveValue("caption");
  });

  test("Ungültige Maße werden abgelehnt, das Feld zeigt wieder den Dokumentwert", async ({ page }) => {
    await page.getByTestId("insert-text").click();
    const before = await page.getByTestId("sel-w").inputValue();
    await page.getByTestId("sel-w").fill("-5");
    await page.getByTestId("sel-w").blur();
    await expect(page.getByTestId("sel-w")).toHaveValue(before);
    await expect(page.getByTestId("messages")).toContainText("abgelehnt");
  });

  test("Bild einfügen: Vorschau, Alt-Text, Export und Wiedergabe unter file:// ohne Netz", async ({ page }, testInfo) => {
    await page.getByTestId("image-input").setInputFiles({ name: "rot.png", mimeType: "image/png", buffer: PNG });
    const scene = page.getByTestId("scene-preview");
    await expect(scene.locator("img")).toHaveCount(1);
    await expect(page.getByTestId("sel-alt")).toHaveValue("rot");
    await page.getByTestId("sel-alt").fill("Ein roter Punkt");
    await page.getByTestId("sel-alt").blur();
    await expect(scene.locator("img")).toHaveAttribute("alt", "Ein roter Punkt");
    await page.getByTestId("sel-fit").selectOption("cover");

    // dekorativ: Alt-Text wird nicht mehr verlangt
    await page.getByTestId("sel-decorative").check();
    await expect(page.getByTestId("sel-alt")).toBeDisabled();
    await page.getByTestId("sel-decorative").uncheck();
    await expect(page.getByTestId("sel-alt")).toBeEnabled();

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
    const file = testInfo.outputPath("mit-bild.html");
    await download.saveAs(file);
    expect(readFileSync(file, "utf8")).toContain("data:image/png;base64,");

    const viewer = await page.context().browser()!.newContext({ offline: true });
    const v = await viewer.newPage();
    await v.goto(`file://${file}`);
    const img = v.locator(".pps-scene img");
    await expect(img).toHaveCount(1);
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(2);
    await viewer.close();
  });

  test("Unzulässige Bilddateien (SVG, beliebige Bytes) werden abgelehnt", async ({ page }) => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await page.getByTestId("image-input").setInputFiles({ name: "boese.svg", mimeType: "image/svg+xml", buffer: svg });
    await expect(page.getByTestId("messages")).toContainText("nicht eingefügt");
    await page.getByTestId("image-input").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("kein bild") });
    await expect(page.getByTestId("scene-preview").locator("img")).toHaveCount(0);
  });

  test("In der Vorschau gibt es keine Werkzeuge zum Einfügen", async ({ page }) => {
    await page.getByTestId("mode-preview").click();
    await expect(page.getByTestId("insert-text")).toHaveCount(0);
    await expect(page.getByTestId("insert-image")).toHaveCount(0);
  });

  test("Leere Startfolie lässt sich auswählen und füllen", async ({ page }) => {
    await page.getByTestId("new").click();
    await page.getByTestId("new-name").fill("Leer");
    await page.getByTestId("new-start-blank").check();
    await page.getByTestId("new-create").click();
    await page.getByTestId("tab-tools").click();
    await expect(page.locator(".edit-box")).toHaveCount(0);
    await page.getByTestId("insert-markdown").click();
    await expect(page.locator(".edit-box")).toHaveCount(1);
  });
});
