import type {
  Backdrop,
  AssetDescriptor,
  BoardPlacement,
  DesignPack,
  Diagnostic,
  FocusPoint,
  PlayerData,
  PresentationDocument,
  Result,
  Scene,
  SceneElement,
  SceneInstance,
  ShapeElement,
  Navigation,
  ScrollNavigation,
  TimelineStation,
} from "./types";
import { isLiteralColor } from "./colors";
import { BACKDROP_DIRECTIONS, BACKDROP_KINDS, BACKDROP_LIMITS, CURRENT_SCHEMA_VERSION, PLAYER_DATA_VERSION, SHAPE_KINDS } from "./types";
import { LIMITS } from "./limits";
import {
  Collector,
  isRecord,
  readArray,
  readBoolean,
  readEnum,
  readId,
  readNumber,
  readObject,
  readOptionalId,
  readRect,
  readSize,
  readString,
  registerId,
  type Rec,
} from "./reader";
import { readAssetDescriptor, readDesignPack } from "./design-validate";

function readTextStyle(v: unknown, path: string, c: Collector) {
  const o = readObject(v, path, c, ["textRole", "colorToken"]);
  if (!o) return undefined;
  const textRole = readString(o, "textRole", path, c, { min: 1, max: 64 });
  const colorToken = readString(o, "colorToken", path, c, { optional: true, min: 1, max: 64 });
  if (!textRole) return undefined;
  return colorToken === undefined ? { textRole } : { textRole, colorToken };
}

function readElementCore(
  v: unknown,
  path: string,
  c: Collector,
  ids: Map<string, string>,
): SceneElement | undefined {
  if (!isRecord(v)) {
    c.add("model.notObject", path);
    return undefined;
  }
  const type = v["type"];
  if (type === "text") {
    const o = readObject(v, path, c, ["id", "type", "rect", "zIndex", "content", "style", "groupId", "rotation"]);
    if (!o) return undefined;
    const id = readId(o, "id", path, c);
    const rect = readRect(o["rect"], `${path}.rect`, c);
    const zIndex = readNumber(o, "zIndex", path, c, {
      min: -LIMITS.maxZIndex,
      max: LIMITS.maxZIndex,
      int: true,
    });
    const content = readString(o, "content", path, c, { max: LIMITS.maxTextLength });
    const style = readTextStyle(o["style"], `${path}.style`, c);
    if (id) registerId(ids, id, `${path}.id`, c);
    if (!id || !rect || zIndex === undefined || content === undefined || !style) return undefined;
    return { id, type: "text", rect, zIndex, content, style };
  }
  if (type === "markdown") {
    const o = readObject(v, path, c, ["id", "type", "rect", "zIndex", "source", "style", "groupId", "rotation"]);
    if (!o) return undefined;
    const id = readId(o, "id", path, c);
    const rect = readRect(o["rect"], `${path}.rect`, c);
    const zIndex = readNumber(o, "zIndex", path, c, {
      min: -LIMITS.maxZIndex,
      max: LIMITS.maxZIndex,
      int: true,
    });
    const source = readString(o, "source", path, c, { max: LIMITS.maxTextLength });
    const style = readTextStyle(o["style"], `${path}.style`, c);
    if (id) registerId(ids, id, `${path}.id`, c);
    if (!id || !rect || zIndex === undefined || source === undefined || !style) return undefined;
    return { id, type: "markdown", rect, zIndex, source, style };
  }
  if (type === "image") {
    const o = readObject(v, path, c, [
      "id",
      "type",
      "rect",
      "zIndex",
      "assetId",
      "alt",
      "decorative",
      "fit",
      "groupId",
      "rotation",
    ]);
    if (!o) return undefined;
    const id = readId(o, "id", path, c);
    const rect = readRect(o["rect"], `${path}.rect`, c);
    const zIndex = readNumber(o, "zIndex", path, c, {
      min: -LIMITS.maxZIndex,
      max: LIMITS.maxZIndex,
      int: true,
    });
    const assetId = readId(o, "assetId", path, c);
    const decorative = readBoolean(o, "decorative", path, c);
    const alt = readString(o, "alt", path, c, { min: decorative ? 0 : 1, max: 500 });
    const fit = readEnum(o, "fit", path, c, ["contain", "cover"] as const);
    if (id) registerId(ids, id, `${path}.id`, c);
    if (!id || !rect || zIndex === undefined || !assetId || alt === undefined || !fit) {
      return undefined;
    }
    return decorative
      ? { id, type: "image", rect, zIndex, assetId, alt, decorative, fit }
      : { id, type: "image", rect, zIndex, assetId, alt, fit };
  }
  if (type === "shape") {
    const o = readObject(v, path, c, ["id", "type", "rect", "zIndex", "shape", "fillToken", "strokeToken", "strokeWidth", "alt", "groupId", "rotation"]);
    if (!o) return undefined;
    const id = readId(o, "id", path, c);
    const rect = readRect(o["rect"], `${path}.rect`, c);
    const zIndex = readNumber(o, "zIndex", path, c, { min: -LIMITS.maxZIndex, max: LIMITS.maxZIndex, int: true });
    const shape = readEnum(o, "shape", path, c, SHAPE_KINDS);
    const fillToken = readString(o, "fillToken", path, c, { optional: true, min: 1, max: 64 });
    const strokeToken = readString(o, "strokeToken", path, c, { optional: true, min: 1, max: 64 });
    const strokeWidth = readNumber(o, "strokeWidth", path, c, { min: 0, max: 64 });
    const alt = readString(o, "alt", path, c, { optional: true, min: 1, max: 500 });
    if (id) registerId(ids, id, `${path}.id`, c);
    if (!id || !rect || zIndex === undefined || !shape || strokeWidth === undefined) return undefined;
    const out: ShapeElement = { id, type: "shape", rect, zIndex, shape, strokeWidth };
    if (fillToken !== undefined) out.fillToken = fillToken;
    if (strokeToken !== undefined) out.strokeToken = strokeToken;
    if (alt !== undefined) out.alt = alt;
    return out;
  }
  c.add("model.badEnum", `${path}.type`, { allowed: "text, markdown, image, shape" });
  return undefined;
}

