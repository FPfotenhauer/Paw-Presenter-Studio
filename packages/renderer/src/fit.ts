import type { Size } from "@pps/model";

/** Skalierung einer logischen Fläche in einen verfügbaren Bereich (reine Geometrie). */
export function fitScale(available: Size, content: Size, mode: "contain" | "width"): number {
  if (available.width <= 0 || available.height <= 0) return 0;
  const sx = available.width / content.width;
  const sy = available.height / content.height;
  return mode === "width" ? sx : Math.min(sx, sy);
}
