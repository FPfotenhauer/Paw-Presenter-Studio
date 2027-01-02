import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const SHAPES = ["rectangle", "roundedRectangle", "ellipse", "triangle", "line", "arrow"] as const;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("load-sample").click();
  await page.getByTestId("tab-tools").click();
});

test("Werkzeuge: Icon-Buttons für Text, Markdown, Bild und alle Formen", async ({ page }) => {
  for (const id of ["insert-text", "insert-markdown", "insert-image", ...SHAPES.map((s) => `insert-shape-${s}`)]) {
    const button = page.getByTestId(id);
    await expect(button).toBeEnabled();
    await expect(button.locator("svg")).toHaveCount(1);
    await expect(button).toHaveAccessibleName(/.+/);
  }
});

test("Jede Form lässt sich einfügen, erscheint als SVG und wird gewählt", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  const before = await preview.locator(".pps-shape").count();
  for (const [i, shape] of SHAPES.entries()) {
    await page.getByTestId(`insert-shape-${shape}`).click();
    await expect(preview.locator(".pps-shape")).toHaveCount(before + i + 1);
    await expect(preview.locator(`.pps-shape[data-shape="${shape}"] svg`)).toHaveCount(1);
    await expect(page.getByTestId("sel-shape")).toHaveValue(shape);
  }
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Formeigenschaften: Form, Füllung, Kontur, Stärke, Textalternative, Löschen", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  const shape = preview.locator('.pps-shape[data-shape="rectangle"]');
  await expect(shape).toHaveAttribute("aria-hidden", "true"); // dekorativ, solange keine Textalternative gesetzt ist

  await page.getByTestId("sel-shape").selectOption("ellipse");
  await expect(preview.locator('.pps-shape[data-shape="ellipse"] ellipse')).toHaveCount(1);
  await expect(page.getByTestId("fmt-fill-enabled")).not.toBeChecked(); // Standard: ungefüllt, Farben deaktiviert
  await expect(page.getByTestId("fmt-fill").getByRole("radio").first()).toBeDisabled();
  await expect(page.getByTestId("fmt-stroke-enabled")).toBeChecked();
  await page.getByTestId("fmt-fill-enabled").check();
  await expect(page.getByTestId("design-pack")).toHaveCount(0); // keine Design-Kachel bei Elementeigenschaften
  expect(await page.getByTestId("fmt-fill").getByRole("radio").count()).toBeGreaterThan(2);
  await page.getByTestId("fmt-fill").getByRole("radio").nth(2).click();
  const fill = await preview.locator(".pps-shape ellipse").getAttribute("fill");
  expect(fill).toMatch(/^#[0-9a-fA-F]{6}$/);
  await page.getByTestId("fmt-stroke").getByRole("radio").nth(1).click();
  await page.getByTestId("fmt-stroke-width-12").click();
  await expect(preview.locator(".pps-shape ellipse")).toHaveAttribute("stroke-width", "12");
  await page.getByTestId("fmt-stroke-width-value").fill("6");
  await page.getByTestId("fmt-stroke-width-value").blur();
  await expect(preview.locator(".pps-shape ellipse")).toHaveAttribute("stroke-width", "6");
  await page.getByTestId("sel-shape-alt").fill("Roter Kreis");
  await page.getByTestId("sel-shape-alt").blur();
  await expect(preview.locator('.pps-shape[role="img"]')).toHaveAttribute("aria-label", "Roter Kreis");

  await page.getByTestId("sel-w").fill("500");
  await page.getByTestId("sel-w").blur();
  await page.getByTestId("sel-delete").click();
  await expect(preview.locator(".pps-shape")).toHaveCount(0);
});

test("Formen bleiben im exportierten HTML erhalten und laufen offline unter file://", async ({ page }, testInfo) => {
  await page.getByTestId("insert-shape-arrow").click();
  await page.getByTestId("insert-shape-triangle").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
  const file = testInfo.outputPath("formen.html");
  await download.saveAs(file);
  expect(readFileSync(file, "utf8")).toContain("arrow");
  const viewer = await page.context().browser()!.newContext({ offline: true });
  const v = await viewer.newPage();
  await v.goto(`file://${file}`);
  await expect(v.locator('.pps-shape[data-shape="arrow"] svg line')).toHaveCount(1);
  await expect(v.locator('.pps-shape[data-shape="triangle"] polygon')).toHaveCount(1);
  await viewer.close();
});