/** Elemente können einer Gruppe angehören (`groupId`); Gruppen sind flach und haben keine eigene Geometrie. */
function readElement(v: unknown, path: string, c: Collector, ids: Map<string, string>): SceneElement | undefined {
  const el = readElementCore(v, path, c, ids);
  if (el && isRecord(v)) {
    const groupId = readOptionalId(v, "groupId", path, c);
    if (groupId !== undefined) el.groupId = groupId;
    const rotation = v["rotation"] === undefined ? undefined : readNumber(v, "rotation", path, c, { min: 0, max: 359.99 });
    if (rotation !== undefined && rotation !== 0) el.rotation = rotation;
  }
  return el;
}

/** Liest ein generiertes Hintergrundbild; Farbe ist Token (`color.*`) oder `#RRGGBB`. */
function readBackdrop(v: unknown, path: string, c: Collector): Backdrop | undefined {
  const o = readObject(v, path, c, ["kind", "color", "opacity", "size", "direction"]);
  if (!o) return undefined;
  const kind = readEnum(o, "kind", path, c, BACKDROP_KINDS);
  const color = readString(o, "color", path, c, { min: 1, max: 64 });
  const opacity = readNumber(o, "opacity", path, c, { min: BACKDROP_LIMITS.minOpacity, max: BACKDROP_LIMITS.maxOpacity });
  const size = readNumber(o, "size", path, c, { min: BACKDROP_LIMITS.minSize, max: BACKDROP_LIMITS.maxSize });
  const direction = o["direction"] === undefined ? undefined : readEnum(o, "direction", path, c, BACKDROP_DIRECTIONS);
  if (color !== undefined && !isLiteralColor(color) && !color.startsWith("color.")) c.add("ref.token", `${path}.color`, { token: color });
  if (!kind || color === undefined || opacity === undefined || size === undefined) return undefined;
  return direction ? { kind, color, opacity, size, direction } : { kind, color, opacity, size };
}

