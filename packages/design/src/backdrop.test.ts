import { describe, expect, it } from "vitest";
import { createExampleDesignPack } from "@pps/examples";
import { BACKDROP_KINDS, type Backdrop } from "@pps/model";
import { backdropCss, resolveBackdropColor } from "./index";

const pack = createExampleDesignPack();
const base: Backdrop = { kind: "dots", color: "color.primary", opacity: 0.12, size: 80 };

describe("Hintergrundbilder", () => {
  it("löst Token und Farbwerte auf, unbekannte Token fallen auf Grau", () => {
    expect(resolveBackdropColor(pack, "color.primary")).toBe(String(pack.tokens["color.primary"]).toUpperCase());
    expect(resolveBackdropColor(pack, "#0070c0")).toBe("#0070C0");
    expect(resolveBackdropColor(pack, "color.gibtEsNicht")).toBe("#808080");
    expect(resolveBackdropColor(pack, "red; background:url(x)")).toBe("#808080");
  });

  it("erzeugt für jedes Muster ein sicheres, deterministisches CSS ohne Fremdinhalt", () => {
    for (const kind of BACKDROP_KINDS) {
      const css = backdropCss(pack, { ...base, kind });
      expect(backdropCss(pack, { ...base, kind })).toEqual(css);
      if (kind === "gradient") expect(css.image).toMatch(/^linear-gradient\(/);
      else {
        expect(css.image).toMatch(/^url\("data:image\/svg\+xml,[A-Za-z0-9%._~!*'()-]+"\)$/);
        const svg = decodeURIComponent(css.image.slice('url("data:image/svg+xml,'.length, -2));
        expect(svg).not.toMatch(/script|href|javascript|on\w+=/i);
      }
    }
  });

  it("klemmt Werte und wählt Wiederholung nach Ausrichtung der Zeitleiste", () => {
    expect(backdropCss(pack, { ...base, kind: "grid", size: 100000, opacity: 9 }).size).toBe("400px 400px");
    expect(backdropCss(pack, { ...base, kind: "timeline", direction: "vertical" }).repeat).toBe("repeat-y");
    expect(backdropCss(pack, { ...base, kind: "timeline" }).repeat).toBe("repeat-x");
  });
});