test("Neue Formen übernehmen den Stil der zuletzt gewählten Form; Standard ohne Füllung mit Kontur", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  const first = preview.locator('.pps-shape[data-shape="rectangle"] rect');
  await expect(first).toHaveAttribute("fill", "none");
  await expect(first).toHaveAttribute("stroke-width", "4");
  await expect(first).toHaveAttribute("stroke", "#000000"); // Standard: schwarze Kontur
  await expect(page.getByTestId("fmt-stroke-#000000")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("scene-title")).toHaveCount(0); // nur Elementeigenschaften
  await page.getByTestId("fmt-fill-enabled").check();
  await page.getByTestId("fmt-fill").getByRole("radio").nth(2).click();
  await page.getByTestId("fmt-stroke-width-8").click();
  await page.getByTestId("insert-shape-ellipse").click();
  const second = preview.locator('.pps-shape[data-shape="ellipse"] ellipse');
  await expect(second).toHaveAttribute("stroke-width", "8");
  expect(await second.getAttribute("fill")).toMatch(/^#[0-9a-fA-F]{6}$/);
});

test("Standardpalette: Füllung und Kontur mit festen Farben, Export behält sie", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-ellipse").click();
  await page.getByTestId("fmt-fill-enabled").check();
  await page.getByTestId("fmt-fill-#FF0000").click();
  await page.getByTestId("fmt-stroke-#0070C0").click();
  const ellipse = preview.locator(".pps-shape ellipse");
  await expect(ellipse).toHaveAttribute("fill", "#FF0000");
  await expect(ellipse).toHaveAttribute("stroke", "#0070C0");
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Freier Farbwähler setzt Füllung; Designfarben erscheinen nur mit Designpaket", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  await expect(page.getByText("Designfarben")).toHaveCount(2); // Beispielpaket: Füllung und Kontur
  await page.getByTestId("fmt-fill-enabled").check();
  await page.getByTestId("fmt-fill-custom").fill("#12ab34");
  await expect(preview.locator(".pps-shape rect").last()).toHaveAttribute("fill", "#12AB34");
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();

  // Ohne Designpaket gibt es nur Standardfarben und den Farbwähler
  await page.goto("/");
  await page.getByTestId("tab-tools").click();
  await page.getByTestId("insert-shape-rectangle").click();
  await expect(page.getByTestId("design-pack")).toHaveCount(0);
  await expect(page.getByText("Designfarben")).toHaveCount(0);
  await expect(page.getByTestId("fmt-fill-#FF0000")).toBeVisible();
  await expect(page.getByTestId("fmt-fill-custom")).toBeVisible();
});

test("Kontrollkästchen schaltet Füllung und Kontur ab und stellt die letzte Farbe wieder her", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  const rect = preview.locator(".pps-shape rect").last();
  await page.getByTestId("fmt-fill-enabled").check();
  await page.getByTestId("fmt-fill-#FF0000").click();
  await expect(rect).toHaveAttribute("fill", "#FF0000");
  await page.getByTestId("fmt-fill-enabled").uncheck();
  await expect(rect).toHaveAttribute("fill", "none");
  await expect(page.getByTestId("fmt-fill-#FF0000")).toBeDisabled();
  await page.getByTestId("fmt-fill-enabled").check();
  await expect(rect).toHaveAttribute("fill", "#FF0000");
  await page.getByTestId("fmt-stroke-enabled").uncheck();
  await expect(rect).toHaveAttribute("stroke", "none");
  await page.getByTestId("fmt-stroke-enabled").check();
  await expect(rect).toHaveAttribute("stroke", "#000000");
});