function readScene(v: unknown, path: string, c: Collector): Scene | undefined {
  const o = readObject(v, path, c, [
    "id",
    "title",
    "layoutRef",
    "background",
    "backdrop",
    "elements",
    "readingOrder",
  ]);
  if (!o) return undefined;
  const id = readId(o, "id", path, c);
  const title = readString(o, "title", path, c, { min: 1 });
  const layoutRef = readOptionalId(o, "layoutRef", path, c);
  let background: { token: string } | undefined;
  if (o["background"] !== undefined) {
    const b = readObject(o["background"], `${path}.background`, c, ["token"]);
    const token = b && readString(b, "token", `${path}.background`, c, { min: 1, max: 64 });
    if (token) background = { token };
  }
  const backdrop = o["backdrop"] === undefined ? undefined : readBackdrop(o["backdrop"], `${path}.backdrop`, c);
  const elements: SceneElement[] = [];
  const elementIds = new Map<string, string>();
  readArray(o, "elements", path, c, LIMITS.maxElementsPerScene)?.forEach((e, i) => {
    const el = readElement(e, `${path}.elements[${i}]`, c, elementIds);
    if (el) elements.push(el);
  });
  const readingOrder: string[] = [];
  readArray(o, "readingOrder", path, c, LIMITS.maxElementsPerScene)?.forEach((r, i) => {
    if (typeof r === "string") readingOrder.push(r);
    else c.add("model.notString", `${path}.readingOrder[${i}]`);
  });
  // Permutation aller Elemente; Lesereihenfolge und Ebenen sind getrennte Konzepte.
  const order = new Set(readingOrder);
  if (order.size !== readingOrder.length) c.add("ref.readingOrderDuplicate", `${path}.readingOrder`);
  for (const r of readingOrder) {
    if (!elementIds.has(r)) c.add("ref.readingOrderUnknown", `${path}.readingOrder`, { id: r });
  }
  for (const eid of elementIds.keys()) {
    if (!order.has(eid)) c.add("ref.readingOrderMissing", `${path}.readingOrder`, { id: eid });
  }
  if (!id || !title) return undefined;
  const scene: Scene = { id, title, elements, readingOrder };
  if (layoutRef) scene.layoutRef = layoutRef;
  if (background) scene.background = background;
  if (backdrop) scene.backdrop = backdrop;
  return scene;
}

function readInstances(o: Rec, path: string, c: Collector, ids: Map<string, string>) {
  const out: SceneInstance[] = [];
  readArray(o, "instances", path, c, LIMITS.maxInstances)?.forEach((r, i) => {
    const p = `${path}.instances[${i}]`;
    const io = readObject(r, p, c, ["id", "sceneId"]);
    if (!io) return;
    const id = readId(io, "id", p, c);
    const sceneId = readId(io, "sceneId", p, c);
    if (id) registerId(ids, id, `${p}.id`, c);
    if (id && sceneId) out.push({ id, sceneId });
  });
  return out;
}

