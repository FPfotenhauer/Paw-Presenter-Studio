import type { Diagnostic, Id, PresentationDocument, Scene, Section } from "@pps/model";
import { createId, validateDocument } from "@pps/model";
import { instantiateTemplate } from "@pps/design";

/** Typisierte Dokumentänderungen. Jede Änderung läuft durch dieselbe Validierung wie ein Import. */
export type Command =
  | { type: "AddScene"; sectionId: Id; templateId?: Id; title?: string }
  | { type: "SetSceneTitle"; sceneId: Id; title: string }
  | { type: "SetElementText"; sceneId: Id; elementId: Id; text: string }
  | { type: "UpdateTimelineStation"; sectionId: Id; stationId: Id; label?: string; date?: string }
  | { type: "MoveTimelineStation"; sectionId: Id; stationId: Id; delta: -1 | 1 }
  | { type: "RemoveTimelineStation"; sectionId: Id; stationId: Id }
  | { type: "MoveBoardPlacement"; sectionId: Id; placementId: Id; x: number; y: number }
  | { type: "SetBoardPlacementScale"; sectionId: Id; placementId: Id; scale: number }
  | {
      type: "UpdateFocusPoint";
      sectionId: Id;
      focusPointId: Id;
      patch: { label?: string; centerX?: number; centerY?: number; zoomFactor?: number };
    };

export type CommandResult =
  | { ok: true; document: PresentationDocument; createdSceneId?: Id }
  | { ok: false; diagnostics: Diagnostic[] };

function fail(code: string, path: string, params?: Record<string, string | number>): CommandResult {
  const d: Diagnostic = { code, severity: "error", path };
  if (params) d.params = params;
  return { ok: false, diagnostics: [d] };
}

function allIds(doc: PresentationDocument): Set<string> {
  const ids = new Set<string>();
  for (const s of doc.scenes) {
    ids.add(s.id);
    for (const e of s.elements) ids.add(e.id);
  }
  for (const section of doc.sections) {
    ids.add(section.id);
    if (section.mode === "board") {
      for (const p of section.placements) ids.add(p.id);
      for (const f of section.focusPoints) ids.add(f.id);
    } else {
      for (const i of section.instances) ids.add(i.id);
      if (section.mode === "scroll") for (const st of section.timeline?.stations ?? []) ids.add(st.id);
    }
  }
  return ids;
}

function findSection(doc: PresentationDocument, id: Id): Section | undefined {
  return doc.sections.find((s) => s.id === id);
}

function newScene(doc: PresentationDocument, taken: Set<string>, templateId: Id, title: string): Scene | undefined {
  const inst = instantiateTemplate(doc.designSnapshot.pack, templateId, taken);
  if (!inst) return undefined;
  const id = createId("scene", taken);
  taken.add(id);
  for (const e of inst.elements) taken.add(e.id);
  return { id, title, layoutRef: templateId, elements: inst.elements, readingOrder: inst.readingOrder };
}

/**
 * Wendet einen Command auf eine Kopie an und validiert das Ergebnis vollständig.
 * Das übergebene Dokument bleibt unverändert (Grundlage für spätere Undo/Redo-Historie, P-04).
 */
