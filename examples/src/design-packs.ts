import type { DesignPack, FixedElement, Rect, TextRoleDef } from "@pps/model";
import { EMBEDDED_ASSETS } from "./assets-data";
import { decodeBase64 } from "./sample-project";
import { createExampleDesignPack } from "./design-pack";

/**
 * Fiktive Beispiel-Designpakete. Alle Namen, Farben und Logos sind frei erfunden und haben kein reales Vorbild.
 * Sie zeigen unterschiedliche Vorgaben: Logo-Position, Schriftfamilien, dunkle Fläche, feste Texte, Regeln.
 * Format: docs/design-pack-format.md.
 */
interface PackSpec {
  id: string;
  name: string;
  logoAssetId: string;
  rightsNote: string;
  logoAlt: string;
  logoRect: Rect;
  clearZone: Rect;
  fixedText?: { id: string; content: string; rect: Rect };
  colors: { primary: string; text: string; surface: string; surfaceAlt: string; accent: string };
  fonts: { heading: string; body: string };
  sizes: { title: number; heading: number; body: number; caption: number };
  /** Bereich für Titel/Überschrift/Inhalt; so bleiben Inhalte außerhalb der Logozone. */
  content: { x: number; width: number; headingY: number; bodyY: number; bodyHeight: number; titleY: number };
  logoSeverity: "warning" | "error";
  zoneSeverity: "info" | "warning" | "error";
}

function buildPack(spec: PackSpec): DesignPack {
  const logo = EMBEDDED_ASSETS.find((a) => a.id === spec.logoAssetId);
  if (!logo) throw new Error(`${spec.logoAssetId} fehlt in den eingebetteten Assets`);
  const fixed: FixedElement[] = [
    { id: "logo", type: "image", assetId: logo.id, alt: spec.logoAlt, rect: spec.logoRect },
  ];
  if (spec.fixedText) {
    fixed.push({ id: spec.fixedText.id, type: "text", content: spec.fixedText.content, textRole: "caption", rect: spec.fixedText.rect });
  }
  const role = (tag: TextRoleDef["tag"], font: string, size: string, color: string, weight: number, lineHeight: number): TextRoleDef => ({
    tag,
    fontToken: font,
    sizeToken: size,
    colorToken: color,
    weight,
    lineHeight,
  });
  const c = spec.content;
  const clearZones = [{ id: "logo-clearspace", rect: spec.clearZone }];
  const modes: DesignPack["templates"][number]["modes"] = ["slides", "scroll", "board"];
  return {
    schemaVersion: 1,
    id: spec.id,
    name: spec.name,
    version: "1.0.0",
    tokens: {
      "color.primary": spec.colors.primary,
      "color.text": spec.colors.text,
      "color.surface": spec.colors.surface,
      "color.surfaceAlt": spec.colors.surfaceAlt,
      "color.accent": spec.colors.accent,
      "font.heading": spec.fonts.heading,
      "font.body": spec.fonts.body,
      "size.title": spec.sizes.title,
      "size.heading": spec.sizes.heading,
      "size.body": spec.sizes.body,
      "size.caption": spec.sizes.caption,
      "space.margin": c.x,
    },
    textRoles: {
      title: role("h1", "font.heading", "size.title", "color.primary", 700, 1.1),
      heading: role("h2", "font.heading", "size.heading", "color.primary", 700, 1.15),
      body: role("p", "font.body", "size.body", "color.text", 400, 1.4),
      caption: role("p", "font.body", "size.caption", "color.text", 400, 1.3),
    },
    assets: [{ id: logo.id, name: logo.name, mime: logo.mime, size: logo.size, sha256: logo.sha256, rightsNote: spec.rightsNote }],
    templates: [
      {
        id: "title",
        name: "Titelszene",
        modes,
        fixedElements: fixed,
        slots: [
          { id: "title", type: "text", textRole: "title", rect: { x: c.x, y: c.titleY, width: c.width, height: 240 }, placeholder: "Titel" },
          { id: "subtitle", type: "text", textRole: "body", rect: { x: c.x, y: c.titleY + 270, width: Math.min(c.width, 1100), height: 120 }, placeholder: "Untertitel" },
        ],
        clearZones,
      },
      {
        id: "content",
        name: "Inhaltsszene",
        modes,
        fixedElements: fixed,
        slots: [
          { id: "heading", type: "text", textRole: "heading", rect: { x: c.x, y: c.headingY, width: c.width, height: 130 }, placeholder: "Überschrift" },
          { id: "body", type: "markdown", textRole: "body", rect: { x: c.x, y: c.bodyY, width: c.width, height: c.bodyHeight }, placeholder: "Inhalt als **Markdown**" },
        ],
        clearZones,
      },
      {
        id: "divider",
        name: "Kapiteltrenner",
        modes,
        fixedElements: fixed,
        slots: [{ id: "chapter", type: "text", textRole: "title", rect: { x: c.x, y: 420, width: c.width, height: 240 }, placeholder: "Kapitel" }],
        clearZones,
      },
    ],
    policies: [
      { id: "require-logo", type: "requiredFixedElement", elementId: "logo", severity: spec.logoSeverity },
      { id: "logo-clearspace", type: "protectedZone", zoneId: "logo-clearspace", templateIds: ["title", "content", "divider"], severity: spec.zoneSeverity },
    ],
  };
}

