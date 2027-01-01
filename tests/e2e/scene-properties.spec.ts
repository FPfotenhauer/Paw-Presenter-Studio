import { expect, test } from "@playwright/test";
import { openSample } from "./helpers";

test.describe("Eigenschaften von Szene und Präsentation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("load-sample").click();
  });

  test("Szene zeigt ihre Eigenschaften, das Präsentations-Panel erscheint nur bei angewählter Präsentation", async ({ page }) => {
    await expect(page.getByTestId("scene-title")).toBeVisible();
    await expect(page.getByTestId("presentation-props")).toHaveCount(0);
    await page.locator("[data-testid='presentation-link']").click();
    await expect(page.getByTestId("presentation-props")).toBeVisible();
    await expect(page.getByTestId("scene-title")).toHaveCount(0);
    await page.locator("[data-testid='scene-list'] .scene-btn").first().click();
    await expect(page.getByTestId("presentation-props")).toHaveCount(0);
  });

  test("Hintergrund und Layout der Szene", async ({ page }) => {
    await expect(page.getByTestId("scene-layout")).toContainText("Layout:");
    await page.getByTestId("scene-background").selectOption("color.surfaceAlt");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toHaveCSS("background-color", "rgb(238, 244, 241)");
    await page.getByTestId("scene-background").selectOption("");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  });

  test("Präsentation: Titel, Standard-Hintergrund und Szenengröße", async ({ page }) => {
    await page.locator("[data-testid='presentation-link']").click();
    await page.getByTestId("presentation-title").fill("Anfang");
    await page.getByTestId("presentation-title").blur();
    await expect(page.getByTestId("presentation-link").locator(".tree-title")).toHaveText("Anfang");

    await page.getByTestId("presentation-background").selectOption("color.surfaceAlt");
    await page.locator("[data-testid='scene-list'] .scene-btn").first().click();
    await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toHaveCSS("background-color", "rgb(238, 244, 241)");
    // eigener Szenenhintergrund überschreibt den Standard der Präsentation
    await page.getByTestId("scene-background").selectOption("color.surface");
    await expect(page.getByTestId("scene-preview").locator(".pps-scene")).toHaveCSS("background-color", "rgb(255, 255, 255)");

    await page.locator("[data-testid='presentation-link']").click();
    await page.getByTestId("presentation-size-preset").selectOption("4:3");
    await expect(page.getByTestId("presentation-width")).toHaveValue("1600");
    await expect(page.getByTestId("presentation-height")).toHaveValue("1200");
    await page.getByTestId("presentation-width").fill("1700");
    await page.getByTestId("presentation-width").blur();
    await expect(page.getByTestId("presentation-size-preset")).toHaveValue("custom");
  });

  test("Präsentation: Navigation wechseln und Designpaket ausdrücklich wechseln", async ({ page }) => {
    await page.locator("[data-testid='presentation-link']").click();
    await page.getByTestId("navigation-mode").selectOption("board");
    await expect(page.locator("[data-placement-id]")).toHaveCount(3);
    await page.getByTestId("navigation-mode").selectOption("slides");
    await expect(page.locator("[data-placement-id]")).toHaveCount(0);

    await expect(page.getByTestId("presentation-design-change")).toBeDisabled();
    await page.getByTestId("presentation-design").selectOption({ label: "Ohne Designpaket" });
    await page.getByTestId("presentation-design-change").click();
    await expect(page.getByTestId("messages")).toContainText("Designpaket gewechselt");
    await expect(page.getByTestId("design-pack")).toContainText("Ohne Designpaket");
  });

  test("Slides: Position; Scroll: Station der Szene", async ({ page }, testInfo) => {
    await expect(page.getByTestId("position-slides")).toHaveText("Folie 1 von 3");
    await openSample(page, "scroll", testInfo);
    await page.locator("[data-testid='scene-list'] .scene-btn").first().click();
    await page.getByTestId("pos-station-label").fill("Aktenordner");
    await page.getByTestId("pos-station-label").blur();
    await page.locator("[data-testid='presentation-link']").click();
    await expect(page.getByTestId("station-label-t1")).toHaveValue("Aktenordner");
  });

  test("Board-Szene: Position und Größe einstellbar", async ({ page }, testInfo) => {
    await openSample(page, "board", testInfo);
    await page.locator("[data-testid='scene-list'] .scene-btn").nth(2).click(); // b3, Skalierung 0.8
    await expect(page.getByTestId("pos-w")).toHaveValue("1536");
    await page.getByTestId("pos-w").fill("960");
    await page.getByTestId("pos-w").blur();
    await expect(page.getByTestId("pos-scale")).toHaveValue("0.5");
    await expect(page.getByTestId("pos-h")).toHaveValue("540");
    await page.getByTestId("pos-x").fill("1300");
    await page.getByTestId("pos-x").blur();
    await page.locator("[data-testid='presentation-link']").click();
    await expect(page.getByTestId("pl-x-b3")).toHaveValue("1300");
  });
});
