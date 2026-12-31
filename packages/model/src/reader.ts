import type { Diagnostic, Id, Rect, Severity, Size } from "./types";
import { LIMITS } from "./limits";

/** Sammelt Diagnosen während der Laufzeitvalidierung unvertrauenswürdiger Daten. */
export class Collector {
  readonly items: Diagnostic[] = [];

  add(
    code: string,
    path: string,
    params?: Record<string, string | number>,
    extra: Partial<Pick<Diagnostic, "sceneId" | "sectionId" | "ruleId" | "severity">> = {},
  ): void {
    const severity: Severity = extra.severity ?? "error";
    const d: Diagnostic = { code, severity, path };
    if (params) d.params = params;
    if (extra.sceneId) d.sceneId = extra.sceneId;
    if (extra.sectionId) d.sectionId = extra.sectionId;
    if (extra.ruleId) d.ruleId = extra.ruleId;
    this.items.push(d);
  }

  get hasErrors(): boolean {
    return this.items.some((d) => d.severity === "error");
  }
}

export type Rec = Record<string, unknown>;

export function isRecord(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const KEY_PATTERN = /^[a-z][A-Za-z0-9._-]{0,63}$/;
export const SHA256_PATTERN = /^[0-9a-f]{64}$/;
export const SEMVER_PATTERN = /^\d{1,6}\.\d{1,6}\.\d{1,6}(?:-[0-9A-Za-z.-]{1,32})?$/;

/** Liest ein Objekt mit abschließender Schlüsselliste; unbekannte Schlüssel werden abgelehnt. */
export function readObject(
  v: unknown,
  path: string,
  c: Collector,
  allowed: readonly string[],
): Rec | undefined {
  if (!isRecord(v)) {
    c.add("model.notObject", path);
    return undefined;
  }
  for (const key of Object.keys(v)) {
    if (!allowed.includes(key)) c.add("model.unknownKey", `${path}.${key}`, { key });
  }
  return v;
}

export function readString(
  o: Rec,
  key: string,
  path: string,
  c: Collector,
  opts: { min?: number; max?: number; optional?: boolean } = {},
): string | undefined {
  const v = o[key];
  const p = `${path}.${key}`;
  if (v === undefined) {
    if (!opts.optional) c.add("model.missing", p);
    return undefined;
  }
  if (typeof v !== "string") {
    c.add("model.notString", p);
    return undefined;
  }
  const min = opts.min ?? 0;
  const max = opts.max ?? LIMITS.maxTitleLength;
  if (v.length < min || v.length > max) {
    c.add("model.stringLength", p, { min, max, actual: v.length });
    return undefined;
  }
  return v;
}

export function readId(o: Rec, key: string, path: string, c: Collector): Id | undefined {
  const v = o[key];
  const p = `${path}.${key}`;
  if (v === undefined) {
    c.add("model.missing", p);
    return undefined;
  }
  if (typeof v !== "string" || !ID_PATTERN.test(v)) {
    c.add("model.badId", p);
    return undefined;
  }
  return v;
}

export function readOptionalId(o: Rec, key: string, path: string, c: Collector): Id | undefined {
  return o[key] === undefined ? undefined : readId(o, key, path, c);
}

export function readNumber(
  o: Rec,
  key: string,
  path: string,
  c: Collector,
  opts: { min: number; max: number; int?: boolean },
): number | undefined {
  const v = o[key];
  const p = `${path}.${key}`;
  if (v === undefined) {
    c.add("model.missing", p);
    return undefined;
  }
  if (typeof v !== "number" || !Number.isFinite(v)) {
    c.add("model.notFinite", p);
    return undefined;
  }
  if (opts.int && !Number.isInteger(v)) {
    c.add("model.notInteger", p);
    return undefined;
  }
  if (v < opts.min || v > opts.max) {
    c.add("model.outOfRange", p, { min: opts.min, max: opts.max, actual: v });
    return undefined;
  }
  return v;
}

export function readArray(
  o: Rec,
  key: string,
  path: string,
  c: Collector,
  max: number,
): unknown[] | undefined {
  const v = o[key];
  const p = `${path}.${key}`;
  if (v === undefined) {
    c.add("model.missing", p);
    return undefined;
  }
  if (!Array.isArray(v)) {
    c.add("model.notArray", p);
    return undefined;
  }
  if (v.length > max) {
    c.add("model.tooMany", p, { max, actual: v.length });
    return undefined;
  }
  return v;
}

export function readEnum<T extends string>(
  o: Rec,
  key: string,
  path: string,
  c: Collector,
  values: readonly T[],
): T | undefined {
  const v = o[key];
  const p = `${path}.${key}`;
  if (v === undefined) {
    c.add("model.missing", p);
    return undefined;
  }
  if (typeof v !== "string" || !values.includes(v as T)) {
    c.add("model.badEnum", p, { allowed: values.join(", ") });
    return undefined;
  }
  return v as T;
}

export function readBoolean(o: Rec, key: string, path: string, c: Collector): boolean | undefined {
  const v = o[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") {
    c.add("model.notBoolean", `${path}.${key}`);
    return undefined;
  }
  return v;
}

export function readRect(v: unknown, path: string, c: Collector): Rect | undefined {
  const o = readObject(v, path, c, ["x", "y", "width", "height"]);
  if (!o) return undefined;
  const coord = { min: -LIMITS.maxElementCoordinate, max: LIMITS.maxElementCoordinate };
  const x = readNumber(o, "x", path, c, coord);
  const y = readNumber(o, "y", path, c, coord);
  const width = readNumber(o, "width", path, c, { min: 0, max: LIMITS.maxElementSize });
  const height = readNumber(o, "height", path, c, { min: 0, max: LIMITS.maxElementSize });
  if (x === undefined || y === undefined || width === undefined || height === undefined) {
    return undefined;
  }
  return { x, y, width, height };
}

export function readSize(v: unknown, path: string, c: Collector): Size | undefined {
  const o = readObject(v, path, c, ["width", "height"]);
  if (!o) return undefined;
  const range = { min: LIMITS.minSceneSize, max: LIMITS.maxSceneSize };
  const width = readNumber(o, "width", path, c, range);
  const height = readNumber(o, "height", path, c, range);
  if (width === undefined || height === undefined) return undefined;
  return { width, height };
}

/** Prüft Eindeutigkeit von IDs; meldet Duplikate. */
export function registerId(seen: Map<string, string>, id: Id, path: string, c: Collector): void {
  const prev = seen.get(id);
  if (prev !== undefined) c.add("model.duplicateId", path, { id, firstSeen: prev });
  else seen.set(id, path);
}
