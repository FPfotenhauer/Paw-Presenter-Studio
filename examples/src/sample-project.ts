import type { AssetDescriptor, Navigation, NavigationMode, PresentationDocument, Scene } from "@pps/model";
import { EMBEDDED_ASSETS } from "./assets-data";
import { createExampleDesignPack } from "./design-pack";

export function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export interface SampleProject {
  document: PresentationDocument;
  /** Binärdaten aller Assets (Projekt und Designpaket) nach ID. */
  assets: Map<string, Uint8Array>;
}

function contentScene(id: string, title: string, body: string): Scene {
  return {
    id,
    title,
    layoutRef: "content",
    elements: [
      { id: `${id}-heading`, type: "text", rect: { x: 100, y: 100, width: 1380, height: 130 }, zIndex: 0, content: title, style: { textRole: "heading" } },
      { id: `${id}-body`, type: "markdown", rect: { x: 100, y: 280, width: 1700, height: 700 }, zIndex: 1, source: body, style: { textRole: "body" } },
    ],
    readingOrder: [`${id}-heading`, `${id}-body`],
  };
}

/** Typisiertes, versioniertes Beispielprojekt mit Folien-, Scroll- und Boardabschnitt (A-02). */
export function createSampleProject(mode: NavigationMode = "slides"): SampleProject {
  const testImage = EMBEDDED_ASSETS.find((a) => a.id === "test-image");
  if (!testImage) throw new Error("test-image fehlt in den eingebetteten Assets");
  const projectAssets: AssetDescriptor[] = [
    {
      id: testImage.id,
      name: testImage.name,
      mime: testImage.mime,
      size: testImage.size,
      sha256: testImage.sha256,
      rightsNote: "Selbst erzeugtes, neutrales Testbild.",
    },
  ];

  const intro: Scene = {
    id: "intro",
    title: "Willkommen",
    layoutRef: "title",
    elements: [
      { id: "intro-title", type: "text", rect: { x: 100, y: 330, width: 1700, height: 240 }, zIndex: 0, content: "Digitale Schulverwaltung", style: { textRole: "title" } },
      { id: "intro-subtitle", type: "text", rect: { x: 100, y: 600, width: 900, height: 120 }, zIndex: 1, content: "Ein Beispiel für Folien, Scroll und Board", style: { textRole: "body" } },
      { id: "intro-image", type: "image", rect: { x: 1100, y: 640, width: 720, height: 360 }, zIndex: 2, assetId: "test-image", alt: "Abstraktes Testbild mit grünen Kreisen und Bändern", fit: "contain" },
    ],
    readingOrder: ["intro-title", "intro-subtitle", "intro-image"],
  };
  const agenda = contentScene(
    "agenda",
    "Überblick",
    "- **Historie** als scrollbare Timeline\n- **Architektur** auf einem frei erkundbaren Board\n- **Fazit** als klassische Folie\n\nMehr unter [Beispielseite](https://example.org/hilfe).",
  );
  const history = [
    contentScene("h1", "1990er: Papier und Karteikarten", "Verwaltung lief auf **Papier**. Daten lagen in Ordnern und Karteikästen."),
    contentScene("h2", "2000er: Erste Fachverfahren", "Lokale Programme ersetzen Karteien.\n\n1. Einzelplatzlösungen\n2. Erste Netzwerkfreigaben"),
    contentScene("h3", "2010er: Webanwendungen", "Zentrale Portale, aber *viele* getrennte Systeme.\n\n```\nSchnittstellen = Handarbeit\n```"),
    contentScene("h4", "Heute: Integration", "Zusammenführung von Verfahren, Datenschutz und **Barrierefreiheit** als Daueraufgabe."),
  ];
  const arch = [
    contentScene("a1", "Fachverfahren", "Kernanwendungen für Schülerdaten und Organisation."),
    contentScene("a2", "Schnittstellen", "Austauschformate zwischen den Verfahren und Portalen."),
    contentScene("a3", "Betrieb", "Betrieb, Datenschutz und Support als Querschnitt."),
  ];
  const outro: Scene = {
    id: "outro",
    title: "Fazit",
    layoutRef: "title",
    elements: [
      { id: "outro-title", type: "text", rect: { x: 100, y: 330, width: 1700, height: 240 }, zIndex: 0, content: "Vielen Dank", style: { textRole: "title" } },
    ],
    readingOrder: ["outro-title"],
  };

  // Die Navigation der Präsentation ist wählbar (ADR-012). Je Modus gibt es passende Beispielszenen.
  const navigation: Navigation =
    mode === "scroll"
      ? {
          mode: "scroll",
          axis: "vertical",
          instances: history.map((s) => ({ id: `i-${s.id}`, sceneId: s.id })),
          timeline: {
            stations: [
              { id: "t1", label: "Papierzeit", date: "1990", instanceId: "i-h1" },
              { id: "t2", label: "Fachverfahren", date: "2000", instanceId: "i-h2" },
              { id: "t3", label: "Webanwendungen", date: "2010", instanceId: "i-h3" },
              { id: "t4", label: "Integration", date: "Heute", instanceId: "i-h4" },
            ],
          },
        }
      : mode === "board"
        ? {
            mode: "board",
            placements: [
              { id: "b1", sceneId: "a1", x: 0, y: 0, scale: 1 },
              { id: "b2", sceneId: "a2", x: 2500, y: 400, scale: 1 },
              { id: "b3", sceneId: "a3", x: 1200, y: 1500, scale: 0.8 },
            ],
            focusPoints: [
              { id: "f1", label: "Fachverfahren", centerX: 960, centerY: 540, zoomFactor: 1 },
              { id: "f2", label: "Schnittstellen", centerX: 3460, centerY: 940, zoomFactor: 1 },
              { id: "f3", label: "Betrieb", centerX: 1840, centerY: 1932, zoomFactor: 1.2 },
            ],
            path: ["f1", "f2", "f3"],
          }
        : {
            mode: "slides",
            instances: [
              { id: "i-intro", sceneId: "intro" },
              { id: "i-agenda", sceneId: "agenda" },
              { id: "i-outro", sceneId: "outro" },
            ],
          };
  const scenes = mode === "scroll" ? history : mode === "board" ? arch : [intro, agenda, outro];

  const document: PresentationDocument = {
    schemaVersion: 1,
    id: "p-example",
    title: "Digitale Schulverwaltung",
    description: "Beispielprojekt des vertikalen Schnitts",
    size: { width: 1920, height: 1080 },
    designSnapshot: { pack: createExampleDesignPack() },
    scenes,
    navigation,
    assets: projectAssets,
  };

  const assets = new Map<string, Uint8Array>();
  // nur die vom Beispielprojekt und seinem Designpaket verwendeten Medien
  for (const a of EMBEDDED_ASSETS) if (a.id === "test-image" || a.id === "brand-logo") assets.set(a.id, decodeBase64(a.base64));
  return { document, assets };
}
