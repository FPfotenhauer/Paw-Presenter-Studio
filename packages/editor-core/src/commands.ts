import type { AssetDescriptor, BoardNavigation, DesignPack, Diagnostic, Id, NavigationMode, PresentationDocument, Rect, Scene, SceneElement, Size } from "@pps/model";
import { allAssetDescriptors, createId, validateDocument } from "@pps/model";
import { instantiateTemplate } from "@pps/design";

/** Typisierte Dokumentänderungen. Jede Änderung läuft durch dieselbe Validierung wie ein Import. */
export type Command =
  | { type: "AddScene"; templateId?: Id; title?: string }
  | { type: "SetSceneTitle"; sceneId: Id; title: string }
  | { type: "SetPresentationTitle"; title: string }
  | { type: "SetPresentationBackground"; token?: string }
  | { type: "SetNavigationMode"; mode: NavigationMode }
  | { type: "SetPresentationSize"; size: Size }
  /** Ersetzt den Design-Snapshot ausdrücklich durch ein anderes Paket; Referenzen werden angepasst (CD-07). */
  | { type: "ChangeDesignPack"; pack: DesignPack }
  | { type: "SetSceneBackground"; sceneId: Id; /** Farb-Token des Designpakets; fehlt er, gilt der Standardhintergrund. */ token?: string }
  | { type: "SetElementText"; sceneId: Id; elementId: Id; text: string }
  | { type: "AddAsset"; asset: AssetDescriptor }
  | {
      type: "AddElement";
      sceneId: Id;
      element: { kind: "text" | "markdown" } | { kind: "image"; assetId: Id; alt: string };
      rect?: Rect;
    }
  | { type: "SetElementRect"; sceneId: Id; elementId: Id; rect: Rect }
  | { type: "SetElementTextRole"; sceneId: Id; elementId: Id; textRole: string }
  | { type: "SetImageProps"; sceneId: Id; elementId: Id; patch: { alt?: string; decorative?: boolean; fit?: "contain" | "cover" } }
  | { type: "RemoveElement"; sceneId: Id; elementId: Id }
  | { type: "UpdateTimelineStation"; stationId: Id; label?: string; date?: string }
  | { type: "MoveTimelineStation"; stationId: Id; delta: -1 | 1 }
  | { type: "RemoveTimelineStation"; stationId: Id }
  | { type: "MoveBoardPlacement"; placementId: Id; x: number; y: number }
  | { type: "SetBoardPlacementScale"; placementId: Id; scale: number }
  | {
      type: "UpdateFocusPoint";
      focusPointId: Id;
      patch: { label?: string; centerX?: number; centerY?: number; zoomFactor?: number };
    };

