import type { DesignPack } from "@pps/model";

/** ID des eingebauten neutralen Pakets („Ohne Designpaket“). */
export const NEUTRAL_PACK_ID = "pps-neutral";

/**
 * Eingebaute Minimalgrundlage für Projekte ohne Corporate-Design-Paket.
 * Das Paket wird wie jedes andere als Snapshot ins Projekt kopiert, enthält aber keine festen Markenelemente,
 * Policies oder Assets. Damit bleibt das Dokumentmodell einheitlich (Textrollen und Vorlagen sind immer vorhanden).
 */
export function createNeutralDesignPack(): DesignPack {
  return {
    schemaVersion: 1,
    id: NEUTRAL_PACK_ID,
    name: "Ohne Designpaket",
    version: "1.0.0",
    tokens: {
      "color.text": "#14202b",
      "color.heading": "#14202b",
      "color.surface": "#ffffff",
      "font.body": "system-ui",
      "size.title": 88,
      "size.heading": 60,
      "size.body": 40,
      "size.caption": 28,
    },
    textRoles: {
      title: { tag: "h1", fontToken: "font.body", sizeToken: "size.title", colorToken: "color.heading", weight: 700, lineHeight: 1.1 },
      heading: { tag: "h2", fontToken: "font.body", sizeToken: "size.heading", colorToken: "color.heading", weight: 700, lineHeight: 1.15 },
      body: { tag: "p", fontToken: "font.body", sizeToken: "size.body", colorToken: "color.text", weight: 400, lineHeight: 1.35 },
      caption: { tag: "p", fontToken: "font.body", sizeToken: "size.caption", colorToken: "color.text", weight: 400, lineHeight: 1.3 },
    },
    assets: [],
    templates: [
      {
        id: "title",
        name: "Titelszene",
        modes: ["slides", "scroll", "board"],
        fixedElements: [],
        slots: [
          { id: "title", type: "text", textRole: "title", rect: { x: 100, y: 330, width: 1700, height: 240 }, placeholder: "Titel" },
          { id: "subtitle", type: "text", textRole: "body", rect: { x: 100, y: 600, width: 1200, height: 120 }, placeholder: "Untertitel" },
        ],
        clearZones: [],
      },
      {
        id: "content",
        name: "Inhaltsszene",
        modes: ["slides", "scroll", "board"],
        fixedElements: [],
        slots: [
          { id: "heading", type: "text", textRole: "heading", rect: { x: 100, y: 80, width: 1700, height: 140 }, placeholder: "Überschrift" },
          { id: "body", type: "markdown", textRole: "body", rect: { x: 100, y: 260, width: 1700, height: 700 }, placeholder: "Inhalt als Markdown" },
        ],
        clearZones: [],
      },
    ],
    policies: [],
  };
}
