import type { DesignPack } from "@pps/model";
import { EMBEDDED_ASSETS } from "./assets-data";

function requireLogo() {
  const logo = EMBEDDED_ASSETS.find((a) => a.id === "brand-logo");
  if (!logo) throw new Error("brand-logo fehlt in den eingebetteten Assets");
  return logo;
}

/**
 * Fiktives Designpaket „Beispiel-Institution“. Kein reales Logo, keine realen Vorgaben.
 * Aufbau und Felder: docs/design-pack-format.md.
 */
export function createExampleDesignPack(version = "1.0.0", primary = "#176B52"): DesignPack {
  const logo = requireLogo();
  const logoRect = { x: 1550, y: 60, width: 280, height: 120 };
  const clearZone = { id: "logo-clearspace", rect: { x: 1520, y: 30, width: 340, height: 180 } };
  const fixedLogo = {
    id: "logo",
    type: "image" as const,
    assetId: "brand-logo",
    alt: "Logo der Beispiel-Institution (Platzhalter)",
    rect: logoRect,
  };
  return {
    schemaVersion: 1,
    id: "institution-example",
    name: "Beispiel-Institution",
    version,
    tokens: {
      "color.primary": primary,
      "color.text": "#183241",
      "color.surface": "#FFFFFF",
      "color.surfaceAlt": "#EEF4F1",
      "color.accent": "#B4541A",
      "font.heading": "system-ui",
      "font.body": "system-ui",
      "size.title": 96,
      "size.heading": 64,
      "size.body": 40,
      "size.caption": 28,
      "space.margin": 100,
    },
    textRoles: {
      title: { tag: "h1", fontToken: "font.heading", sizeToken: "size.title", colorToken: "color.primary", weight: 700, lineHeight: 1.1 },
      heading: { tag: "h2", fontToken: "font.heading", sizeToken: "size.heading", colorToken: "color.primary", weight: 700, lineHeight: 1.15 },
      body: { tag: "p", fontToken: "font.body", sizeToken: "size.body", colorToken: "color.text", weight: 400, lineHeight: 1.35 },
      caption: { tag: "p", fontToken: "font.body", sizeToken: "size.caption", colorToken: "color.text", weight: 400, lineHeight: 1.3 },
    },
    assets: [
      {
        id: logo.id,
        name: logo.name,
        mime: logo.mime,
        size: logo.size,
        sha256: logo.sha256,
        rightsNote: "Fiktives, selbst erzeugtes Platzhalterlogo ohne reales Vorbild; frei verwendbar im Rahmen der Projektlizenz.",
      },
    ],
    templates: [
      {
        id: "title",
        name: "Titelszene",
        modes: ["slides", "scroll", "board"],
        fixedElements: [fixedLogo],
        slots: [
          { id: "title", type: "text", textRole: "title", rect: { x: 100, y: 330, width: 1700, height: 240 }, placeholder: "Titel" },
          { id: "subtitle", type: "text", textRole: "body", rect: { x: 100, y: 600, width: 900, height: 120 }, placeholder: "Untertitel" },
        ],
        clearZones: [clearZone],
      },
      {
        id: "content",
        name: "Inhaltsszene",
        modes: ["slides", "scroll", "board"],
        fixedElements: [fixedLogo],
        slots: [
          { id: "heading", type: "text", textRole: "heading", rect: { x: 100, y: 100, width: 1380, height: 130 }, placeholder: "Überschrift" },
          { id: "body", type: "markdown", textRole: "body", rect: { x: 100, y: 280, width: 1700, height: 700 }, placeholder: "Inhalt als **Markdown**" },
        ],
        clearZones: [clearZone],
      },
    ],
    policies: [
      { id: "require-logo", type: "requiredFixedElement", elementId: "logo", severity: "error" },
      { id: "logo-clearspace", type: "protectedZone", zoneId: "logo-clearspace", templateIds: ["title", "content"], severity: "warning" },
    ],
  };
}
