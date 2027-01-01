import type { DesignPack, Diagnostic, PresentationDocument, Result, Scene } from "@pps/model";
import { LIMITS, createId, validateDocument } from "@pps/model";
import { createNeutralDesignPack, instantiateTemplate } from "@pps/design";

export type StartLayout = "title" | "content" | "blank";

export interface NewPresentationOptions {
  /** Dokument-ID; wird vom Aufrufer erzeugt, damit die Funktion deterministisch bleibt. */
  id: string;
  title: string;
  description?: string;
  /** Erste Szene: Titel- oder Inhaltsfolie aus dem Designpaket oder eine leere Folie ohne Elemente. */
  start: StartLayout;
  /**
   * Das gewählte Designpaket wird als Snapshot ins Projekt kopiert (CD-07).
   * Ohne Angabe wird das eingebaute neutrale Paket „Ohne Designpaket“ verwendet.
   */
  pack?: DesignPack;
}

/** Standardformat der Szenen: 16:9 in logischen Einheiten (P-01, E-08). */
export const DEFAULT_SCENE_SIZE = { width: 1920, height: 1080 } as const;

/**
 * Erzeugt ein neues, vollständig validiertes Projekt mit einem Folienabschnitt und einer ersten Szene
 * aus einer Vorlage des Designpakets (P-01, CD-03).
 */
export function createPresentation(options: NewPresentationOptions): Result<PresentationDocument> {
  const title = options.title.trim();
  const description = options.description?.trim() ?? "";
  const problems: Diagnostic[] = [];
  if (title.length < 1 || title.length > LIMITS.maxTitleLength) {
    problems.push({ code: "new.badTitle", severity: "error", path: "title", params: { max: LIMITS.maxTitleLength } });
  }
  if (description.length > LIMITS.maxDescriptionLength) {
    problems.push({ code: "new.badDescription", severity: "error", path: "description", params: { max: LIMITS.maxDescriptionLength } });
  }
  const pack = options.pack ?? createNeutralDesignPack();
  const templateId = options.start;
  const instantiated = options.start === "blank" ? { elements: [], readingOrder: [] } : instantiateTemplate(pack, templateId);
  if (!instantiated) {
    problems.push({ code: "cmd.unknownTemplate", severity: "error", path: "start", params: { id: templateId } });
  }
  if (problems.length > 0 || !instantiated) return { ok: false, diagnostics: problems };

  const taken = new Set<string>(instantiated.elements.map((e) => e.id));
  const sceneId = createId("scene", taken);
  taken.add(sceneId);
  const elements = instantiated.elements.map((e, i) =>
    i === 0 && options.start === "title" && e.type === "text" ? { ...e, content: title } : e,
  );
  const scene: Scene = {
    id: sceneId,
    title: options.start === "title" ? "Titel" : options.start === "blank" ? "Leere Folie" : "Erste Folie",
    ...(options.start === "blank" ? {} : { layoutRef: templateId }),
    elements,
    readingOrder: instantiated.readingOrder,
  };
  const doc: PresentationDocument = {
    schemaVersion: 1,
    id: options.id,
    title,
    size: { ...DEFAULT_SCENE_SIZE },
    designSnapshot: { pack: structuredClone(pack) },
    scenes: [scene],
    sections: [{ id: "section-1", title: "Einstieg", mode: "slides", instances: [{ id: "inst-1", sceneId }] }],
    assets: [],
  };
  if (description) doc.description = description;
  return validateDocument(doc);
}
