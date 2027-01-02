/** Zoomstufen der Szenenansicht (1 = 100 %); UI-Zustand, nicht Teil des Dokuments. */
export const ZOOM_STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const;
export const ZOOM_MIN = ZOOM_STEPS[0];
export const ZOOM_MAX = ZOOM_STEPS[ZOOM_STEPS.length - 1]!;

/** Einstellung der Szenenansicht: ganze Szene einpassen, auf Breite einpassen oder fester Maßstab (1 = 100 %). */
export type ZoomSetting = "fit" | "width" | number;

/** Nächste Stufe über bzw. unter dem aktuell angezeigten Maßstab; `undefined`, wenn das Ende erreicht ist. */
export function nextZoom(current: number, direction: 1 | -1): number | undefined {
  return direction > 0 ? ZOOM_STEPS.find((z) => z > current + 0.005) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.005);
}

/** Tippt man einen Prozentwert, wird er auf 10–400 % begrenzt; ungültige Eingaben ergeben `undefined`. */
export function zoomFromPercent(raw: string): number | undefined {
  const n = Number(raw.replace(",", ".").replace("%", "").trim());
  if (raw.trim() === "" || !Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(n) / 100));
}
