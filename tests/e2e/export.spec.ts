import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { NavigationMode } from "@pps/model";
import { openSample } from "./helpers";
import { mkdirSync, readFileSync, copyFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Exportiert das Beispielprojekt im Modus über die Editoroberfläche und liefert den Pfad der heruntergeladenen Datei. */
async function exportSample(page: Page, outPath: string, testInfo: TestInfo, mode: NavigationMode = "slides"): Promise<string> {
  await openSample(page, mode, testInfo);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
  mkdirSync(dirname(outPath), { recursive: true });
  await download.saveAs(outPath);
  return outPath;
}

test("Export erzeugt eine eigenständige Datei, die unter file:// ohne Netzwerk abspielt (Folien; A-06, Q-01)", async ({ page, browser, browserName }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("praesentation.html"), testInfo);
  // Zur Ansicht für Prüfer: letzte Exportdatei ablegen (gitignored).
  const keep = resolve("test-results", "exports", `beispiel-${browserName}.html`);
  mkdirSync(dirname(keep), { recursive: true });
  copyFileSync(exported, keep);

  const html = readFileSync(exported, "utf8");
  expect(html).toMatch(/^<!DOCTYPE html>/);
  expect(html).not.toMatch(/\b(?:src|href)=["'](?!data:|#)/i);
  expect(html).not.toContain("Vue");
  // Autorenmetadaten sind nicht in den eingebetteten Daten (das Wort darf im Validatorcode vorkommen)
  const embedded = /<script type="application\/json" id="pps-data">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
  expect(embedded.length).toBeGreaterThan(1000);
  for (const secret of ["rightsNote", "require-logo", "Beispielprojekt des vertikalen Schnitts"]) {
    expect(embedded).not.toContain(secret);
  }

  // Frischer Kontext: kein Cache, kein Profil, Netzwerk abgeschaltet.
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
  const viewer = await context.newPage();
  const requests: string[] = [];
  const problems: string[] = [];
  viewer.on("request", (r) => requests.push(r.url()));
  viewer.on("console", (m) => {
    if (m.type() !== "error" && m.type() !== "warning") return;
    // Firefox meldet für position:sticky + Fortschrittsanzeige einen reinen Performance-Hinweis; kein Fehler.
    if (m.text().includes("scroll-linked positioning effect")) return;
    problems.push(m.text());
  });
  viewer.on("pageerror", (e) => problems.push(String(e)));

  await viewer.goto(pathToFileURL(exported).href);
  const status = viewer.getByTestId("status");

  // --- Folien
  await expect(viewer.locator(".pps-player")).toHaveAttribute("data-active-mode", "slides");
  await expect(status).toContainText("Folie 1 von 3");
  await expect(viewer.locator(".pps-scene h1")).toHaveText("Digitale Schulverwaltung");
  const sizes = await viewer.locator(".pps-scene img").evaluateAll((imgs) => Promise.all((imgs as HTMLImageElement[]).map((i) => i.decode().then(() => i.naturalWidth))));
  expect(sizes.sort()).toEqual([280, 640]); // Szenenbild und Marken-Logo sind lokal eingebettet
  await expect(viewer.locator("[data-fixed-id='logo']")).toBeVisible();
  await viewer.screenshot({ path: testInfo.outputPath("01-folien.png") });
  await viewer.keyboard.press("ArrowRight");
  await expect(status).toContainText("Folie 2 von 3");
  await viewer.keyboard.press("ArrowLeft");
  await expect(status).toContainText("Folie 1 von 3");

  // Es wurden ausschließlich lokale Ressourcen angefragt; keine CSP-/Skriptfehler.
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
  expect(problems).toEqual([]);
  expect(await viewer.locator("script").count()).toBe(2);
  await context.close();
});

test("Export: Scroll mit Timeline läuft offline, ohne Snapping (S-01 bis S-03)", async ({ page, browser }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("scroll.html"), testInfo, "scroll");
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
  const viewer = await context.newPage();
  const requests: string[] = [];
  const problems: string[] = [];
  viewer.on("request", (r) => requests.push(r.url()));
  viewer.on("pageerror", (e) => problems.push(String(e)));
  await viewer.goto(pathToFileURL(exported).href);
  const status = viewer.getByTestId("status");
  await expect(viewer.locator(".pps-sections")).toHaveCount(0);
  await expect(viewer.locator(".pps-player")).toHaveAttribute("data-active-mode", "scroll");

  await expect(viewer.locator(".pps-station")).toHaveCount(4);
  await expect(viewer.locator(".pps-station").first()).toContainText("Papierzeit");
  const scroller = viewer.locator(".pps-scroll");
  await viewer.mouse.move(640, 400);
  await viewer.mouse.wheel(0, 500);
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(300);
  const stopped = await scroller.evaluate((el) => el.scrollTop);
  await viewer.waitForTimeout(400);
  // kein erzwungenes Snapping: Position bleibt zwischen zwei Szenen stehen (S-03)
  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(stopped);
  await viewer.screenshot({ path: testInfo.outputPath("02-scroll.png") });
  await viewer.keyboard.press("n"); // „Weiter“ springt zur nächsten Szene (S-02)
  await expect(status).toContainText("Szene 2 von 4");
  await viewer.getByRole("button", { name: /2010 · Webanwendungen/ }).click();
  await expect(status).toContainText("Szene 3 von 4");
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
  expect(problems).toEqual([]);
  await context.close();
});

test("Export: Board mit Pfad, freier Kamera und linearer Alternative (B-02 bis B-05)", async ({ page, browser }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("board.html"), testInfo, "board");
  const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
  const viewer = await context.newPage();
  const requests: string[] = [];
  const problems: string[] = [];
  viewer.on("request", (r) => requests.push(r.url()));
  viewer.on("pageerror", (e) => problems.push(String(e)));
  await viewer.goto(pathToFileURL(exported).href);
  const status = viewer.getByTestId("status");
  await expect(viewer.locator(".pps-sections")).toHaveCount(0);
  await expect(viewer.locator(".pps-player")).toHaveAttribute("data-active-mode", "board");

  await expect(viewer.locator(".pps-board")).toBeVisible();
  const board = viewer.locator(".pps-board");
  await expect(status).toContainText("Punkt 1 von 3: Fachverfahren");
  await viewer.screenshot({ path: testInfo.outputPath("03-board-pfad1.png") });
  await viewer.keyboard.press("PageDown");
  await expect(status).toContainText("Punkt 2 von 3: Schnittstellen");
  await viewer.keyboard.press("PageDown");
  await expect(status).toContainText("Punkt 3 von 3: Betrieb");
  const camAtPath = await viewer.locator(".pps-world").getAttribute("data-camera");

  // freie Exploration: Ziehen auf freier Fläche und Zoomen ändert nur die Kamera (B-02)
  await viewer.mouse.move(640, 300);
  await viewer.mouse.down();
  await viewer.mouse.move(760, 340, { steps: 6 });
  await viewer.mouse.up();
  await expect(board).toHaveAttribute("data-nav-mode", "free");
  await viewer.mouse.wheel(0, -300);
  await expect(status).toContainText("Freie Ansicht");
  expect(await viewer.locator(".pps-world").getAttribute("data-camera")).not.toBe(camAtPath);
  await viewer.screenshot({ path: testInfo.outputPath("04-board-frei.png") });
  await viewer.getByRole("button", { name: "Übersicht" }).click();
  await viewer.waitForTimeout(700); // Kamerafahrt abwarten
  await viewer.screenshot({ path: testInfo.outputPath("05-board-uebersicht.png") });
  await viewer.getByRole("button", { name: "Zum Pfad" }).click();
  await expect(board).toHaveAttribute("data-nav-mode", "guided");
  await expect(status).toContainText("Punkt 3 von 3: Betrieb");
  await expect.poll(() => viewer.locator(".pps-world").getAttribute("data-camera")).toBe(camAtPath);

  // Tastatur: Pfeile schwenken, Plus/Minus zoomen, G kehrt zurück
  await viewer.keyboard.press("ArrowRight");
  await viewer.keyboard.press("+");
  await expect(board).toHaveAttribute("data-nav-mode", "free");
  await viewer.keyboard.press("g");
  await expect(board).toHaveAttribute("data-nav-mode", "guided");

  // lineare Alternative
  await viewer.getByRole("button", { name: "Lineare Ansicht" }).click();
  await expect(viewer.locator(".pps-linear .pps-scene")).toHaveCount(3);
  await viewer.getByRole("button", { name: "Räumliche Ansicht" }).click();
  await expect(board).toBeVisible();

  await viewer.keyboard.press("PageUp");
  await expect(status).toContainText("Punkt 2 von 3");
  expect(requests.filter((u) => !u.startsWith("file:") && !u.startsWith("data:"))).toEqual([]);
  expect(problems).toEqual([]);
  await context.close();
});