test("Auswahlrahmen: fein und schwarz, vier Eckgriffe; Größe über die Nordwest-Ecke", async ({ page }) => {
  await page.getByTestId("insert-shape-rectangle").click();
  const box = page.locator(".edit-box.selected");
  await expect(box).toHaveCSS("outline-color", "rgb(0, 0, 0)");
  await expect(box).toHaveCSS("outline-style", "solid");
  await expect(box.locator(".edit-handle:not(.handle-rot)")).toHaveCount(4);
  await expect(box.locator(".handle-rot")).toHaveCount(1);
  const id = (await box.getAttribute("data-element-id"))!;
  const x = Number(await page.getByTestId("sel-x").inputValue());
  const w = Number(await page.getByTestId("sel-w").inputValue());
  const h = (await page.getByTestId(`handle-${id}-nw`).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 40, h.y + h.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  const x2 = Number(await page.getByTestId("sel-x").inputValue());
  const w2 = Number(await page.getByTestId("sel-w").inputValue());
  expect(x2).toBeGreaterThan(x);
  expect(w2).toBeLessThan(w);
  expect(Math.abs(x2 + w2 - (x + w))).toBeLessThanOrEqual(1); // rechte Kante bleibt fest

  // nicht markiert: feine gestrichelte schwarze Linie
  await page.keyboard.press("Escape");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(0, 0);
  await expect(page.locator(`[data-testid="box-${id}"]`)).toHaveCSS("outline-style", "dashed");
});

test("Linien haben keinen Rahmen, nur zwei Anfasspunkte an den Enden", async ({ page }) => {
  await page.getByTestId("insert-shape-line").click();
  const box = page.locator(".edit-box.selected");
  await expect(box).toHaveCSS("outline-style", "none");
  await expect(box.locator(".edit-handle:not(.handle-rot)")).toHaveCount(2);
  await expect(box.locator(".handle-rot")).toHaveCount(1);
  const id = (await box.getAttribute("data-element-id"))!;
  const w = Number(await page.getByTestId("sel-w").inputValue());
  const h = (await page.getByTestId(`handle-${id}`).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 50, h.y + h.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(Number(await page.getByTestId("sel-w").inputValue())).toBeGreaterThan(w);
});

test("Drehen: Drehgriff, Winkelanzeige und Eigenschaftsfeld; Größenänderung im gedrehten Zustand", async ({ page }) => {
  const preview = page.getByTestId("scene-preview");
  await page.getByTestId("insert-shape-rectangle").click();
  const box = page.locator(".edit-box.selected");
  const id = (await box.getAttribute("data-element-id"))!;
  await expect(page.getByTestId("sel-rot")).toHaveValue("0");

  // Ziehen des Drehgriffs: von oben (Mitte) nach rechts = 90°, mit Umschalt auf 15° gerastet
  const b = (await box.boundingBox())!;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const h = (await page.getByTestId(`handle-${id}-rot`).boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.keyboard.down("Shift");
  await page.mouse.move(cx + 200, cy + 3, { steps: 6 });
  await expect(page.locator(".rot-badge.visible")).toHaveText("90°");
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.getByTestId("sel-rot")).toHaveValue("90");
  await expect(preview.locator(".pps-shape").last()).toHaveCSS("transform", /matrix/);

  // Eigenschaftsfeld
  await page.getByTestId("sel-rot").fill("-45");
  await page.getByTestId("sel-rot").blur();
  await expect(page.getByTestId("sel-rot")).toHaveValue("315");
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();

  // Größe ändern im gedrehten Zustand: gegenüberliegende Ecke bleibt an ihrer Stelle
  const se = page.getByTestId(`handle-${id}`);
  const nwBefore = (await page.getByTestId(`handle-${id}-nw`).boundingBox())!;
  const s = (await se.boundingBox())!;
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down();
  await page.mouse.move(s.x + s.width / 2 + 40, s.y + s.height / 2 + 40, { steps: 4 });
  await page.mouse.up();
  const nwAfter = (await page.getByTestId(`handle-${id}-nw`).boundingBox())!;
  expect(Math.abs(nwAfter.x - nwBefore.x)).toBeLessThan(2);
  expect(Math.abs(nwAfter.y - nwBefore.y)).toBeLessThan(2);
});

test("Werkzeug Hintergrund: Eigenschaften rechts, Änderungen erst nach „Hintergrund anwenden“; Szene, alle Szenen, entfernen", async ({ page }) => {
  const scene = page.getByTestId("scene-preview").locator(".pps-scene");
  await expect(scene).not.toHaveCSS("background-image", /svg/);
  await page.getByTestId("tool-backdrop").click();
  // Eigenschaften erscheinen in der rechten Spalte und ersetzen die Szeneneigenschaften
  await expect(page.locator("aside.right").getByTestId("backdrop-panel")).toBeVisible();
  await expect(page.getByTestId("scene-title")).toHaveCount(0);
  await expect(page.getByTestId("bd-apply")).toBeDisabled();

  await page.getByTestId("bd-kind-dots").click();
  await expect(page.getByTestId("bd-dirty")).toBeVisible();
  await expect(scene).not.toHaveCSS("background-image", /svg/); // noch nicht angewendet
  await page.getByTestId("bd-kind-timeline").click();
  await page.getByTestId("bd-direction").selectOption("vertical");
  await page.getByTestId("bd-opacity").fill("30");
  await page.getByTestId("bd-color-#FF0000").click();
  await page.getByTestId("bd-apply").click();
  await expect(scene).toHaveCSS("background-image", /data:image\/svg\+xml/);
  await expect(scene).toHaveCSS("background-repeat", /repeat-y/);
  expect(decodeURIComponent(await scene.evaluate((e) => (e as HTMLElement).style.backgroundImage))).toContain("#FF0000");
  await expect(page.getByTestId("bd-apply")).toBeDisabled();
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();

  // für alle Szenen
  await page.getByTestId("bd-target-presentation").check();
  await page.getByTestId("bd-kind-grid").click();
  await page.getByTestId("bd-apply").click();
  await page.getByTestId("mode-preview").click();
  await expect(page.getByTestId("preview-host").locator(".pps-scene").first()).toHaveCSS("background-image", /data:image\/svg\+xml/);
  await page.getByTestId("back-to-edit").click();

  await expect(page.getByTestId("backdrop-panel")).toBeVisible(); // bleibt beim Wechsel geöffnet
  await page.getByTestId("bd-target-presentation").check();
  await page.getByTestId("bd-remove").click();
  await expect(page.getByTestId("bd-none")).toBeVisible();

  // Schließen zeigt wieder die Szeneneigenschaften
  await page.getByTestId("bd-close").click();
  await expect(page.getByTestId("scene-title")).toBeVisible();
});

test("Hintergrund für Scroll-Seite und Board erscheint im Player", async ({ page }, testInfo) => {
  for (const mode of ["scroll", "board"] as const) {
    const { openSample } = await import("./helpers");
    await openSample(page, mode, testInfo);
    await page.getByTestId("tab-tools").click();
    await page.getByTestId("tool-backdrop").click();
    await page.getByTestId("bd-target-navigation").check();
    await page.getByTestId("bd-kind-timeline").click();
    await page.getByTestId("bd-apply").click();
    await page.getByTestId("mode-preview").click();
    const host = page.getByTestId("preview-host");
    if (mode === "scroll") await expect(host.locator(".pps-scroll")).toHaveCSS("background-image", /data:image\/svg\+xml/);
    else await expect(host.locator(".pps-world .pps-backdrop")).toHaveCSS("background-image", /data:image\/svg\+xml/);
    await page.getByTestId("back-to-edit").click();
  }
});

test("Hintergrund-Panel: Zielauswahl in einer Zeile, kleine Vorschau", async ({ page }, testInfo) => {
  const { openSample } = await import("./helpers");
  await openSample(page, "scroll", testInfo);
  await page.getByTestId("tab-tools").click();
  await page.getByTestId("tool-backdrop").click();
  const ys = await Promise.all(["scene", "presentation", "navigation"].map(async (t) => (await page.getByTestId(`bd-target-${t}`).boundingBox())!.y));
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(4);
  const preview = (await page.getByTestId("bd-preview").boundingBox())!;
  expect(preview.height).toBeLessThanOrEqual(110);
  const panel = (await page.getByTestId("backdrop-panel").boundingBox())!;
  // Ausschnitt über die volle Panelbreite, unabhängig vom Seitenverhältnis der Szene
  expect(preview.width).toBeGreaterThan(panel.width - 40);
  expect(preview.width).toBeLessThanOrEqual(panel.width);
});

test("Zoom der Szenenansicht: Fußleiste unten rechts, Vergrößern, Verkleinern, 100 %, Einpassen, Strg+Mausrad", async ({ page }) => {
  await page.getByTestId("insert-shape-rectangle").click();
  const frame = page.locator(".scene-preview .pps-frame");
  const width = async () => (await frame.boundingBox())!.width;
  const value = page.getByTestId("zoom-value");
  await expect(page.getByTestId("zoom-fit")).toHaveAttribute("aria-pressed", "true");
  const fitted = await width();
  const fitPercent = await value.inputValue();

  // Zoom sitzt in der Fußzeile (neben den Meldungen), rechts unten im Fenster
  const footer = page.locator("footer.footer");
  await expect(footer.getByTestId("scene-zoom")).toBeVisible();
  await expect(footer.getByTestId("messages")).toBeVisible();
  const vp = page.viewportSize()!;
  const f = (await footer.boundingBox())!;
  expect(Math.abs(f.y + f.height - vp.height)).toBeLessThan(4);
  const btn = (await page.getByTestId("zoom-fit").boundingBox())!;
  expect(btn.x + btn.width).toBeGreaterThan(vp.width - 60);
  await expect(page.locator("section.center").getByTestId("scene-zoom")).toHaveCount(0);

  await page.getByTestId("zoom-in").click();
  await expect(page.getByTestId("zoom-fit")).toHaveAttribute("aria-pressed", "false");
  expect(await width()).toBeGreaterThan(fitted);
  await page.getByTestId("zoom-100").click();
  await expect(value).toHaveValue("100");
  expect(Math.round(await width())).toBe(Number(await page.locator(".scene-preview .pps-scene").evaluate((e) => parseFloat((e as HTMLElement).style.width))));
  await page.getByTestId("zoom-out").click();
  await expect(value).toHaveValue("75");

  // Strg+Mausrad vergrößert; Einpassen stellt den Ausgangszustand her
  await page.getByTestId("scene-preview").hover();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect(value).toHaveValue("100");
  await page.getByTestId("zoom-fit").click();
  await expect(value).toHaveValue(fitPercent);
  expect(Math.abs((await width()) - fitted)).toBeLessThan(2);

  // Prozentwert tippen: Enter/Verlassen übernimmt, Begrenzung auf 10–400 %, ungültig = alter Wert
  await value.fill("150");
  await value.press("Enter");
  await expect(value).toHaveValue("150");
  expect(Math.abs((await width()) - 1.5 * Number(await page.locator(".scene-preview .pps-scene").evaluate((e) => parseFloat((e as HTMLElement).style.width))))).toBeLessThan(3);
  await value.fill("9999");
  await value.blur();
  await expect(value).toHaveValue("400");
  await value.fill("abc");
  await value.blur();
  await expect(value).toHaveValue("400");
  await expect(page.getByTestId("zoom-fit")).toHaveAttribute("aria-pressed", "false");

  // „Breite“: Szene füllt die Breite der Ansicht, Schaltfläche steht zwischen 100 % und Einpassen
  await page.getByTestId("zoom-width").click();
  await expect(page.getByTestId("zoom-width")).toHaveAttribute("aria-pressed", "true");
  const stageBox = (await page.locator(".scene-stage").boundingBox())!;
  const fw = await width();
  expect(fw).toBeGreaterThan(stageBox.width - 60);
  expect(fw).toBeLessThanOrEqual(stageBox.width);
  const xs = await Promise.all(["zoom-100", "zoom-width", "zoom-fit"].map(async (id) => (await page.getByTestId(id).boundingBox())!.x));
  expect(xs[0]!).toBeLessThan(xs[1]!);
  expect(xs[1]!).toBeLessThan(xs[2]!);
  await page.getByTestId("zoom-fit").click();

  // Bearbeiten bleibt bei fremdem Zoom exakt: Größe über Eigenschaftsfeld unverändert nach Ziehen um 40 px bei 100 %
  await page.getByTestId("zoom-100").click();
  const x0 = Number(await page.getByTestId("sel-x").inputValue());
  const b = (await page.locator(".edit-box.selected").boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  expect(Math.abs(Number(await page.getByTestId("sel-x").inputValue()) - (x0 + 40))).toBeLessThanOrEqual(2);
});
