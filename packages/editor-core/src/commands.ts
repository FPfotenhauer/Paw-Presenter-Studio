import type { AssetDescriptor, Backdrop, BoardNavigation, DesignPack, Diagnostic, Id, NavigationMode, PresentationDocument, Rect, Scene, SceneElement, ShapeKind, Size } from "@pps/model";
import { allAssetDescriptors, createId, isLiteralColor, validateDocument } from "@pps/model";
import { instantiateTemplate, resolveBackdropColor } from "@pps/design";

/** Typisierte Dokumentänderungen. Jede Änderung läuft durch dieselbe Validierung wie ein Import. */
export type Command =
  | { type: "AddScene"; templateId?: Id; title?: string }
  | { type: "SetSceneTitle"; sceneId: Id; title: string }
  /** Kopiert eine Szene samt Inhalt (neue IDs) und fügt sie direkt hinter dem Original ein (Board: ans Ende der Fläche). */
  | { type: "DuplicateScene"; sceneId: Id; title?: string }
  | { type: "DeleteScene"; sceneId: Id }
  /** Verschiebt eine Szene an eine Position (0-basiert) der Navigationsreihenfolge. */
  | { type: "MoveScene"; sceneId: Id; toIndex: number }
  | { type: "SetPresentationTitle"; title: string }
  | { type: "SetPresentationBackground"; token?: string }
  | { type: "SetNavigationMode"; mode: NavigationMode }
  /** Generiertes Hintergrundbild der Präsentation (Standard für Szenen); ohne Angabe entfernt. */
  | { type: "SetPresentationBackdrop"; backdrop?: Backdrop }
  /** Generiertes Hintergrundbild einer Szene; ohne Angabe entfernt (es gilt dann das der Präsentation). */
  | { type: "SetSceneBackdrop"; sceneId: Id; backdrop?: Backdrop }
  /** Hintergrundbild der Scroll-Seite bzw. Boardfläche; nur in diesen Navigationsmodi möglich. */
  | { type: "SetNavigationBackdrop"; backdrop?: Backdrop }
  | { type: "SetPresentationSize"; size: Size }
  /** Ersetzt den Design-Snapshot ausdrücklich durch ein anderes Paket; Referenzen werden angepasst (CD-07). */
  | { type: "ChangeDesignPack"; pack: DesignPack }
  | { type: "SetSceneBackground"; sceneId: Id; /** Farb-Token des Designpakets; fehlt er, gilt der Standardhintergrund. */ token?: string }
  | { type: "SetElementText"; sceneId: Id; elementId: Id; text: string }
  | { type: "AddAsset"; asset: AssetDescriptor }
  | {
      type: "AddElement";
      sceneId: Id;
      element: { kind: "text" | "markdown" } | { kind: "image"; assetId: Id; alt: string } | { kind: "shape"; shape: ShapeKind; style?: ShapeStyleDefaults };
      rect?: Rect;
    }
  | { type: "SetElementRect"; sceneId: Id; elementId: Id; rect: Rect }
  | { type: "SetElementTextRole"; sceneId: Id; elementId: Id; textRole: string }
  | { type: "SetImageProps"; sceneId: Id; elementId: Id; patch: { alt?: string; decorative?: boolean; fit?: "contain" | "cover" } }
  | {
      type: "SetShapeProps";
      sceneId: Id;
      elementId: Id;
      /** `null` entfernt Füllung bzw. Kontur; Farben sind Farb-Token des Designpakets. */
      patch: { shape?: ShapeKind; fillToken?: string | null; strokeToken?: string | null; strokeWidth?: number; alt?: string | null };
    }
  | { type: "RemoveElement"; sceneId: Id; elementId: Id }
  /** Setzt mehrere Rechtecke in einem Schritt (Gruppenverschieben/-skalieren). */
  | { type: "SetElementRects"; sceneId: Id; rects: { elementId: Id; rect: Rect }[] }
  | { type: "RemoveElements"; sceneId: Id; elementIds: Id[] }
  /** Fasst Elemente (samt Mitgliedern ihrer bisherigen Gruppen) zu einer flachen Gruppe zusammen. */
  | { type: "GroupElements"; sceneId: Id; elementIds: Id[] }
  /** Löst die Gruppen der gewählten Elemente auf. */
  | { type: "UngroupElements"; sceneId: Id; elementIds: Id[] }
  | { type: "SetElementsStyle"; sceneId: Id; elementIds: Id[]; patch: ElementStylePatch }
  /** Kopien mit neuen IDs, leicht versetzt, oberste Ebenen, in der Lesereihenfolge hinter dem jeweiligen Original. */
  | { type: "DuplicateElements"; sceneId: Id; elementIds: Id[] }
  /** Ändert die Stapelreihenfolge (zIndex) der Auswahl; relative Reihenfolge bleibt, die Lesereihenfolge bleibt unberührt. */
  | { type: "ReorderElements"; sceneId: Id; elementIds: Id[]; action: ElementOrderAction }
  /** Richtet aus: an der Szene oder (ab zwei Elementen) an der Umrandung der Auswahl. */
  | { type: "AlignElements"; sceneId: Id; elementIds: Id[]; align: ElementAlign; relativeTo: "scene" | "selection" }
  /** Verteilt ab drei Elementen gleichmäßig; äußerste Elemente bleiben stehen. */
  | { type: "DistributeElements"; sceneId: Id; elementIds: Id[]; axis: "horizontal" | "vertical" }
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

