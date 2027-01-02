import type { Page, TestInfo } from "@playwright/test";
import { createSampleProject } from "@pps/examples";
import { saveProject } from "@pps/project-storage";
import type { NavigationMode } from "@pps/model";
import { writeFileSync } from "node:fs";

/** Öffnet die Beispielpräsentation im gewünschten Navigationsmodus über den echten Archivimport des Editors. */
export async function openSample(page: Page, mode: NavigationMode, testInfo: TestInfo): Promise<void> {
  const { document, assets } = createSampleProject(mode);
  const saved = await saveProject(document, assets);
  if (!saved.ok) throw new Error("Beispielarchiv konnte nicht erzeugt werden");
  const file = testInfo.outputPath(`beispiel-${mode}.hpres`);
  writeFileSync(file, saved.value);
  await page.goto("/");
  await page.getByTestId("open-input").setInputFiles(file);
  await page.getByText("Präsentation geöffnet").first().waitFor();
}