function readNavigation(
  v: unknown,
  path: string,
  c: Collector,
  ids: Map<string, string>,
): Navigation | undefined {
  if (!isRecord(v)) {
    c.add("model.notObject", path);
    return undefined;
  }
  const mode = v["mode"];
  if (mode === "slides") {
    const o = readObject(v, path, c, ["mode", "instances"]);
    if (!o) return undefined;
    return { mode: "slides", instances: readInstances(o, path, c, ids) };
  }
  if (mode === "scroll") {
    const o = readObject(v, path, c, ["mode", "axis", "instances", "timeline", "backdrop"]);
    if (!o) return undefined;
    readEnum(o, "axis", path, c, ["vertical"] as const);
    const instances = readInstances(o, path, c, ids);
    let timeline: { stations: TimelineStation[] } | undefined;
    if (o["timeline"] !== undefined) {
      const tp = `${path}.timeline`;
      const to = readObject(o["timeline"], tp, c, ["stations"]);
      const stations: TimelineStation[] = [];
      if (to) {
        readArray(to, "stations", tp, c, LIMITS.maxStations)?.forEach((r, i) => {
          const p = `${tp}.stations[${i}]`;
          const so = readObject(r, p, c, ["id", "label", "date", "instanceId"]);
          if (!so) return;
          const sid = readId(so, "id", p, c);
          const label = readString(so, "label", p, c, { min: 1 });
          const date = readString(so, "date", p, c, { optional: true, max: 50 });
          const instanceId = readId(so, "instanceId", p, c);
          if (sid) registerId(ids, sid, `${p}.id`, c);
          if (sid && label && instanceId) {
            stations.push(date === undefined ? { id: sid, label, instanceId } : { id: sid, label, date, instanceId });
          }
        });
        timeline = { stations };
      }
    }
    const nav: ScrollNavigation = { mode: "scroll", axis: "vertical", instances };
    if (timeline) nav.timeline = timeline;
    const sb = o["backdrop"] === undefined ? undefined : readBackdrop(o["backdrop"], `${path}.backdrop`, c);
    if (sb) nav.backdrop = sb;
    return nav;
  }
  if (mode === "board") {
    const o = readObject(v, path, c, ["mode", "placements", "focusPoints", "path", "backdrop"]);
    if (!o) return undefined;
    const world = { min: -LIMITS.maxWorldCoordinate, max: LIMITS.maxWorldCoordinate };
    const placements: BoardPlacement[] = [];
    readArray(o, "placements", path, c, LIMITS.maxPlacements)?.forEach((r, i) => {
      const p = `${path}.placements[${i}]`;
      const po = readObject(r, p, c, ["id", "sceneId", "x", "y", "scale"]);
      if (!po) return;
      const pid = readId(po, "id", p, c);
      const sceneId = readId(po, "sceneId", p, c);
      const x = readNumber(po, "x", p, c, world);
      const y = readNumber(po, "y", p, c, world);
      const scale = readNumber(po, "scale", p, c, { min: LIMITS.minScale, max: LIMITS.maxScale });
      if (pid) registerId(ids, pid, `${p}.id`, c);
      if (pid && sceneId && x !== undefined && y !== undefined && scale !== undefined) {
        placements.push({ id: pid, sceneId, x, y, scale });
      }
    });
    const focusPoints: FocusPoint[] = [];
    readArray(o, "focusPoints", path, c, LIMITS.maxFocusPoints)?.forEach((r, i) => {
      const p = `${path}.focusPoints[${i}]`;
      const fo = readObject(r, p, c, ["id", "label", "centerX", "centerY", "zoomFactor"]);
      if (!fo) return;
      const fid = readId(fo, "id", p, c);
      const label = readString(fo, "label", p, c, { min: 1 });
      const centerX = readNumber(fo, "centerX", p, c, world);
      const centerY = readNumber(fo, "centerY", p, c, world);
      const zoomFactor = readNumber(fo, "zoomFactor", p, c, {
        min: LIMITS.minZoomFactor,
        max: LIMITS.maxZoomFactor,
      });
      if (fid) registerId(ids, fid, `${p}.id`, c);
      if (fid && label && centerX !== undefined && centerY !== undefined && zoomFactor !== undefined) {
        focusPoints.push({ id: fid, label, centerX, centerY, zoomFactor });
      }
    });
    const path_: string[] = [];
    readArray(o, "path", path, c, LIMITS.maxFocusPoints)?.forEach((r, i) => {
      if (typeof r === "string") path_.push(r);
      else c.add("model.notString", `${path}.path[${i}]`);
    });
    const bb = o["backdrop"] === undefined ? undefined : readBackdrop(o["backdrop"], `${path}.backdrop`, c);
    return bb ? { mode: "board", placements, focusPoints, path: path_, backdrop: bb } : { mode: "board", placements, focusPoints, path: path_ };
  }
  c.add("model.badEnum", `${path}.mode`, { allowed: "slides, scroll, board" });
  return undefined;
}

