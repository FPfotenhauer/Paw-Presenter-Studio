import type {
  AssetDescriptor,
  ClearZone,
  DesignPack,
  FixedElement,
  LayoutTemplate,
  Policy,
  NavigationMode,
  TemplateSlot,
  TextRoleDef,
  TokenValue,
} from "./types";
import { ALLOWED_IMAGE_MIMES } from "./types";
import { LIMITS } from "./limits";
import type { Collector } from "./reader";
import {
  KEY_PATTERN,
  SEMVER_PATTERN,
  SHA256_PATTERN,
  isRecord,
  readArray,
  readBoolean,
  readEnum,
  readId,
  readNumber,
  readObject,
  readRect,
  readString,
  registerId,
} from "./reader";

const MODES: readonly NavigationMode[] = ["slides", "scroll", "board"];
const SEVERITIES = ["info", "warning", "error"] as const;
const TAGS = ["h1", "h2", "h3", "p"] as const;

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
/** Erlaubt nur harmlose Zeichen, damit Tokenwerte nie CSS „ausbrechen“ können. */
const FONT_PATTERN = /^[A-Za-z0-9 ,._-]{1,100}$/;

export function readAssetDescriptor(
  v: unknown,
  path: string,
  c: Collector,
): AssetDescriptor | undefined {
  const o = readObject(v, path, c, [
    "id",
    "name",
    "mime",
    "size",
    "sha256",
    "rightsNote",
    "exportAllowed",
  ]);
  if (!o) return undefined;
  const id = readId(o, "id", path, c);
  const name = readString(o, "name", path, c, { min: 1, max: 200 });
  const mime = readEnum(o, "mime", path, c, ALLOWED_IMAGE_MIMES);
  const size = readNumber(o, "size", path, c, { min: 0, max: LIMITS.maxAssetBytes, int: true });
  const sha = readString(o, "sha256", path, c, { min: 64, max: 64 });
  if (sha !== undefined && !SHA256_PATTERN.test(sha)) c.add("model.badHash", `${path}.sha256`);
  const rightsNote = readString(o, "rightsNote", path, c, { optional: true, max: 1000 });
  const exportAllowed = readBoolean(o, "exportAllowed", path, c);
  if (!id || !name || !mime || size === undefined || !sha || !SHA256_PATTERN.test(sha)) {
    return undefined;
  }
  const out: AssetDescriptor = { id, name, mime, size, sha256: sha };
  if (rightsNote !== undefined) out.rightsNote = rightsNote;
  if (exportAllowed !== undefined) out.exportAllowed = exportAllowed;
  return out;
}

function readTokens(v: unknown, path: string, c: Collector): Record<string, TokenValue> | undefined {
  if (!isRecord(v)) {
    c.add("model.notObject", path);
    return undefined;
  }
  const keys = Object.keys(v);
  if (keys.length > LIMITS.maxTokens) {
    c.add("model.tooMany", path, { max: LIMITS.maxTokens, actual: keys.length });
    return undefined;
  }
  const out: Record<string, TokenValue> = {};
  let ok = true;
  for (const key of keys) {
    const p = `${path}.${key}`;
    const val = v[key];
    if (!KEY_PATTERN.test(key)) {
      c.add("model.badKey", p, { key });
      ok = false;
    } else if (key.startsWith("color.")) {
      if (typeof val !== "string" || !COLOR_PATTERN.test(val)) {
        c.add("design.badColor", p);
        ok = false;
      } else out[key] = val;
    } else if (key.startsWith("font.")) {
      if (typeof val !== "string" || !FONT_PATTERN.test(val)) {
        c.add("design.badFont", p);
        ok = false;
      } else out[key] = val;
    } else if (key.startsWith("size.") || key.startsWith("space.")) {
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > 10_000) {
        c.add("design.badNumberToken", p);
        ok = false;
      } else out[key] = val;
    } else {
      c.add("design.unknownTokenKind", p, { key });
      ok = false;
    }
  }
  return ok ? out : undefined;
}

