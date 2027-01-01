import { expect, test } from "@playwright/test";

test.describe("Farbschema (Dark Mode)", () => {
  test("folgt dem System, lässt sich umschalten und bleibt nach Neuladen erhalten", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const html = page.locator("html");
    const toggle = page.getByTestId("theme-toggle");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-label", /Farbschema: System/);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-label", /Farbschema: Hell/);
    await expect(html).toHaveAttribute("data-theme", "light");

    await toggle.click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", /Farbschema: Dunkel/);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(18, 22, 26)");
  });
});
