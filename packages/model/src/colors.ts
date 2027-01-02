/** Freie Farbwerte für Formen (Standardpalette); strikt `#RRGGBB`, damit kein CSS eingeschleust werden kann. */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const isLiteralColor = (value: string): boolean => HEX_COLOR.test(value);

/** Feste Standardpalette des Editors, unabhängig vom Designpaket (ADR-014). Reihenfolge = Darstellung. */
export const STANDARD_PALETTE: readonly { value: string; name: string }[] = [
  { value: "#000000", name: "Schwarz" },
  { value: "#404040", name: "Dunkelgrau" },
  { value: "#808080", name: "Grau" },
  { value: "#BFBFBF", name: "Hellgrau" },
  { value: "#FFFFFF", name: "Weiß" },
  { value: "#C00000", name: "Dunkelrot" },
  { value: "#FF0000", name: "Rot" },
  { value: "#FF9900", name: "Orange" },
  { value: "#FFDD00", name: "Gelb" },
  { value: "#92D050", name: "Hellgrün" },
  { value: "#00A651", name: "Grün" },
  { value: "#00B0F0", name: "Hellblau" },
  { value: "#0070C0", name: "Blau" },
  { value: "#002060", name: "Dunkelblau" },
  { value: "#7030A0", name: "Violett" },
  { value: "#FF66CC", name: "Rosa" },
];