test("reduzierte Bewegung: direkte Kamerawechsel und erreichbare Navigation (N-05, A-09)", async ({ page, browser }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("praesentation.html"), testInfo, "board");
  const context = await browser.newContext({ offline: true, reducedMotion: "reduce", viewport: { width: 1280, height: 720 } });
  const viewer = await context.newPage();
  await viewer.goto(pathToFileURL(exported).href);
  await expect(viewer.locator(".pps-player")).toHaveAttribute("data-reduced-motion", "true");
  await viewer.keyboard.press("PageDown");
  await expect(viewer.getByTestId("status")).toContainText("Punkt 2 von 3");
  expect(await viewer.locator(".pps-world").evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  // sichtbarer Tastaturfokus: echter Tab-Weg, damit :focus-visible in allen Browsern greift
  await viewer.keyboard.press("Tab");
  const focus = await viewer.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    return { tag: el.tagName, visible: el.matches(":focus-visible"), outline: cs.outlineStyle, width: cs.outlineWidth };
  });
  expect(focus.tag).not.toBe("BODY");
  expect(focus.visible).toBe(true);
  expect(focus.outline).not.toBe("none");
  expect(parseFloat(focus.width)).toBeGreaterThanOrEqual(2);
  await context.close();
});

test("Touch-Viewport: Wiedergabe bleibt bedienbar (Q-02, A-03)", async ({ page, browser }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("praesentation.html"), testInfo);
  const context = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, hasTouch: true });
  const viewer = await context.newPage();
  await viewer.goto(pathToFileURL(exported).href);
  await expect(viewer.getByTestId("status")).toContainText("Folie 1 von 3");
  await viewer.getByRole("button", { name: "Weiter", exact: true }).tap();
  await expect(viewer.getByTestId("status")).toContainText("Folie 2 von 3");
  const overflow = await viewer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(overflow).toBe(true);
  await viewer.screenshot({ path: testInfo.outputPath("touch-folie.png") });
  await context.close();
});