function checkBackdropColor(b: Backdrop, path: string, tokens: Record<string, string | number>, c: Collector, sceneId?: string): void {
  if (!isLiteralColor(b.color) && typeof tokens[b.color] !== "string") c.add("ref.token", `${path}.color`, { token: b.color }, sceneId ? { sceneId } : undefined);
}

/** Referenzprüfung nach strukturell erfolgreichem Lesen. */
function checkReferences(doc: PresentationDocument, c: Collector): void {
  const sceneIds = new Set(doc.scenes.map((s) => s.id));
  const templateIds = new Set(doc.designSnapshot.pack.templates.map((t) => t.id));
  const roles = doc.designSnapshot.pack.textRoles;
  const tokens = doc.designSnapshot.pack.tokens;
  const assetIds = new Map<string, AssetDescriptor>();
  for (const [i, a] of doc.assets.entries()) {
    if (assetIds.has(a.id)) c.add("model.duplicateId", `$.assets[${i}].id`, { id: a.id });
    assetIds.set(a.id, a);
  }
  for (const [i, a] of doc.designSnapshot.pack.assets.entries()) {
    if (assetIds.has(a.id)) {
      c.add("model.duplicateId", `$.designSnapshot.pack.assets[${i}].id`, { id: a.id });
    }
    assetIds.set(a.id, a);
  }
  const sceneIdSeen = new Set<string>();
  doc.scenes.forEach((scene, si) => {
    const sp = `$.scenes[${si}]`;
    if (sceneIdSeen.has(scene.id)) c.add("model.duplicateId", `${sp}.id`, { id: scene.id });
    sceneIdSeen.add(scene.id);
    if (scene.layoutRef && !templateIds.has(scene.layoutRef)) {
      c.add("ref.layout", `${sp}.layoutRef`, { id: scene.layoutRef }, { sceneId: scene.id });
    }
    if (scene.background && typeof tokens[scene.background.token] !== "string") {
      c.add("ref.token", `${sp}.background.token`, { token: scene.background.token }, { sceneId: scene.id });
    }
    if (scene.backdrop) checkBackdropColor(scene.backdrop, `${sp}.backdrop`, tokens, c, scene.id);
    scene.elements.forEach((el, ei) => {
      const ep = `${sp}.elements[${ei}]`;
      if (el.type === "image") {
        if (!assetIds.has(el.assetId)) {
          c.add("ref.asset", `${ep}.assetId`, { id: el.assetId }, { sceneId: scene.id });
        }
      } else if (el.type === "shape") {
        for (const [key, tok] of [["fillToken", el.fillToken], ["strokeToken", el.strokeToken]] as const) {
          if (tok !== undefined && !isLiteralColor(tok) && (!tok.startsWith("color.") || typeof tokens[tok] !== "string")) {
            c.add("ref.token", `${ep}.${key}`, { token: tok }, { sceneId: scene.id });
          }
        }
      } else {
        if (!(el.style.textRole in roles)) {
          c.add("ref.textRole", `${ep}.style.textRole`, { role: el.style.textRole }, { sceneId: scene.id });
        }
        const ct = el.style.colorToken;
        if (ct !== undefined && (!ct.startsWith("color.") || typeof tokens[ct] !== "string")) {
          c.add("ref.token", `${ep}.style.colorToken`, { token: ct }, { sceneId: scene.id });
        }
      }
    });
  });
  const nav = doc.navigation;
  const np = "$.navigation";
  if (doc.backdrop) checkBackdropColor(doc.backdrop, "$.backdrop", tokens, c);
  if (doc.navigation.mode !== "slides" && doc.navigation.backdrop) checkBackdropColor(doc.navigation.backdrop, "$.navigation.backdrop", tokens, c);
  if (doc.background && typeof tokens[doc.background.token] !== "string") {
    c.add("ref.token", "$.background.token", { token: doc.background.token });
  }
  if (nav.mode === "board") {
    for (const [i, pl] of nav.placements.entries()) {
      if (!sceneIds.has(pl.sceneId)) c.add("ref.scene", `${np}.placements[${i}].sceneId`, { id: pl.sceneId });
    }
    const fpIds = new Set(nav.focusPoints.map((f) => f.id));
    const seenPath = new Set<string>();
    for (const [i, pid] of nav.path.entries()) {
      if (!fpIds.has(pid)) c.add("ref.focusPoint", `${np}.path[${i}]`, { id: pid });
      if (seenPath.has(pid)) c.add("ref.pathDuplicate", `${np}.path[${i}]`, { id: pid });
      seenPath.add(pid);
    }
    return;
  }
  for (const [i, inst] of nav.instances.entries()) {
    if (!sceneIds.has(inst.sceneId)) c.add("ref.scene", `${np}.instances[${i}].sceneId`, { id: inst.sceneId });
  }
  if (nav.mode === "scroll" && nav.timeline) {
    const order = new Map(nav.instances.map((inst, i) => [inst.id, i]));
    let last = -1;
    for (const [i, st] of nav.timeline.stations.entries()) {
      const idx = order.get(st.instanceId);
      const stp = `${np}.timeline.stations[${i}]`;
      if (idx === undefined) {
        c.add("ref.instance", `${stp}.instanceId`, { id: st.instanceId });
      } else {
        if (idx <= last) c.add("ref.stationOrder", `${stp}.instanceId`, { id: st.id });
        last = idx;
      }
    }
  }
}