const FICTION = "Fiktives, selbst erzeugtes Platzhalterlogo ohne reales Vorbild; frei verwendbar im Rahmen der Projektlizenz.";

export function createSchoolDesignPack(): DesignPack {
  return buildPack({
    id: "schule-am-park",
    name: "Schule Am Park (Beispiel)",
    logoAssetId: "school-logo",
    rightsNote: FICTION,
    logoAlt: "Logo der Schule Am Park (Platzhalter)",
    logoRect: { x: 100, y: 930, width: 240, height: 103 },
    clearZone: { x: 70, y: 900, width: 300, height: 160 },
    colors: { primary: "#0F766E", text: "#1F2937", surface: "#FFFBEB", surfaceAlt: "#FEF3C7", accent: "#B45309" },
    fonts: { heading: "Trebuchet MS, Verdana, sans-serif", body: "Verdana, Arial, sans-serif" },
    sizes: { title: 96, heading: 64, body: 40, caption: 28 },
    content: { x: 100, width: 1720, titleY: 300, headingY: 90, bodyY: 250, bodyHeight: 600 },
    logoSeverity: "warning",
    zoneSeverity: "warning",
  });
}

export function createLawDesignPack(): DesignPack {
  return buildPack({
    id: "kanzlei-lindgruen",
    name: "Kanzlei Lindgrün (Beispiel)",
    logoAssetId: "law-logo",
    rightsNote: FICTION,
    logoAlt: "Logo der Kanzlei Lindgrün (Platzhalter)",
    logoRect: { x: 100, y: 60, width: 240, height: 103 },
    clearZone: { x: 70, y: 30, width: 300, height: 160 },
    fixedText: { id: "footer", content: "Vertraulich – Beispieltext", rect: { x: 100, y: 1010, width: 900, height: 40 } },
    colors: { primary: "#1E2A44", text: "#1F2937", surface: "#FFFFFF", surfaceAlt: "#F5F1E8", accent: "#7A5F12" },
    fonts: { heading: "Georgia, Times New Roman, serif", body: "Segoe UI, Arial, sans-serif" },
    sizes: { title: 88, heading: 56, body: 36, caption: 26 },
    content: { x: 100, width: 1720, titleY: 340, headingY: 220, bodyY: 380, bodyHeight: 600 },
    logoSeverity: "error",
    zoneSeverity: "error",
  });
}

export function createStudioDesignPack(): DesignPack {
  return buildPack({
    id: "studio-nacht",
    name: "Studio Nacht (Beispiel, dunkel)",
    logoAssetId: "studio-logo",
    rightsNote: FICTION,
    logoAlt: "Logo von Studio Nacht (Platzhalter)",
    logoRect: { x: 1540, y: 60, width: 280, height: 120 },
    clearZone: { x: 1510, y: 30, width: 340, height: 180 },
    colors: { primary: "#38BDF8", text: "#F3F4F6", surface: "#111827", surfaceAlt: "#1F2937", accent: "#FBBF24" },
    fonts: { heading: "system-ui, Segoe UI, sans-serif", body: "system-ui, Segoe UI, sans-serif" },
    sizes: { title: 104, heading: 64, body: 40, caption: 28 },
    content: { x: 100, width: 1380, titleY: 330, headingY: 100, bodyY: 280, bodyHeight: 700 },
    logoSeverity: "warning",
    zoneSeverity: "warning",
  });
}

export interface ExampleDesign {
  pack: DesignPack;
  /** Binärdaten der Medien des Pakets nach Asset-ID. */
  assets: () => Map<string, Uint8Array>;
}

function assetsOf(pack: DesignPack): () => Map<string, Uint8Array> {
  return () => {
    const out = new Map<string, Uint8Array>();
    for (const d of pack.assets) {
      const embedded = EMBEDDED_ASSETS.find((a) => a.id === d.id);
      if (embedded) out.set(d.id, decodeBase64(embedded.base64));
    }
    return out;
  };
}

/** Alle mitgelieferten Beispielpakete (fiktiv), in Anzeigereihenfolge. */
export function createExampleDesigns(): ExampleDesign[] {
  return [createExampleDesignPack(), createSchoolDesignPack(), createLawDesignPack(), createStudioDesignPack()].map((pack) => ({ pack, assets: assetsOf(pack) }));
}