function readTextRoles(
  v: unknown,
  path: string,
  c: Collector,
  tokens: Record<string, TokenValue> | undefined,
): Record<string, TextRoleDef> | undefined {
  if (!isRecord(v)) {
    c.add("model.notObject", path);
    return undefined;
  }
  const out: Record<string, TextRoleDef> = {};
  let ok = true;
  for (const key of Object.keys(v)) {
    const p = `${path}.${key}`;
    if (!KEY_PATTERN.test(key)) {
      c.add("model.badKey", p, { key });
      ok = false;
      continue;
    }
    const o = readObject(v[key], p, c, [
      "tag",
      "fontToken",
      "sizeToken",
      "colorToken",
      "weight",
      "lineHeight",
    ]);
    if (!o) {
      ok = false;
      continue;
    }
    const tag = readEnum(o, "tag", p, c, TAGS);
    const fontToken = readString(o, "fontToken", p, c, { min: 1, max: 64 });
    const sizeToken = readString(o, "sizeToken", p, c, { min: 1, max: 64 });
    const colorToken = readString(o, "colorToken", p, c, { min: 1, max: 64 });
    const weight = readNumber(o, "weight", p, c, { min: 100, max: 900, int: true });
    const lineHeight = readNumber(o, "lineHeight", p, c, { min: 0.8, max: 3 });
    if (
      !tag ||
      !fontToken ||
      !sizeToken ||
      !colorToken ||
      weight === undefined ||
      lineHeight === undefined
    ) {
      ok = false;
      continue;
    }
    if (tokens) {
      if (typeof tokens[fontToken] !== "string" || !fontToken.startsWith("font.")) {
        c.add("design.unknownToken", `${p}.fontToken`, { token: fontToken });
        ok = false;
      }
      if (typeof tokens[sizeToken] !== "number" || !sizeToken.startsWith("size.")) {
        c.add("design.unknownToken", `${p}.sizeToken`, { token: sizeToken });
        ok = false;
      }
      if (typeof tokens[colorToken] !== "string" || !colorToken.startsWith("color.")) {
        c.add("design.unknownToken", `${p}.colorToken`, { token: colorToken });
        ok = false;
      }
    }
    out[key] = { tag, fontToken, sizeToken, colorToken, weight, lineHeight };
  }
  return ok ? out : undefined;
}