type Migration = (raw: Rec) => Rec;
/** Schrittweise Migrationen von Version n auf n+1. Aktuell existiert nur Version 1. */
const MIGRATIONS: Record<number, Migration> = {};

/** Migriert ein unvalidiertes Rohdokument schrittweise auf die aktuelle Version. */
export function migrateDocument(raw: unknown, c: Collector): unknown {
  if (!isRecord(raw)) return raw;
  let current: Rec = raw;
  const first = current["schemaVersion"];
  if (typeof first !== "number" || !Number.isInteger(first) || first < 1) {
    c.add("schema.invalid", "schemaVersion");
    return undefined;
  }
  if (first > CURRENT_SCHEMA_VERSION) {
    c.add("schema.tooNew", "schemaVersion", { found: first, supported: CURRENT_SCHEMA_VERSION });
    return undefined;
  }
  let version: number = first;
  while (version < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) {
      c.add("schema.noMigration", "schemaVersion", { found: version });
      return undefined;
    }
    current = step(current);
    const next = current["schemaVersion"];
    if (typeof next !== "number" || next <= version) {
      c.add("schema.invalid", "schemaVersion");
      return undefined;
    }
    version = next;
  }
  return current;
}

/** Validiert unvertrauenswürdige Daten vollständig, bevor sie als Dokument verwendet werden. */
export function validateDocument(raw: unknown): Result<PresentationDocument> {
  const c = new Collector();
  const migrated = migrateDocument(raw, c);
  if (c.hasErrors || !isRecord(migrated)) {
    if (!c.hasErrors) c.add("model.notObject", "$");
    return { ok: false, diagnostics: c.items };
  }
  const o = readObject(migrated, "$", c, [
    "schemaVersion",
    "id",
    "title",
    "description",
    "size",
    "designSnapshot",
    "scenes",
    "background",
    "backdrop",
    "navigation",
    "assets",
  ]);
  if (!o) return { ok: false, diagnostics: c.items };
  const id = readId(o, "id", "$", c);
  const title = readString(o, "title", "$", c, { min: 1 });
  const description = readString(o, "description", "$", c, {
    optional: true,
    max: LIMITS.maxDescriptionLength,
  });
  const size = readSize(o["size"], "$.size", c);
  let pack;
  const snapPath = "$.designSnapshot";
  if (o["designSnapshot"] === undefined) c.add("model.missing", snapPath);
  else {
    const so = readObject(o["designSnapshot"], snapPath, c, ["pack"]);
    if (so) pack = readDesignPack(so["pack"], `${snapPath}.pack`, c);
  }
  const scenes: Scene[] = [];
  readArray(o, "scenes", "$", c, LIMITS.maxScenes)?.forEach((s, i) => {
    const sc = readScene(s, `$.scenes[${i}]`, c);
    if (sc) scenes.push(sc);
  });
  const navIds = new Map<string, string>();
  const navigation = readNavigation(o["navigation"], "$.navigation", c, navIds);
  if (o["navigation"] === undefined) c.add("model.missing", "$.navigation");
  let background: { token: string } | undefined;
  if (o["background"] !== undefined) {
    const b = readObject(o["background"], "$.background", c, ["token"]);
    const token = b && readString(b, "token", "$.background", c, { min: 1, max: 64 });
    if (token) background = { token };
  }
  const docBackdrop = o["backdrop"] === undefined ? undefined : readBackdrop(o["backdrop"], "$.backdrop", c);
  const assets: AssetDescriptor[] = [];
  readArray(o, "assets", "$", c, LIMITS.maxAssets)?.forEach((a, i) => {
    const d = readAssetDescriptor(a, `$.assets[${i}]`, c);
    if (d) assets.push(d);
  });
  if (c.hasErrors || !id || !title || !size || !pack || !navigation) {
    return { ok: false, diagnostics: c.items };
  }
  const doc: PresentationDocument = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    title,
    size,
    designSnapshot: { pack },
    scenes,
    navigation,
    assets,
  };
  if (background) doc.background = background;
  if (docBackdrop) doc.backdrop = docBackdrop;
  if (description !== undefined) doc.description = description;
  checkReferences(doc, c);
  if (c.hasErrors) return { ok: false, diagnostics: c.items };
  return { ok: true, value: doc, diagnostics: c.items };
}

