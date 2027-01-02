import { isLiteralColor } from "@pps/model";
import type { DesignPack, LayoutTemplate, Rect, Scene, TextStyle, TextRoleDef } from "@pps/model";

/** Systemvorgaben als unterste Ebene der Auflösung (arc42 §8.4). */
export const SYSTEM_DEFAULTS = {
  fontFamily: "system-ui",
  fontSize: 32,
  color: "#000000",
  background: "#ffffff",
  weight: 400,
  lineHeight: 1.3,
  tag: "p",
} as const;

export interface ResolvedTextStyle {
  tag: TextRoleDef["tag"];
  fontFamily: string;
  fontSize: number;
  color: string;
  fontWeight: number;
  lineHeight: number;
}

/** Farbverweis: Token des Pakets oder freier Standardfarbwert `#RRGGBB` (nur für Formen, ADR-014). */
export function resolveColorToken(pack: DesignPack, token: string | undefined, fallback: string): string {
  if (token !== undefined && isLiteralColor(token)) return token;
  const v = token === undefined ? undefined : pack.tokens[token];
  return typeof v === "string" ? v : fallback;
}

/**
 * Löst Textstil auf: System-Defaults → Paket-Token/Textrolle → erlaubte Elementüberschreibung.
 * Preview, Editor und Player verwenden ausschließlich diese Funktion (Q-09, Q-10).
 */
export function resolveTextStyle(pack: DesignPack, style: TextStyle): ResolvedTextStyle {
  const role = pack.textRoles[style.textRole];
  const font = role ? pack.tokens[role.fontToken] : undefined;
  const size = role ? pack.tokens[role.sizeToken] : undefined;
  const roleColor = role ? pack.tokens[role.colorToken] : undefined;
  const override = style.colorToken === undefined ? undefined : pack.tokens[style.colorToken];
  return {
    tag: role?.tag ?? SYSTEM_DEFAULTS.tag,
    fontFamily: typeof font === "string" ? font : SYSTEM_DEFAULTS.fontFamily,
    fontSize: typeof size === "number" ? size : SYSTEM_DEFAULTS.fontSize,
    color:
      typeof override === "string"
        ? override
        : typeof roleColor === "string"
          ? roleColor
          : SYSTEM_DEFAULTS.color,
    fontWeight: role?.weight ?? SYSTEM_DEFAULTS.weight,
    lineHeight: role?.lineHeight ?? SYSTEM_DEFAULTS.lineHeight,
  };
}

/** Reihenfolge: eigener Szenenhintergrund, Standard der Präsentation, Fläche des Designs. */
export function resolveSceneBackground(pack: DesignPack, scene: Scene, defaultToken?: string): string {
  const token = scene.background?.token ?? defaultToken ?? "color.surface";
  return resolveColorToken(pack, token, SYSTEM_DEFAULTS.background);
}

export function findTemplate(pack: DesignPack, id: string | undefined): LayoutTemplate | undefined {
  return id === undefined ? undefined : pack.templates.find((t) => t.id === id);
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