test("manipulierte Playerdaten werden nicht ausgeführt, sondern mit Fehlermeldung abgelehnt", async ({ page, browser }, testInfo) => {
  const exported = await exportSample(page, testInfo.outputPath("praesentation.html"), testInfo);
  const tampered = testInfo.outputPath("manipuliert.html");
  const html = readFileSync(exported, "utf8").replace('"playerDataVersion":1', '"playerDataVersion":7');
  const { writeFileSync } = await import("node:fs");
  writeFileSync(tampered, html);
  const context = await browser.newContext({ offline: true });
  const viewer = await context.newPage();
  await viewer.goto(pathToFileURL(tampered).href);
  await expect(viewer.getByRole("alert")).toContainText("kann nicht gestartet werden");
  await context.close();
});

for (const mode of ["slides", "scroll", "board"] as const) {
  test(`Export: generierte Hintergrundbilder (${mode}) laufen offline unter file:// ohne Verstöße gegen die CSP`, async ({ page, browser }, testInfo) => {
    await openSample(page, mode, testInfo);
    await page.getByTestId("tab-tools").click();
    await page.getByTestId("tool-backdrop").click();
    await page.getByTestId("bd-target-presentation").check();
    await page.getByTestId("bd-kind-waves").click();
    await page.getByTestId("bd-apply").click();
    if (mode !== "slides") {
      await page.getByTestId("bd-target-navigation").check();
      await page.getByTestId("bd-kind-timeline").click();
      await page.getByTestId("bd-apply").click();
    }
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]);
    const file = testInfo.outputPath(`hintergrund-${mode}.html`);
    await download.saveAs(file);

    const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
    const viewer = await context.newPage();
    const problems: string[] = [];
    viewer.on("pageerror", (e) => problems.push(String(e)));
    viewer.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await viewer.goto(pathToFileURL(file).href);
    await expect(viewer.locator(".pps-scene").first()).toHaveCSS("background-image", /data:image\/svg\+xml/);
    if (mode === "scroll") await expect(viewer.locator(".pps-scroll")).toHaveCSS("background-image", /data:image\/svg\+xml/);
    if (mode === "board") await expect(viewer.locator(".pps-backdrop")).toHaveCSS("background-image", /data:image\/svg\+xml/);
    expect(problems).toEqual([]);
    await context.close();
  });
}