function readTemplates(
  v: unknown[],
  path: string,
  c: Collector,
  textRoles: Record<string, TextRoleDef> | undefined,
  assetIds: Set<string>,
): LayoutTemplate[] {
  const templates: LayoutTemplate[] = [];
  const seenTemplates = new Map<string, string>();
  v.forEach((raw, i) => {
    const p = `${path}[${i}]`;
    const o = readObject(raw, p, c, ["id", "name", "modes", "fixedElements", "slots", "clearZones"]);
    if (!o) return;
    const id = readId(o, "id", p, c);
    if (id) registerId(seenTemplates, id, `${p}.id`, c);
    const name = readString(o, "name", p, c, { min: 1 });
    const modesRaw = readArray(o, "modes", p, c, MODES.length);
    const modes: NavigationMode[] = [];
    modesRaw?.forEach((m, mi) => {
      if (typeof m === "string" && MODES.includes(m as NavigationMode)) modes.push(m as NavigationMode);
      else c.add("model.badEnum", `${p}.modes[${mi}]`, { allowed: MODES.join(", ") });
    });
    const local = new Map<string, string>();
    const fixedElements: FixedElement[] = [];
    readArray(o, "fixedElements", p, c, 50)?.forEach((fr, fi) => {
      const fp = `${p}.fixedElements[${fi}]`;
      if (!isRecord(fr)) return void c.add("model.notObject", fp);
      if (fr["type"] === "image") {
        const fo = readObject(fr, fp, c, ["id", "type", "assetId", "alt", "rect"]);
        if (!fo) return;
        const fid = readId(fo, "id", fp, c);
        const assetId = readId(fo, "assetId", fp, c);
        const alt = readString(fo, "alt", fp, c, { min: 1, max: 300 });
        const rect = readRect(fo["rect"], `${fp}.rect`, c);
        if (fid) registerId(local, fid, `${fp}.id`, c);
        if (assetId && !assetIds.has(assetId)) {
          c.add("design.unknownAsset", `${fp}.assetId`, { assetId });
        }
        if (fid && assetId && alt && rect) {
          fixedElements.push({ id: fid, type: "image", assetId, alt, rect });
        }
      } else if (fr["type"] === "text") {
        const fo = readObject(fr, fp, c, ["id", "type", "content", "textRole", "rect"]);
        if (!fo) return;
        const fid = readId(fo, "id", fp, c);
        const content = readString(fo, "content", fp, c, { max: 1000 });
        const textRole = readString(fo, "textRole", fp, c, { min: 1, max: 64 });
        const rect = readRect(fo["rect"], `${fp}.rect`, c);
        if (fid) registerId(local, fid, `${fp}.id`, c);
        if (textRole && textRoles && !(textRole in textRoles)) {
          c.add("design.unknownTextRole", `${fp}.textRole`, { role: textRole });
        }
        if (fid && content !== undefined && textRole && rect) {
          fixedElements.push({ id: fid, type: "text", content, textRole, rect });
        }
      } else c.add("model.badEnum", `${fp}.type`, { allowed: "image, text" });
    });
    const slots: TemplateSlot[] = [];
    readArray(o, "slots", p, c, 50)?.forEach((sr, si) => {
      const sp = `${p}.slots[${si}]`;
      const so = readObject(sr, sp, c, ["id", "type", "textRole", "rect", "placeholder"]);
      if (!so) return;
      const sid = readId(so, "id", sp, c);
      const type = readEnum(so, "type", sp, c, ["text", "markdown"] as const);
      const textRole = readString(so, "textRole", sp, c, { min: 1, max: 64 });
      const rect = readRect(so["rect"], `${sp}.rect`, c);
      const placeholder = readString(so, "placeholder", sp, c, { max: 1000 });
      if (sid) registerId(local, sid, `${sp}.id`, c);
      if (textRole && textRoles && !(textRole in textRoles)) {
        c.add("design.unknownTextRole", `${sp}.textRole`, { role: textRole });
      }
      if (sid && type && textRole && rect && placeholder !== undefined) {
        slots.push({ id: sid, type, textRole, rect, placeholder });
      }
    });
    const clearZones: ClearZone[] = [];
    readArray(o, "clearZones", p, c, 50)?.forEach((zr, zi) => {
      const zp = `${p}.clearZones[${zi}]`;
      const zo = readObject(zr, zp, c, ["id", "rect"]);
      if (!zo) return;
      const zid = readId(zo, "id", zp, c);
      const rect = readRect(zo["rect"], `${zp}.rect`, c);
      if (zid) registerId(local, zid, `${zp}.id`, c);
      if (zid && rect) clearZones.push({ id: zid, rect });
    });
    if (id && name) templates.push({ id, name, modes, fixedElements, slots, clearZones });
  });
  return templates;
}