export type CommandResult =
  | { ok: true; document: PresentationDocument; createdSceneId?: Id; createdElementId?: Id }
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
  const nav = doc.navigation;
  if (nav.mode === "board") {
    for (const p of nav.placements) ids.add(p.id);
    for (const f of nav.focusPoints) ids.add(f.id);
  } else {
    for (const i of nav.instances) ids.add(i.id);
    if (nav.mode === "scroll") for (const st of nav.timeline?.stations ?? []) ids.add(st.id);
  }
  return ids;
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
  let createdElementId: Id | undefined;

  switch (command.type) {
    case "AddScene": {
      const section = doc.navigation;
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
    case "SetPresentationTitle": {
      doc.title = command.title;
      break;
    }
    case "SetPresentationBackground": {
      if (command.token === undefined) delete doc.background;
      else doc.background = { token: command.token };
      break;
    }
    case "SetPresentationSize": {
      doc.size = { ...command.size };
      break;
    }
    case "ChangeDesignPack": {
      const pack = structuredClone(command.pack);
      doc.designSnapshot = { pack };
      const fallbackRole = "body" in pack.textRoles ? "body" : Object.keys(pack.textRoles)[0];
      for (const scene of doc.scenes) {
        if (scene.layoutRef && !pack.templates.some((t) => t.id === scene.layoutRef)) delete scene.layoutRef;
        if (scene.background && typeof pack.tokens[scene.background.token] !== "string") delete scene.background;
        for (const el of scene.elements) {
          if (el.type === "image") continue;
          if (!(el.style.textRole in pack.textRoles) && fallbackRole) el.style.textRole = fallbackRole;
          const ct = el.style.colorToken;
          if (ct !== undefined && typeof pack.tokens[ct] !== "string") delete el.style.colorToken;
        }
      }
      if (doc.background && typeof pack.tokens[doc.background.token] !== "string") delete doc.background;
      break;
    }
    case "SetNavigationMode": {
      const nav = doc.navigation;
      if (nav.mode === command.mode) return { ok: true, document: source };
      const sceneIds = nav.mode === "board" ? nav.placements.map((p) => p.sceneId) : nav.instances.map((i) => i.sceneId);
      const titles = new Map(doc.scenes.map((sc) => [sc.id, sc.title]));
      if (command.mode === "board") {
        const placements: BoardNavigation["placements"] = [];
        const focusPoints: BoardNavigation["focusPoints"] = [];
        let x = 0;
        for (const sceneId of sceneIds) {
          const pid = createId("pl", taken);
          taken.add(pid);
          const fid = createId("fp", taken);
          taken.add(fid);
          placements.push({ id: pid, sceneId, x, y: 0, scale: 1 });
          focusPoints.push({ id: fid, label: titles.get(sceneId) ?? sceneId, centerX: x + doc.size.width / 2, centerY: doc.size.height / 2, zoomFactor: 1 });
          x += doc.size.width + 200;
        }
        doc.navigation = { mode: "board", placements, focusPoints, path: focusPoints.map((f) => f.id) };
      } else {
        const instances = sceneIds.map((sceneId) => {
          const id = createId("inst", taken);
          taken.add(id);
          return { id, sceneId };
        });
        if (command.mode === "slides") {
          doc.navigation = { mode: "slides", instances };
        } else {
          const stations = instances.map((inst) => {
            const id = createId("st", taken);
            taken.add(id);
            return { id, label: titles.get(inst.sceneId) ?? inst.sceneId, instanceId: inst.id };
          });
          doc.navigation = { mode: "scroll", axis: "vertical", instances, timeline: { stations } };
        }
      }
      break;
    }
    case "SetSceneBackground": {
      const scene = doc.scenes.find((s) => s.id === command.sceneId);
      if (!scene) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      if (command.token === undefined) delete scene.background;
      else scene.background = { token: command.token };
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
    case "AddAsset": {
      if (allAssetDescriptors(doc).some((a) => a.id === command.asset.id)) {
        return fail("cmd.duplicateAsset", "asset.id", { id: command.asset.id });
      }
      doc.assets.push({ ...command.asset });
      break;
    }
    case "AddElement": {
      const scene = doc.scenes.find((s) => s.id === command.sceneId);
      if (!scene) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      const n = scene.elements.length;
      const zIndex = Math.max(-1, ...scene.elements.map((e) => e.zIndex)) + 1;
      const id = createId(`el-${command.element.kind}`, taken);
      const offset = (n % 8) * 40;
      let element: SceneElement;
      if (command.element.kind === "image") {
        const assetId = command.element.assetId;
        if (!allAssetDescriptors(doc).some((a) => a.id === assetId)) return fail("cmd.unknownAsset", "assetId", { id: assetId });
        const rect = command.rect ?? { x: 160 + offset, y: 160 + offset, width: 800, height: 600 };
        element = { id, type: "image", rect, zIndex, assetId, alt: command.element.alt, fit: "contain" };
      } else if (command.element.kind === "text") {
        const rect = command.rect ?? { x: 160 + offset, y: 160 + offset, width: 900, height: 160 };
        element = { id, type: "text", rect, zIndex, content: "Neuer Text", style: { textRole: "body" } };
      } else {
        const rect = command.rect ?? { x: 160 + offset, y: 160 + offset, width: 900, height: 360 };
        element = { id, type: "markdown", rect, zIndex, source: "Neuer Absatz mit **Hervorhebung**.", style: { textRole: "body" } };
      }
      scene.elements.push(element);
      scene.readingOrder.push(id);
      createdElementId = id;
      break;
    }
    case "SetElementRect":
    case "SetElementTextRole":
    case "SetImageProps":
    case "RemoveElement": {
      const scene = doc.scenes.find((s) => s.id === command.sceneId);
      const idx = scene ? scene.elements.findIndex((e) => e.id === command.elementId) : -1;
      const el = scene?.elements[idx];
      if (!scene || !el) return fail("cmd.unknownElement", "elementId", { id: command.elementId });
      if (command.type === "RemoveElement") {
        scene.elements.splice(idx, 1);
        scene.readingOrder = scene.readingOrder.filter((r) => r !== el.id);
      } else if (command.type === "SetElementRect") {
        el.rect = { ...command.rect };
      } else if (command.type === "SetElementTextRole") {
        if (el.type === "image") return fail("cmd.notTextElement", "elementId", { id: el.id });
        el.style = { ...el.style, textRole: command.textRole };
      } else {
        if (el.type !== "image") return fail("cmd.notImageElement", "elementId", { id: el.id });
        const { alt, decorative, fit } = command.patch;
        if (alt !== undefined) el.alt = alt;
        if (fit !== undefined) el.fit = fit;
        if (decorative === true) el.decorative = true;
        else if (decorative === false) delete el.decorative;
      }
      break;
    }
    case "UpdateTimelineStation":
    case "MoveTimelineStation":
    case "RemoveTimelineStation": {
      const section = doc.navigation;
      if (section.mode !== "scroll" || !section.timeline) return fail("cmd.noTimeline", "navigation");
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
          const stillUsed = doc.navigation.mode === "board" ? false : doc.navigation.instances.some((i) => i.sceneId === inst.sceneId);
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
      const section = doc.navigation;
      if (section.mode !== "board") return fail("cmd.notBoard", "navigation");
      const placement = section.placements.find((p) => p.id === command.placementId);
      if (!placement) return fail("cmd.unknownPlacement", "placementId", { id: command.placementId });
      if (command.type === "MoveBoardPlacement") {
        placement.x = command.x;
        placement.y = command.y;
      } else placement.scale = command.scale;
      break;
    }
    case "UpdateFocusPoint": {
      const section = doc.navigation;
      if (section.mode !== "board") return fail("cmd.notBoard", "navigation");
      const fp = section.focusPoints.find((f) => f.id === command.focusPointId);
      if (!fp) return fail("cmd.unknownFocusPoint", "focusPointId", { id: command.focusPointId });
      Object.assign(fp, command.patch);
      break;
    }
  }

  const checked = validateDocument(doc);
  if (!checked.ok) return { ok: false, diagnostics: checked.diagnostics };
  const out: CommandResult = { ok: true, document: checked.value };
  if (createdSceneId !== undefined) out.createdSceneId = createdSceneId;
  if (createdElementId !== undefined) out.createdElementId = createdElementId;
  return out;
}
