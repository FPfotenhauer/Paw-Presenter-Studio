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
  await expect(page.getByTestId("fmt-fill-none")).toHaveAttribute("aria-checked", "true"); // Standard: ungefüllt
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
  await expect(page.getByTestId("scene-title")).toHaveCount(0); // nur Elementeigenschaften
  await page.getByTestId("fmt-fill").getByRole("radio").nth(2).click();
  await page.getByTestId("fmt-stroke-width-8").click();
  await page.getByTestId("insert-shape-ellipse").click();
  const second = preview.locator('.pps-shape[data-shape="ellipse"] ellipse');
  await expect(second).toHaveAttribute("stroke-width", "8");
  expect(await second.getAttribute("fill")).toMatch(/^#[0-9a-fA-F]{6}$/);
});