function readPolicies(v: unknown[], path: string, c: Collector, templates: LayoutTemplate[]): Policy[] {
  const policies: Policy[] = [];
  const seen = new Map<string, string>();
  const fixedIds = new Set(templates.flatMap((t) => t.fixedElements.map((f) => f.id)));
  const zoneIds = new Set(templates.flatMap((t) => t.clearZones.map((z) => z.id)));
  const templateIds = new Set(templates.map((t) => t.id));
  v.forEach((raw, i) => {
    const p = `${path}[${i}]`;
    if (!isRecord(raw)) return void c.add("model.notObject", p);
    if (raw["type"] === "requiredFixedElement") {
      const o = readObject(raw, p, c, ["id", "type", "elementId", "severity"]);
      if (!o) return;
      const id = readId(o, "id", p, c);
      const elementId = readId(o, "elementId", p, c);
      const severity = readEnum(o, "severity", p, c, SEVERITIES);
      if (id) registerId(seen, id, `${p}.id`, c);
      if (elementId && !fixedIds.has(elementId)) {
        c.add("design.unknownFixedElement", `${p}.elementId`, { elementId });
      }
      if (id && elementId && severity) {
        policies.push({ id, type: "requiredFixedElement", elementId, severity });
      }
    } else if (raw["type"] === "protectedZone") {
      const o = readObject(raw, p, c, ["id", "type", "zoneId", "templateIds", "severity"]);
      if (!o) return;
      const id = readId(o, "id", p, c);
      const zoneId = readId(o, "zoneId", p, c);
      const severity = readEnum(o, "severity", p, c, SEVERITIES);
      const ids: string[] = [];
      readArray(o, "templateIds", p, c, LIMITS.maxTemplates)?.forEach((t, ti) => {
        if (typeof t === "string" && templateIds.has(t)) ids.push(t);
        else c.add("design.unknownTemplate", `${p}.templateIds[${ti}]`);
      });
      if (id) registerId(seen, id, `${p}.id`, c);
      if (zoneId && !zoneIds.has(zoneId)) c.add("design.unknownZone", `${p}.zoneId`, { zoneId });
      if (id && zoneId && severity) {
        policies.push({ id, type: "protectedZone", zoneId, templateIds: ids, severity });
      }
    } else {
      c.add("design.unknownPolicyType", `${p}.type`);
    }
  });
  return policies;
}

/** Validiert ein (importiertes oder eingebettetes) Designpaket. */
export function readDesignPack(v: unknown, path: string, c: Collector): DesignPack | undefined {
  const o = readObject(v, path, c, [
    "schemaVersion",
    "id",
    "name",
    "version",
    "tokens",
    "textRoles",
    "assets",
    "templates",
    "policies",
  ]);
  if (!o) return undefined;
  if (o["schemaVersion"] !== 1) {
    c.add("schema.unsupported", `${path}.schemaVersion`, { found: String(o["schemaVersion"]) });
    return undefined;
  }
  const id = readId(o, "id", path, c);
  const name = readString(o, "name", path, c, { min: 1 });
  const version = readString(o, "version", path, c, { min: 5, max: 64 });
  if (version !== undefined && !SEMVER_PATTERN.test(version)) c.add("design.badVersion", `${path}.version`);
  const tokens = readTokens(o["tokens"], `${path}.tokens`, c);
  const textRoles = readTextRoles(o["textRoles"], `${path}.textRoles`, c, tokens);

  const assets: AssetDescriptor[] = [];
  const assetIds = new Set<string>();
  readArray(o, "assets", path, c, LIMITS.maxAssets)?.forEach((a, i) => {
    const d = readAssetDescriptor(a, `${path}.assets[${i}]`, c);
    if (d) {
      if (assetIds.has(d.id)) c.add("model.duplicateId", `${path}.assets[${i}].id`, { id: d.id });
      assetIds.add(d.id);
      assets.push(d);
    }
  });
  const tplRaw = readArray(o, "templates", path, c, LIMITS.maxTemplates);
  const templates = tplRaw ? readTemplates(tplRaw, `${path}.templates`, c, textRoles, assetIds) : [];
  const polRaw = readArray(o, "policies", path, c, 100);
  const policies = polRaw ? readPolicies(polRaw, `${path}.policies`, c, templates) : [];

  if (c.hasErrors || !id || !name || !version || !tokens || !textRoles) return undefined;
  return { schemaVersion: 1, id, name, version, tokens, textRoles, assets, templates, policies };
}