/**
 * Gemeinsame Formatierung: jede Eigenschaft wirkt nur auf die Elemente, für die sie gilt
 * (Text/Markdown, Formen, Bilder); `null` entfernt eine optionale Token-Angabe.
 */
/** Stil einer neu eingefügten Form (zuletzt verwendete Eigenschaften); unbekannte Token werden ignoriert. */
export interface ShapeStyleDefaults {
  fillToken?: string | null;
  strokeToken?: string | null;
  strokeWidth?: number;
}

/** Standardkontur neuer Formen in logischen Welteinheiten. */
export const DEFAULT_SHAPE_STROKE_WIDTH = 4;
/** Standardkontur neuer Formen: Schwarz aus der Standardpalette. */
export const DEFAULT_SHAPE_STROKE_COLOR = "#000000";

export interface ElementStylePatch {
  textRole?: string;
  colorToken?: string | null;
  fillToken?: string | null;
  strokeToken?: string | null;
  strokeWidth?: number;
  fit?: "contain" | "cover";
  /** Drehung in Grad (beliebig, wird auf 0 ≤ Wert < 360 normalisiert); gilt für alle Elementtypen. */
  rotation?: number;
  /** Größe gilt für alle Elementtypen. */
  width?: number;
  height?: number;
}

export type ElementOrderAction = "front" | "forward" | "backward" | "back";
export type ElementAlign = "left" | "centerH" | "right" | "top" | "middleV" | "bottom";

export type CommandResult =
  | { ok: true; document: PresentationDocument; createdSceneId?: Id; createdElementId?: Id; createdElementIds?: Id[] }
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
    for (const e of s.elements) {
      ids.add(e.id);
      if (e.groupId) ids.add(e.groupId);
    }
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