export function applyCommand(source: PresentationDocument, command: Command): CommandResult {
  const doc = structuredClone(source);
  const taken = allIds(doc);
  let createdSceneId: Id | undefined;

  switch (command.type) {
    case "AddScene": {
      const section = findSection(doc, command.sectionId);
      if (!section) return fail("cmd.unknownSection", "sectionId", { id: command.sectionId });
      const templateId = command.templateId ?? "content";
      const title = command.title ?? "Neue Szene";
      const scene = newScene(doc, taken, templateId, title);
      if (!scene) return fail("cmd.unknownTemplate", "templateId", { id: templateId });
      doc.scenes.push(scene);
      createdSceneId = scene.id;
      if (section.mode === "board") {
        const maxX = Math.max(0, ...section.placements.map((p) => p.x + doc.size.width * p.scale));
        const id = createId("pl", taken);
        taken.add(id);
        section.placements.push({ id, sceneId: scene.id, x: maxX + 200, y: 0, scale: 1 });
        const fid = createId("fp", taken);
        taken.add(fid);
        section.focusPoints.push({
          id: fid,
          label: title,
          centerX: maxX + 200 + doc.size.width / 2,
          centerY: doc.size.height / 2,
          zoomFactor: 1,
        });
        section.path.push(fid);
      } else {
        const instId = createId("inst", taken);
        taken.add(instId);
        section.instances.push({ id: instId, sceneId: scene.id });
        if (section.mode === "scroll" && section.timeline) {
          const sid = createId("st", taken);
          taken.add(sid);
          section.timeline.stations.push({ id: sid, label: title, instanceId: instId });
        }
      }
      break;
    }
    case "SetSceneTitle": {
      const scene = doc.scenes.find((s) => s.id === command.sceneId);
      if (!scene) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      scene.title = command.title;
      break;
    }
    case "SetElementText": {
      const scene = doc.scenes.find((s) => s.id === command.sceneId);
      const el = scene?.elements.find((e) => e.id === command.elementId);
      if (!scene || !el) return fail("cmd.unknownElement", "elementId", { id: command.elementId });
      if (el.type === "text") el.content = command.text;
      else if (el.type === "markdown") el.source = command.text;
      else return fail("cmd.notTextElement", "elementId", { id: el.id });
      break;
    }
    case "UpdateTimelineStation":
    case "MoveTimelineStation":
    case "RemoveTimelineStation": {
      const section = findSection(doc, command.sectionId);
      if (!section || section.mode !== "scroll" || !section.timeline) {
        return fail("cmd.noTimeline", "sectionId", { id: command.sectionId });
      }
      const stations = section.timeline.stations;
      const idx = stations.findIndex((s) => s.id === command.stationId);
      const station = stations[idx];
      if (!station) return fail("cmd.unknownStation", "stationId", { id: command.stationId });
      if (command.type === "UpdateTimelineStation") {
        if (command.label !== undefined) station.label = command.label;
        if (command.date !== undefined) {
          if (command.date === "") delete station.date;
          else station.date = command.date;
        }
      } else if (command.type === "RemoveTimelineStation") {
        stations.splice(idx, 1);
        const instIdx = section.instances.findIndex((i) => i.id === station.instanceId);
        const inst = section.instances[instIdx];
        if (inst) {
          section.instances.splice(instIdx, 1);
          const stillUsed = doc.sections.some((s) =>
            s.mode === "board" ? s.placements.some((p) => p.sceneId === inst.sceneId) : s.instances.some((i) => i.sceneId === inst.sceneId),
          );
          if (!stillUsed) doc.scenes = doc.scenes.filter((s) => s.id !== inst.sceneId);
        }
      } else {
        const target = idx + command.delta;
        if (target < 0 || target >= stations.length) return { ok: true, document: source };
        // Stationen und zugehörige Instanzen gemeinsam umsortieren: Station-Slots behalten ihre Positionen.
        const reordered = [...stations];
        const [moved] = reordered.splice(idx, 1);
        if (moved) reordered.splice(target, 0, moved);
        const slots = section.instances
          .map((inst, i) => ({ inst, i }))
          .filter(({ inst }) => stations.some((s) => s.instanceId === inst.id))
          .map(({ i }) => i);
        const byId = new Map(section.instances.map((i) => [i.id, i]));
        reordered.forEach((st, k) => {
          const slot = slots[k];
          const inst = byId.get(st.instanceId);
          if (slot !== undefined && inst) section.instances[slot] = inst;
        });
        section.timeline.stations = reordered;
      }
      break;
    }
    case "MoveBoardPlacement":
    case "SetBoardPlacementScale": {
      const section = findSection(doc, command.sectionId);
      if (!section || section.mode !== "board") return fail("cmd.notBoard", "sectionId", { id: command.sectionId });
      const placement = section.placements.find((p) => p.id === command.placementId);
      if (!placement) return fail("cmd.unknownPlacement", "placementId", { id: command.placementId });
      if (command.type === "MoveBoardPlacement") {
        placement.x = command.x;
        placement.y = command.y;
      } else placement.scale = command.scale;
      break;
    }
    case "UpdateFocusPoint": {
      const section = findSection(doc, command.sectionId);
      if (!section || section.mode !== "board") return fail("cmd.notBoard", "sectionId", { id: command.sectionId });
      const fp = section.focusPoints.find((f) => f.id === command.focusPointId);
      if (!fp) return fail("cmd.unknownFocusPoint", "focusPointId", { id: command.focusPointId });
      Object.assign(fp, command.patch);
      break;
    }
  }

  const checked = validateDocument(doc);
  if (!checked.ok) return { ok: false, diagnostics: checked.diagnostics };
  return createdSceneId === undefined
    ? { ok: true, document: checked.value }
    : { ok: true, document: checked.value, createdSceneId };
}
