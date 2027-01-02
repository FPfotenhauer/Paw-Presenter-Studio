import { BACKDROP_LIMITS, isLiteralColor, type Backdrop, type DesignPack } from "@pps/model";
import { resolveColorToken } from "./resolve";

/** CSS-Angaben eines generierten Hintergrundbilds; ausschließlich aus geprüften Zahlen und `#RRGGBB` gebaut. */
export interface BackdropCss {
  image: string;
  /** `background-size`; leer = automatisch (Verlauf). */
  size: string;
  repeat: "repeat" | "repeat-x" | "repeat-y" | "no-repeat";
  position: string;
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
const num = (v: number): string => String(Math.round(v * 100) / 100);

/** Löst die Farbe des Hintergrundbilds auf: Token des Designs oder freier Farbwert. */
export function resolveBackdropColor(pack: DesignPack, color: string): string {
  const hex = isLiteralColor(color) ? color : resolveColorToken(pack, color, "#808080");
  return isLiteralColor(hex) ? hex.toUpperCase() : "#808080";
}

/** Standardausrichtung, wenn keine gewählt ist. */
export function backdropDirection(b: Backdrop): "horizontal" | "vertical" | "diagonal" {
  return b.direction ?? (b.kind === "lines" || b.kind === "gradient" ? "diagonal" : "horizontal");
}

function svgUrl(width: number, height: number, body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Erzeugt das Hintergrundbild als CSS (kachelbares SVG als Data-URL bzw. CSS-Verlauf).
 * Keine Bilddatei, kein Netzwerk; deterministisch, daher in Editor, Player und Export identisch.
 */
export function backdropCss(pack: DesignPack, b: Backdrop): BackdropCss {
  const color = resolveBackdropColor(pack, b.color);
  const opacity = clamp(b.opacity, BACKDROP_LIMITS.minOpacity, BACKDROP_LIMITS.maxOpacity);
  const s = clamp(b.size, BACKDROP_LIMITS.minSize, BACKDROP_LIMITS.maxSize);
  const dir = backdropDirection(b);
  const stroke = `fill="none" stroke="${color}" stroke-opacity="${num(opacity)}" stroke-width="${num(Math.max(1, s * 0.02))}"`;
  switch (b.kind) {
    case "dots":
      return {
        image: svgUrl(s, s, `<circle cx="${num(s / 2)}" cy="${num(s / 2)}" r="${num(Math.max(1, s * 0.06))}" fill="${color}" fill-opacity="${num(opacity)}"/>`),
        size: `${num(s)}px ${num(s)}px`,
        repeat: "repeat",
        position: "0 0",
      };
    case "grid":
      return {
        image: svgUrl(s, s, `<path d="M${num(s)} 0V${num(s)}M0 ${num(s)}H${num(s)}" ${stroke}/>`),
        size: `${num(s)}px ${num(s)}px`,
        repeat: "repeat",
        position: "0 0",
      };
    case "lines": {
      const d =
        dir === "horizontal"
          ? `M0 ${num(s / 2)}H${num(s)}`
          : dir === "vertical"
            ? `M${num(s / 2)} 0V${num(s)}`
            : `M0 ${num(s)}L${num(s)} 0M${num(-s / 2)} ${num(s / 2)}L${num(s / 2)} ${num(-s / 2)}M${num(s / 2)} ${num(s * 1.5)}L${num(s * 1.5)} ${num(s / 2)}`;
      return { image: svgUrl(s, s, `<path d="${d}" ${stroke}/>`), size: `${num(s)}px ${num(s)}px`, repeat: "repeat", position: "0 0" };
    }
    case "waves":
      return {
        image: svgUrl(s * 2, s, `<path d="M0 ${num(s / 2)}Q${num(s / 2)} 0 ${num(s)} ${num(s / 2)}T${num(s * 2)} ${num(s / 2)}" ${stroke}/>`),
        size: `${num(s * 2)}px ${num(s)}px`,
        repeat: "repeat",
        position: "0 0",
      };
    case "timeline": {
      // Achse mit Teilstrichen: jede Kachel ein Hauptstrich (Anfang) und ein halber Strich (Mitte); Achse zentriert.
      const w = Math.max(1, s * 0.02);
      const major = s * 0.3;
      const minor = s * 0.14;
      const mid = s / 2;
      const axis =
        dir === "vertical"
          ? `M${num(mid)} 0V${num(s)}M${num(mid - major / 2)} 0H${num(mid + major / 2)}M${num(mid - minor / 2)} ${num(mid)}H${num(mid + minor / 2)}`
          : `M0 ${num(mid)}H${num(s)}M0 ${num(mid - major / 2)}V${num(mid + major / 2)}M${num(mid)} ${num(mid - minor / 2)}V${num(mid + minor / 2)}`;
      return {
        image: svgUrl(s, s, `<path d="${axis}" fill="none" stroke="${color}" stroke-opacity="${num(opacity)}" stroke-width="${num(w * 2)}"/>`),
        size: `${num(s)}px ${num(s)}px`,
        repeat: dir === "vertical" ? "repeat-y" : "repeat-x",
        position: dir === "vertical" ? "50% 0" : "0 50%",
      };
    }
    case "gradient": {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const bl = parseInt(color.slice(5, 7), 16);
      const angle = dir === "horizontal" ? "to right" : dir === "vertical" ? "to bottom" : "135deg";
      return { image: `linear-gradient(${angle}, rgba(${r}, ${g}, ${bl}, ${num(opacity)}) 0%, rgba(${r}, ${g}, ${bl}, ${num(opacity)}) 30%, rgba(${r}, ${g}, ${bl}, 0) 100%)`, size: "100% 100%", repeat: "no-repeat", position: "0 0" };
    }
  }
}

/** Überträgt ein Hintergrundbild auf die Stilangaben eines Elements (direkt gesetzte CSS-Eigenschaften). */
export function applyBackdropStyle(style: CSSStyleDeclaration, pack: DesignPack, b: Backdrop | undefined, extra: { position?: string; attachment?: string } = {}): void {
  if (!b) return;
  const css = backdropCss(pack, b);
  style.backgroundImage = css.image;
  style.backgroundSize = css.size;
  style.backgroundRepeat = css.repeat;
  style.backgroundPosition = extra.position ?? css.position;
  if (extra.attachment) style.backgroundAttachment = extra.attachment;
}