/** Der Fokuspunkt, dessen Mittelpunkt innerhalb der Platzierung liegt (Zuordnung Szene ↔ Fokuspunkt im Board). */
function focusPointOf(doc: PresentationDocument, nav: BoardNavigation, placement: BoardNavigation["placements"][number]): BoardNavigation["focusPoints"][number] | undefined {
  const w = doc.size.width * placement.scale;
  const h = doc.size.height * placement.scale;
  return nav.focusPoints.find((f) => f.centerX >= placement.x && f.centerX <= placement.x + w && f.centerY >= placement.y && f.centerY <= placement.y + h);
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
  let createdElementIds: Id[] | undefined;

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
    case "DuplicateScene": {
      const nav = doc.navigation;
      const src = doc.scenes.find((sc) => sc.id === command.sceneId);
      if (!src) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      const copy = structuredClone(src);
      copy.id = createId("scene", taken);
      taken.add(copy.id);
      copy.title = command.title ?? `${src.title} (Kopie)`;
      const idMap = new Map<Id, Id>();
      for (const el of copy.elements) {
        const nid = createId(`el-${el.type}`, taken);
        taken.add(nid);
        idMap.set(el.id, nid);
        el.id = nid;
      }
      copy.readingOrder = copy.readingOrder.map((r) => idMap.get(r) ?? r);
      doc.scenes.push(copy);
      createdSceneId = copy.id;
      if (nav.mode === "board") {
        const orig = nav.placements.find((p) => p.sceneId === src.id);
        const maxX = Math.max(0, ...nav.placements.map((p) => p.x + doc.size.width * p.scale));
        const scale = orig?.scale ?? 1;
        const x = maxX + 200;
        const y = orig?.y ?? 0;
        const pid = createId("pl", taken);
        taken.add(pid);
        nav.placements.push({ id: pid, sceneId: copy.id, x, y, scale });
        const origFp = orig ? focusPointOf(doc, nav, orig) : undefined;
        const fid = createId("fp", taken);
        taken.add(fid);
        nav.focusPoints.push({ id: fid, label: copy.title, centerX: x + (doc.size.width * scale) / 2, centerY: y + (doc.size.height * scale) / 2, zoomFactor: origFp?.zoomFactor ?? 1 });
        const at = origFp ? nav.path.indexOf(origFp.id) : -1;
        if (at >= 0) nav.path.splice(at + 1, 0, fid);
        else nav.path.push(fid);
      } else {
        const at = nav.instances.findIndex((i) => i.sceneId === src.id);
        const instId = createId("inst", taken);
        taken.add(instId);
        nav.instances.splice(at >= 0 ? at + 1 : nav.instances.length, 0, { id: instId, sceneId: copy.id });
        if (nav.mode === "scroll" && nav.timeline) {
          const origInst = at >= 0 ? nav.instances[at] : undefined;
          const sAt = origInst ? nav.timeline.stations.findIndex((st) => st.instanceId === origInst.id) : -1;
          const sid = createId("st", taken);
          taken.add(sid);
          nav.timeline.stations.splice(sAt >= 0 ? sAt + 1 : nav.timeline.stations.length, 0, { id: sid, label: copy.title, instanceId: instId });
        }
      }
      break;
    }
    case "DeleteScene": {
      const nav = doc.navigation;
      if (!doc.scenes.some((sc) => sc.id === command.sceneId)) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      if (nav.mode === "board") {
        const gone = nav.placements.filter((p) => p.sceneId === command.sceneId);
        const goneFps = new Set(gone.map((p) => focusPointOf(doc, nav, p)?.id).filter((v): v is Id => v !== undefined));
        nav.placements = nav.placements.filter((p) => p.sceneId !== command.sceneId);
        nav.focusPoints = nav.focusPoints.filter((f) => !goneFps.has(f.id));
        nav.path = nav.path.filter((f) => !goneFps.has(f));
      } else {
        const goneInst = new Set(nav.instances.filter((i) => i.sceneId === command.sceneId).map((i) => i.id));
        nav.instances = nav.instances.filter((i) => !goneInst.has(i.id));
        if (nav.mode === "scroll" && nav.timeline) nav.timeline.stations = nav.timeline.stations.filter((st) => !goneInst.has(st.instanceId));
      }
      doc.scenes = doc.scenes.filter((sc) => sc.id !== command.sceneId);
      break;
    }
    case "MoveScene": {
      const nav = doc.navigation;
      if (nav.mode === "board") {
        const from = nav.placements.findIndex((p) => p.sceneId === command.sceneId);
        if (from < 0) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
        const to = Math.max(0, Math.min(nav.placements.length - 1, command.toIndex));
        if (to === from) return { ok: true, document: source };
        // Fokuspunkte folgen ihren Szenen: die Pfad-Plätze bleiben, die Belegung wird umsortiert.
        const fps = nav.placements.map((p) => focusPointOf(doc, nav, p)?.id);
        const pathSlots = fps.every((f) => f !== undefined && nav.path.includes(f)) && new Set(fps).size === fps.length ? nav.path.map((f, i) => (fps.includes(f) ? i : -1)).filter((i) => i >= 0) : undefined;
        const [moved] = nav.placements.splice(from, 1);
        if (moved) nav.placements.splice(to, 0, moved);
        if (pathSlots) {
          const order = nav.placements.map((p) => focusPointOf(doc, nav, p)?.id);
          order.forEach((f, k) => {
            const slot = pathSlots[k];
            if (slot !== undefined && f !== undefined) nav.path[slot] = f;
          });
        }
      } else {
        const from = nav.instances.findIndex((i) => i.sceneId === command.sceneId);
        if (from < 0) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
        const to = Math.max(0, Math.min(nav.instances.length - 1, command.toIndex));
        if (to === from) return { ok: true, document: source };
        const [moved] = nav.instances.splice(from, 1);
        if (moved) nav.instances.splice(to, 0, moved);
        if (nav.mode === "scroll" && nav.timeline) {
          const rank = new Map(nav.instances.map((i, k) => [i.id, k]));
          nav.timeline.stations = [...nav.timeline.stations].sort((a, b) => (rank.get(a.instanceId) ?? 0) - (rank.get(b.instanceId) ?? 0));
        }
      }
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
    case "SetPresentationBackdrop": {
      if (command.backdrop) doc.backdrop = { ...command.backdrop };
      else delete doc.backdrop;
      break;
    }
    case "SetSceneBackdrop": {
      const scene = doc.scenes.find((sc) => sc.id === command.sceneId);
      if (!scene) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      if (command.backdrop) scene.backdrop = { ...command.backdrop };
      else delete scene.backdrop;
      break;
    }
    case "SetNavigationBackdrop": {
      const nav = doc.navigation;
      if (nav.mode === "slides") return fail("cmd.noNavigationBackdrop", "navigation");
      if (command.backdrop) nav.backdrop = { ...command.backdrop };
      else delete nav.backdrop;
      break;
    }
    case "SetPresentationSize": {
      doc.size = { ...command.size };
      break;
    }
    case "ChangeDesignPack": {
      const pack = structuredClone(command.pack);
      const oldPack = doc.designSnapshot.pack;
      doc.designSnapshot = { pack };
      // Hintergrundfarben, die das neue Paket nicht kennt, behalten ihren bisherigen Farbwert (Aussehen bleibt erhalten).
      const keepColor = (b: Backdrop | undefined): void => {
        if (b && !isLiteralColor(b.color) && typeof pack.tokens[b.color] !== "string") b.color = resolveBackdropColor(oldPack, b.color);
      };
      keepColor(doc.backdrop);
      if (doc.navigation.mode !== "slides") keepColor(doc.navigation.backdrop);
      for (const sc of doc.scenes) keepColor(sc.backdrop);
      const fallbackRole = "body" in pack.textRoles ? "body" : Object.keys(pack.textRoles)[0];
      for (const scene of doc.scenes) {
        if (scene.layoutRef && !pack.templates.some((t) => t.id === scene.layoutRef)) delete scene.layoutRef;
        if (scene.background && typeof pack.tokens[scene.background.token] !== "string") delete scene.background;
        for (const el of scene.elements) {
          if (el.type === "image") continue;
          if (el.type === "shape") {
            if (el.fillToken !== undefined && !isLiteralColor(el.fillToken) && typeof pack.tokens[el.fillToken] !== "string") delete el.fillToken;
            if (el.strokeToken !== undefined && !isLiteralColor(el.strokeToken) && typeof pack.tokens[el.strokeToken] !== "string") delete el.strokeToken;
            continue;
          }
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
      } else if (command.element.kind === "shape") {
        const shape = command.element.shape;
        const isLine = shape === "line" || shape === "arrow";
        const colors = Object.keys(doc.designSnapshot.pack.tokens).filter((k) => k.startsWith("color."));
        const rect = command.rect ?? (isLine ? { x: 160 + offset, y: 160 + offset, width: 600, height: 40 } : { x: 160 + offset, y: 160 + offset, width: 400, height: 300 });
        const style = command.element.style;
        const known = (token: string | null | undefined): token is string => typeof token === "string" && (isLiteralColor(token) || colors.includes(token));
        // Standard: keine Füllung, schwarze Kontur; sonst zuletzt verwendeter Stil.
        const stroke = style?.strokeToken === null ? undefined : known(style?.strokeToken) ? style.strokeToken : DEFAULT_SHAPE_STROKE_COLOR;
        const width = style?.strokeWidth !== undefined && style.strokeWidth >= 0 && style.strokeWidth <= 64 ? style.strokeWidth : DEFAULT_SHAPE_STROKE_WIDTH;
        element = { id, type: "shape", rect, zIndex, shape, strokeWidth: width };
        if (stroke !== undefined) element.strokeToken = stroke;
        if (!isLine && known(style?.fillToken)) element.fillToken = style.fillToken;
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
    case "SetShapeProps":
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
        if (el.type === "image" || el.type === "shape") return fail("cmd.notTextElement", "elementId", { id: el.id });
        el.style = { ...el.style, textRole: command.textRole };
      } else if (command.type === "SetShapeProps") {
        if (el.type !== "shape") return fail("cmd.notShapeElement", "elementId", { id: el.id });
        const { shape, fillToken, strokeToken, strokeWidth, alt } = command.patch;
        if (shape !== undefined) el.shape = shape;
        if (fillToken === null) delete el.fillToken;
        else if (fillToken !== undefined) el.fillToken = fillToken;
        if (strokeToken === null) delete el.strokeToken;
        else if (strokeToken !== undefined) el.strokeToken = strokeToken;
        if (strokeWidth !== undefined) el.strokeWidth = strokeWidth;
        if (alt === null || alt === "") delete el.alt;
        else if (alt !== undefined) el.alt = alt;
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
    case "SetElementRects":
    case "SetElementsStyle":
    case "GroupElements":
    case "UngroupElements":
    case "RemoveElements":
    case "DuplicateElements":
    case "ReorderElements":
    case "AlignElements":
    case "DistributeElements": {
      const scene = doc.scenes.find((sc) => sc.id === command.sceneId);
      if (!scene) return fail("cmd.unknownScene", "sceneId", { id: command.sceneId });
      const wanted = command.type === "SetElementRects" ? command.rects.map((r) => r.elementId) : command.elementIds;
      const unique = [...new Set(wanted)];
      const picked = scene.elements.filter((e) => unique.includes(e.id));
      if (picked.length === 0 || picked.length !== unique.length) {
        return fail("cmd.unknownElement", "elementIds", { id: unique.find((id) => !scene.elements.some((e) => e.id === id)) ?? "" });
      }
      if (command.type === "SetElementRects") {
        for (const { elementId, rect } of command.rects) {
          const el = picked.find((e) => e.id === elementId);
          if (el) el.rect = { ...rect };
        }
      } else if (command.type === "SetElementsStyle") {
        const patch = command.patch;
        if (patch.rotation !== undefined && !Number.isFinite(patch.rotation)) return fail("cmd.nothingToFormat", "patch.rotation");
        const has = (k: keyof ElementStylePatch): boolean => patch[k] !== undefined;
        let applied = 0;
        for (const el of picked) {
          let hit = false;
          if (el.type === "text" || el.type === "markdown") {
            if (patch.textRole !== undefined) { el.style.textRole = patch.textRole; hit = true; }
            if (patch.colorToken === null) { delete el.style.colorToken; hit = true; }
            else if (patch.colorToken !== undefined) { el.style.colorToken = patch.colorToken; hit = true; }
          } else if (el.type === "shape") {
            const line = el.shape === "line" || el.shape === "arrow";
            if (patch.fillToken !== undefined && !line) {
              if (patch.fillToken === null) delete el.fillToken;
              else el.fillToken = patch.fillToken;
              hit = true;
            }
            if (patch.strokeToken !== undefined) {
              if (patch.strokeToken === null) delete el.strokeToken;
              else el.strokeToken = patch.strokeToken;
              hit = true;
            }
            if (patch.strokeWidth !== undefined) { el.strokeWidth = patch.strokeWidth; hit = true; }
          } else if (patch.fit !== undefined) {
            el.fit = patch.fit;
            hit = true;
          }
          if (patch.rotation !== undefined) {
            const r = Math.round((((patch.rotation % 360) + 360) % 360) * 100) / 100;
            if (r === 0 || r >= 360) delete el.rotation;
            else el.rotation = r;
            hit = true;
          }
          if (has("width")) { el.rect.width = Math.max(20, Math.round(patch.width ?? el.rect.width)); hit = true; }
          if (has("height")) { el.rect.height = Math.max(20, Math.round(patch.height ?? el.rect.height)); hit = true; }
          if (hit) applied += 1;
        }
        if (applied === 0) return fail("cmd.nothingToFormat", "patch");
      } else if (command.type === "GroupElements") {
        const groups = new Set(picked.map((e) => e.groupId).filter((g): g is Id => g !== undefined));
        const members = scene.elements.filter((e) => unique.includes(e.id) || (e.groupId !== undefined && groups.has(e.groupId)));
        if (members.length < 2) return fail("cmd.needTwo", "elementIds", { count: members.length });
        if (groups.size === 1 && members.every((e) => e.groupId === [...groups][0])) return { ok: true, document: source };
        const gid = createId("grp", taken);
        taken.add(gid);
        for (const e of members) e.groupId = gid;
      } else if (command.type === "UngroupElements") {
        const groups = new Set(picked.map((e) => e.groupId).filter((g): g is Id => g !== undefined));
        if (groups.size === 0) return { ok: true, document: source };
        for (const e of scene.elements) if (e.groupId !== undefined && groups.has(e.groupId)) delete e.groupId;
      } else if (command.type === "RemoveElements") {
        scene.elements = scene.elements.filter((e) => !unique.includes(e.id));
        scene.readingOrder = scene.readingOrder.filter((r) => !unique.includes(r));
      } else if (command.type === "DuplicateElements") {
        const top = Math.max(...scene.elements.map((e) => e.zIndex));
        const created: Id[] = [];
        const groupMap = new Map<Id, Id>();
        // in Stapelreihenfolge kopieren, damit die Kopien dieselbe relative Reihenfolge behalten
        [...picked].sort((a, b) => a.zIndex - b.zIndex).forEach((el, k) => {
          const copy = structuredClone(el);
          copy.id = createId(`el-${el.type}`, taken);
          taken.add(copy.id);
          copy.rect = {
            ...el.rect,
            x: Math.max(0, Math.min(el.rect.x + 40, Math.max(0, doc.size.width - el.rect.width))),
            y: Math.max(0, Math.min(el.rect.y + 40, Math.max(0, doc.size.height - el.rect.height))),
          };
          copy.zIndex = top + 1 + k;
          if (el.groupId !== undefined) {
            // Kopien bilden eine eigene Gruppe (Einzelne ohne Partner werden unten wieder gelöst)
            let g = groupMap.get(el.groupId);
            if (!g) {
              g = createId("grp", taken);
              taken.add(g);
              groupMap.set(el.groupId, g);
            }
            copy.groupId = g;
          }
          scene.elements.push(copy);
          const at = scene.readingOrder.indexOf(el.id);
          scene.readingOrder.splice(at >= 0 ? at + 1 : scene.readingOrder.length, 0, copy.id);
          created.push(copy.id);
        });
        createdElementIds = created;
        if (created.length === 1) createdElementId = created[0];
      } else if (command.type === "ReorderElements") {
        // Stapel normalisieren (0..n-1, Gleichstand nach Listenposition), dann die Auswahl verschieben.
        let stack = scene.elements.map((e, i) => ({ e, i })).sort((a, b) => a.e.zIndex - b.e.zIndex || a.i - b.i).map((x) => x.e);
        const before = stack.map((e) => e.id).join();
        const isSel = (e: SceneElement): boolean => unique.includes(e.id);
        if (command.action === "front") stack = [...stack.filter((e) => !isSel(e)), ...stack.filter(isSel)];
        else if (command.action === "back") stack = [...stack.filter(isSel), ...stack.filter((e) => !isSel(e))];
        else if (command.action === "forward") {
          for (let i = stack.length - 2; i >= 0; i -= 1) {
            const cur = stack[i];
            const next = stack[i + 1];
            if (cur && next && isSel(cur) && !isSel(next)) [stack[i], stack[i + 1]] = [next, cur];
          }
        } else {
          for (let i = 1; i < stack.length; i += 1) {
            const cur = stack[i];
            const prev = stack[i - 1];
            if (cur && prev && isSel(cur) && !isSel(prev)) [stack[i - 1], stack[i]] = [cur, prev];
          }
        }
        if (stack.map((e) => e.id).join() === before && stack.every((e, k) => e.zIndex === k)) return { ok: true, document: source };
        stack.forEach((e, k) => {
          e.zIndex = k;
        });
      } else {
        // Gruppen wirken beim Ausrichten und Verteilen als eine Einheit (Umrandung aller Mitglieder).
        const seen = new Set<Id>();
        const units: { members: SceneElement[]; x: number; y: number; w: number; h: number }[] = [];
        for (const el of picked) {
          if (el.groupId !== undefined && seen.has(el.groupId)) continue;
          const members = el.groupId === undefined ? [el] : scene.elements.filter((m) => m.groupId === el.groupId);
          if (el.groupId !== undefined) seen.add(el.groupId);
          const x = Math.min(...members.map((m) => m.rect.x));
          const y = Math.min(...members.map((m) => m.rect.y));
          units.push({ members, x, y, w: Math.max(...members.map((m) => m.rect.x + m.rect.width)) - x, h: Math.max(...members.map((m) => m.rect.y + m.rect.height)) - y });
        }
        const place = (u: (typeof units)[number], nx: number, ny: number): void => {
          const dx = Math.max(0, Math.round(nx)) - u.x;
          const dy = Math.max(0, Math.round(ny)) - u.y;
          for (const m of u.members) {
            m.rect.x += dx;
            m.rect.y += dy;
          }
        };
        if (command.type === "AlignElements") {
          const sel = command.relativeTo === "selection" && units.length >= 2;
          const minX = sel ? Math.min(...units.map((u) => u.x)) : 0;
          const maxX = sel ? Math.max(...units.map((u) => u.x + u.w)) : doc.size.width;
          const minY = sel ? Math.min(...units.map((u) => u.y)) : 0;
          const maxY = sel ? Math.max(...units.map((u) => u.y + u.h)) : doc.size.height;
          for (const u of units) {
            switch (command.align) {
              case "left": place(u, minX, u.y); break;
              case "centerH": place(u, (minX + maxX - u.w) / 2, u.y); break;
              case "right": place(u, maxX - u.w, u.y); break;
              case "top": place(u, u.x, minY); break;
              case "middleV": place(u, u.x, (minY + maxY - u.h) / 2); break;
              case "bottom": place(u, u.x, maxY - u.h); break;
            }
          }
        } else {
          if (units.length < 3) return fail("cmd.needThree", "elementIds", { count: units.length });
          const h = command.axis === "horizontal";
          const sorted = [...units].sort((a, b) => (h ? a.x - b.x : a.y - b.y));
          const first = sorted[0];
          const last = sorted[sorted.length - 1];
          if (!first || !last) return fail("cmd.unknownElement", "elementIds");
          const start = h ? first.x : first.y;
          const end = h ? last.x + last.w : last.y + last.h;
          const total = sorted.reduce((sum, u) => sum + (h ? u.w : u.h), 0);
          const gap = (end - start - total) / (sorted.length - 1);
          let pos = start;
          for (const u of sorted) {
            if (h) place(u, pos, u.y);
            else place(u, u.x, pos);
            pos += (h ? u.w : u.h) + gap;
          }
        }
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

  // Gruppen mit weniger als zwei Mitgliedern lösen sich auf (z. B. nach Löschen).
  for (const sc of doc.scenes) {
    const count = new Map<Id, number>();
    for (const e of sc.elements) if (e.groupId !== undefined) count.set(e.groupId, (count.get(e.groupId) ?? 0) + 1);
    for (const e of sc.elements) if (e.groupId !== undefined && (count.get(e.groupId) ?? 0) < 2) delete e.groupId;
  }

  const checked = validateDocument(doc);
  if (!checked.ok) return { ok: false, diagnostics: checked.diagnostics };
  const out: CommandResult = { ok: true, document: checked.value };
  if (createdSceneId !== undefined) out.createdSceneId = createdSceneId;
  if (createdElementId !== undefined) out.createdElementId = createdElementId;
  if (createdElementIds !== undefined) out.createdElementIds = createdElementIds;
  return out;
}
