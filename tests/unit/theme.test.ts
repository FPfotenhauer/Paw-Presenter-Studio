import { describe, expect, it } from "vitest";
import { nextPreference, parsePreference, resolveTheme } from "../../apps/editor/src/theme";

describe("Farbschema", () => {
  it("fällt bei unbekannten Werten auf system zurück", () => {
    expect(parsePreference("dark")).toBe("dark");
    expect(parsePreference("blau")).toBe("system");
    expect(parsePreference(null)).toBe("system");
  });
  it("wechselt zyklisch system → light → dark → system", () => {
    expect(nextPreference("system")).toBe("light");
    expect(nextPreference("light")).toBe("dark");
    expect(nextPreference("dark")).toBe("system");
  });
  it("löst system anhand der Betriebssystemvorgabe auf", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});
