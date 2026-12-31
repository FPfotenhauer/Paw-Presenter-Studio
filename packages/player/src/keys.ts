import type { SectionMode } from "@pps/model";

export type PlayerAction =
  | "next"
  | "previous"
  | "first"
  | "last"
  | "next-section"
  | "previous-section"
  | "fullscreen"
  | "overview"
  | "return-to-path"
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "pan-right"
  | "pan-up"
  | "pan-down";

export interface KeyInfo {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  /** Tag des Ereignisziels (kleingeschrieben) bzw. `undefined`. */
  targetTag: string | undefined;
  targetEditable: boolean;
}

/** Felder, die alle Tasten selbst verarbeiten. */
const TEXT_INPUT = new Set(["input", "textarea", "select"]);
/** Bedienelemente, die nur Aktivierungstasten beanspruchen; Pfeile usw. bleiben für die Wiedergabe frei. */
const ACTIVATABLE = new Set(["button", "a", "summary"]);

/**
 * Ordnet Tastenereignisse Aktionen zu. Reine Funktion (testbar).
 * - Eingabefelder und interaktive Elemente behalten ihre Tasten (Spezifikation §2.2).
 * - Im Scrollabschnitt bleiben native Scrolltasten unangetastet (S-01).
 */
export function routeKey(e: KeyInfo, mode: SectionMode): PlayerAction | undefined {
  if (e.ctrlKey || e.altKey || e.metaKey) return undefined;
  if (e.targetEditable || (e.targetTag !== undefined && TEXT_INPUT.has(e.targetTag))) return undefined;
  if (e.targetTag !== undefined && ACTIVATABLE.has(e.targetTag) && (e.key === " " || e.key === "Enter")) {
    return undefined;
  }
  const k = e.key;
  // Gemeinsame Tasten aller Modi
  if (k === "n" || k === "N") return "next";
  if (k === "p" || k === "P") return "previous";
  if (k === "]") return "next-section";
  if (k === "[") return "previous-section";
  if (k === "f" || k === "F") return "fullscreen";

  if (mode === "slides") {
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey)) return "next";
    if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey)) return "previous";
    if (k === "Home") return "first";
    if (k === "End") return "last";
  } else if (mode === "board") {
    if (k === "PageDown") return "next";
    if (k === "PageUp") return "previous";
    if (k === "Home") return "first";
    if (k === "End") return "last";
    if (k === "ArrowLeft") return "pan-left";
    if (k === "ArrowRight") return "pan-right";
    if (k === "ArrowUp") return "pan-up";
    if (k === "ArrowDown") return "pan-down";
    if (k === "+" || k === "=") return "zoom-in";
    if (k === "-" || k === "_") return "zoom-out";
    if (k === "0" || k === "o" || k === "O") return "overview";
    if (k === "g" || k === "G") return "return-to-path";
  }
  return undefined;
}
