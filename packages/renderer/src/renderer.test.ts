// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { parseMarkdown, renderScene, sanitizeUrl, renderMarkdownBlocks, type RenderContext } from "./index";

function ctx(): RenderContext {
  const { document: d } = createSampleProject();
  return {
    doc: document,
    design: d.designSnapshot.pack,
    size: d.size,
    resolveAssetUrl: (id) => (id === "test-image" || id === "brand-logo" ? `data:image/png;base64,AAAA` : undefined),
  };
}

function mdHtml(src: string): HTMLElement {
  const host = document.createElement("div");
  host.appendChild(renderMarkdownBlocks(document, parseMarkdown(src)));
  return host;
}

describe("sanitizeUrl", () => {
  it("erlaubt nur http(s), mailto und interne Anker", () => {
    expect(sanitizeUrl("https://example.org/a?b=1")).toBe("https://example.org/a?b=1");
    expect(sanitizeUrl("mailto:a@example.org")).toBe("mailto:a@example.org");
    expect(sanitizeUrl("#szene-1")).toBe("#szene-1");
    for (const bad of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " javascript:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:x",
      "//evil.example",
      "file:///etc/passwd",
      "https://a b",
    ]) {
      expect(sanitizeUrl(bad), bad).toBeUndefined();
    }
  });
});

describe("sicheres Markdown (E-05)", () => {
  it("rendert Grundelemente konsistent", () => {
    const h = mdHtml("# Titel\n\nText mit **fett**, *kursiv* und `code`.\n\n- a\n- b\n\n1. eins\n2. zwei\n\n```\nx < y\n```");
    expect(h.querySelector("h2")?.textContent).toBe("Titel");
    expect(h.querySelector("strong")?.textContent).toBe("fett");
    expect(h.querySelector("em")?.textContent).toBe("kursiv");
    expect(h.querySelectorAll("ul li")).toHaveLength(2);
    expect(h.querySelectorAll("ol li")).toHaveLength(2);
    expect(h.querySelector("pre code")?.textContent).toBe("x < y");
  });

  it("führt kein rohes HTML aus, sondern zeigt es als Text", () => {
    const h = mdHtml('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n**<b onclick=x>fett</b>**');
    expect(h.querySelector("script")).toBeNull();
    expect(h.querySelector("img")).toBeNull();
    expect(h.querySelector("b")).toBeNull();
    expect(h.textContent).toContain("<script>alert(1)</script>");
  });

  it("entfernt gefährliche Links, behält externe sicher", () => {
    const h = mdHtml("[böse](javascript:alert(1)) und [gut](https://example.org) und [Mail](mailto:a@b.de)");
    const links = [...h.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://example.org", "mailto:a@b.de"]);
    expect(links[0]?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(h.textContent).toContain("böse");
    expect(h.innerHTML).not.toContain("javascript:");
  });

  it("begrenzt die Verschachtelung ohne Absturz", () => {
    const evil = "*".repeat(5000) + "x" + "[".repeat(5000);
    expect(() => parseMarkdown(evil)).not.toThrow();
  });
});

describe("renderScene", () => {
  it("rendert Text über Textknoten, Bild mit Alt-Text und festes Branding als eigene Ebene", () => {
    const { document: d } = createSampleProject();
    const el = renderScene(ctx(), d.scenes[0]!);
    expect(el.querySelector("h1")?.textContent).toBe("Digitale Schulverwaltung");
    expect(el.querySelector("img[alt^='Abstraktes']")).not.toBeNull();
    const brand = el.querySelector("[data-layer='brand']");
    expect(brand?.querySelector("[data-fixed-id='logo']")).not.toBeNull();
    expect(el.style.width).toBe("1920px");
  });

  it("entschärft HTML in Textinhalten (nur Textknoten)", () => {
    const { document: d } = createSampleProject();
    const scene = structuredClone(d.scenes[0]!);
    const t = scene.elements[0]!;
    if (t.type !== "text") throw new Error("test setup");
    t.content = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
    const el = renderScene(ctx(), scene);
    expect(el.querySelector("script")).toBeNull();
    expect(el.querySelectorAll("img")).toHaveLength(2); // Szenenbild und Logo, kein injiziertes
    expect(el.querySelector("h1")?.textContent).toContain("<script>");
  });

  it("folgt der Lesereihenfolge im DOM, nicht der Ebenenreihenfolge", () => {
    const { document: d } = createSampleProject();
    const scene = structuredClone(d.scenes[0]!);
    scene.readingOrder = ["intro-image", "intro-subtitle", "intro-title"];
    const ids = [...renderScene(ctx(), scene).querySelectorAll(":scope > [data-element-id]")].map((e) => e.getAttribute("data-element-id"));
    expect(ids).toEqual(["intro-image", "intro-subtitle", "intro-title"]);
  });

  it("rendert deterministisch", () => {
    const { document: d } = createSampleProject();
    expect(renderScene(ctx(), d.scenes[1]!).outerHTML).toBe(renderScene(ctx(), d.scenes[1]!).outerHTML);
  });

  it("rendert Formen als SVG mit Token-Farben; ohne Textalternative für Screenreader ausgeblendet", () => {
    const { document: d } = createSampleProject();
    const scene = structuredClone(d.scenes[0]!);
    const base = { rect: { x: 0, y: 0, width: 200, height: 100 }, zIndex: 5 };
    scene.elements.push(
      { id: "s1", type: "shape", shape: "ellipse", fillToken: "color.surface", strokeToken: "color.text", strokeWidth: 4, alt: "Kreis", ...base },
      { id: "s2", type: "shape", shape: "arrow", strokeToken: "color.text", strokeWidth: 8, ...base },
      { id: "s3", type: "shape", shape: "triangle", fillToken: "color.text", strokeWidth: 0, ...base },
    );
    const root = renderScene(ctx(), scene);
    const s1 = root.querySelector<HTMLElement>('[data-element-id="s1"]')!;
    expect(s1.getAttribute("role")).toBe("img");
    expect(s1.getAttribute("aria-label")).toBe("Kreis");
    expect(s1.querySelector("ellipse")?.getAttribute("fill")).toBe(d.designSnapshot.pack.tokens["color.surface"]);
    const s2 = root.querySelector<HTMLElement>('[data-element-id="s2"]')!;
    expect(s2.getAttribute("aria-hidden")).toBe("true");
    expect(s2.querySelectorAll("line, polygon")).toHaveLength(2);
    expect(root.querySelector('[data-element-id="s3"] polygon')?.getAttribute("stroke")).toBe("none");
  });
});