/** Validiert ein unvertrauenswürdiges Designpaket vollständig (Import aus `.hdesign`, CD-01). */
export function validateDesignPack(raw: unknown): Result<DesignPack> {
  const c = new Collector();
  const pack = readDesignPack(raw, "$", c);
  if (c.hasErrors || !pack) return { ok: false, diagnostics: c.items };
  return { ok: true, value: pack, diagnostics: c.items };
}

/** Validiert Playerdaten (eingebettet im exportierten HTML) vor dem Start. */
export function validatePlayerData(raw: unknown): Result<PlayerData> {
  const c = new Collector();
  const o = readObject(raw, "$", c, ["playerDataVersion", "document", "assetUrls"]);
  if (!o) return { ok: false, diagnostics: c.items };
  if (o["playerDataVersion"] !== PLAYER_DATA_VERSION) {
    c.add("schema.playerDataVersion", "$.playerDataVersion", { found: String(o["playerDataVersion"]) });
    return { ok: false, diagnostics: c.items };
  }
  const docResult = validateDocument(o["document"]);
  if (!docResult.ok) return { ok: false, diagnostics: [...c.items, ...docResult.diagnostics] };
  const urls: Record<string, string> = {};
  if (!isRecord(o["assetUrls"])) c.add("model.notObject", "$.assetUrls");
  else {
    for (const [k, v] of Object.entries(o["assetUrls"])) {
      // Nur eingebettete Rasterbilder; keine fremden Schemata (Q-01, Q-05).
      if (typeof v === "string" && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]*$/.test(v)) {
        if (/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(k)) urls[k] = v;
        else c.add("model.badId", `$.assetUrls.${k}`);
      } else c.add("player.badAssetUrl", `$.assetUrls.${k}`);
    }
  }
  if (c.hasErrors) return { ok: false, diagnostics: c.items };
  return {
    ok: true,
    value: { playerDataVersion: PLAYER_DATA_VERSION, document: docResult.value, assetUrls: urls },
    diagnostics: [],
  };
}

export type { Diagnostic };
