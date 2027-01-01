import { expect, test, type Page } from "@playwright/test";

const status = (page: Page) => page.getByTestId("autosave-status");
const saved = (page: Page) => expect(status(page)).toContainText("Entwurf lokal gesichert", { timeout: 10_000 });

/** Liest/schreibt Einträge der Entwurfsdatenbank direkt (Test der Persistenz über Reloads hinweg). */
async function idbKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open("pps-drafts", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction("drafts", "readonly").objectStore("drafts").getAllKeys();
          req.onsuccess = () => resolve(req.result.map(String));
        };
      }),
  );
}

async function putRaw(page: Page, key: string, value: unknown): Promise<void> {
  await page.evaluate(
    ([k, v]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("pps-drafts", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("drafts");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("drafts", "readwrite");
          tx.objectStore("drafts").put(v, k as string);
          tx.oncomplete = () => resolve();
        };
      }),
    [key, value] as const,
  );
}

test("Änderungen werden lokal gesichert, Status ist sichtbar, Reload stellt den Stand wieder her", async ({ page }) => {
  await page.goto("/");
  await expect(status(page)).toHaveCount(0); // nichts geändert: kein Eintrag, keine Statusanzeige
  await page.getByTestId("load-sample").click();
  await expect(status(page)).toContainText(/noch nicht lokal gesichert|Sichert lokal|Entwurf lokal gesichert/);
  await saved(page);
  await page.getByTestId("add-scene").click();
  await saved(page);
  const scenesBefore = await page.getByTestId("scene-item").count();
  expect(scenesBefore).toBe(4);

  await page.reload();
  await expect(page.getByTestId("messages")).toContainText("wiederhergestellt");
  await expect(page.getByTestId("scene-item")).toHaveCount(4);
  await expect(page.getByTestId("project-name")).toContainText("Digitale Schulverwaltung");
  await expect(status(page)).toContainText("Entwurf lokal gesichert");
  await expect(page.getByTestId("undo")).toBeDisabled(); // Verlauf beginnt neu
  await expect(page.locator("[data-testid='scene-preview'] .pps-image").first()).toBeVisible(); // Medien sind mit zurück
  await expect(page.getByTestId("no-diagnostics")).toBeVisible();
});

test("Ohne gespeicherten Entwurf startet der Editor leer und sichert erst nach einer Änderung", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(await idbKeys(page).catch(() => [])).toEqual([]);
  await page.getByTestId("presentation-link").click();
  await page.getByTestId("presentation-title").fill("Mein Entwurf");
  await page.getByTestId("presentation-title").blur();
  await saved(page);
  expect(await idbKeys(page)).toEqual(["current"]);
  await page.reload();
  await expect(page.getByTestId("project-name")).toContainText("Mein Entwurf");
});

test("Speicher voll: Fehler wird sichtbar gemeldet, der letzte erfolgreiche Stand bleibt erhalten", async ({ page }) => {
  await page.addInitScript(() => {
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore["put"]>) {
      if ((window as unknown as { __failPut?: boolean }).__failPut) throw new DOMException("voll", "QuotaExceededError");
      return originalPut.apply(this, args);
    };
  });
  await page.goto("/");
  await page.getByTestId("presentation-link").click();
  await page.getByTestId("presentation-title").fill("Erster Stand");
  await page.getByTestId("presentation-title").blur();
  await saved(page);

  await page.evaluate(() => ((window as unknown as { __failPut: boolean }).__failPut = true));
  await page.getByTestId("presentation-title").fill("Zweiter Stand");
  await page.getByTestId("presentation-title").blur();
  await expect(status(page)).toHaveAttribute("role", "alert", { timeout: 10_000 });
  await expect(status(page)).toContainText("Browser-Speicher voll");
  await expect(status(page)).not.toContainText("Entwurf lokal gesichert");
  await expect(page.getByTestId("messages")).toContainText("Browser-Speicher voll");

  await page.reload(); // Init-Skript setzt das Flag zurück
  await expect(page.getByTestId("project-name")).toContainText("Erster Stand");
  await expect(page.getByTestId("project-name")).not.toContainText("Zweiter Stand");
});

test("Speicher nicht verfügbar: Hinweis statt stiller Erfolg, Bearbeiten und Dateispeichern bleiben möglich", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true }));
  await page.goto("/");
  await expect(status(page)).toContainText("nicht verfügbar");
  await expect(status(page)).toHaveAttribute("role", "alert");
  await page.getByTestId("add-scene").click();
  await expect(page.getByTestId("scene-item")).toHaveCount(2);
  await expect(status(page)).not.toContainText("Entwurf lokal gesichert");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("save").click()]);
  expect(download.suggestedFilename()).toMatch(/\.hpres$/);
});

test("Beschädigter Entwurf wird gemeldet und beiseitegelegt, nicht überschrieben; danach funktioniert das Sichern wieder", async ({ page }) => {
  await page.goto("/");
  await putRaw(page, "current", { savedAt: Date.now(), title: "kaputt", bytes: new TextEncoder().encode("kein Archiv") });
  await page.reload();
  await expect(page.getByTestId("messages")).toContainText("nicht lesbar");
  expect(await idbKeys(page)).toEqual(["quarantine"]);

  await page.getByTestId("presentation-link").click();
  await page.getByTestId("presentation-title").fill("Neu angefangen");
  await page.getByTestId("presentation-title").blur();
  await saved(page);
  expect((await idbKeys(page)).sort()).toEqual(["current", "quarantine"]);
});

test("Rückgängig wird ebenfalls gesichert; Neuladen nach Rückgängig zeigt den zurückgenommenen Stand", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("load-sample").click();
  await saved(page);
  await page.getByTestId("add-scene").click();
  await expect(page.getByTestId("scene-item")).toHaveCount(4);
  await saved(page);
  await page.getByTestId("undo").click();
  await expect(page.getByTestId("scene-item")).toHaveCount(3);
  await saved(page);
  await page.reload();
  await expect(page.getByTestId("scene-item")).toHaveCount(3);
});
