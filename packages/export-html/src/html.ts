import type { Diagnostic, PlayerData } from "@pps/model";
import { sha256Hex } from "@pps/model";
import { bytesToBase64 } from "./player-data";

/** Serialisiert JSON so, dass es in einem `<script type="application/json">` nie aus dem Element ausbrechen kann. */
export function escapeJsonForHtml(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function escapeHtmlText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * Macht den Playercode für die Einbettung in ein inline-`<script>` sicher.
 * `</script` wird zu `<\/script` (in JS-Zeichenketten gleichwertig). `<!--` würde den HTML-Parser in den
 * „double escaped“-Zustand versetzen; es lässt sich nicht verlustfrei ersetzen, daher wird der Export abgelehnt.
 */
export function embedScriptText(code: string): string | undefined {
  const safe = code.replace(/<\/(script)/gi, "<\\/$1");
  return /<!--/.test(safe) ? undefined : safe;
}

async function cspHash(text: string): Promise<string> {
  const hex = await sha256Hex(new TextEncoder().encode(text));
  const bytes = new Uint8Array(hex.match(/.{2}/g)?.map((h) => parseInt(h, 16)) ?? []);
  return `'sha256-${bytesToBase64(bytes)}'`;
}

export interface HtmlParts {
  title: string;
  css: string;
  playerBundle: string;
  data: PlayerData;
}

export type HtmlResult = { ok: true; html: string } | { ok: false; diagnostics: Diagnostic[] };

/**
 * Setzt die eigenständige HTML-Datei aus einem kontrollierten Template zusammen.
 * Keine externen Ressourcen; die Content-Security-Policy erlaubt nur den eigenen Inline-Code per Hash (ADR-004).
 */
export async function renderHtml(parts: HtmlParts): Promise<HtmlResult> {
  const script = embedScriptText(parts.playerBundle);
  if (script === undefined) {
    return { ok: false, diagnostics: [{ code: "export.unsafeBundle", severity: "error", path: "playerBundle" }] };
  }
  const json = escapeJsonForHtml(JSON.stringify(parts.data));
  const csp = [
    "default-src 'none'",
    "img-src data:",
    `style-src ${await cspHash(parts.css)}`,
    `script-src ${await cspHash(script)}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtmlText(parts.title)}</title>
<style>${parts.css}</style>
</head>
<body>
<div id="pps-root"></div>
<script type="application/json" id="pps-data">${json}</script>
<script>${script}</script>
</body>
</html>
`;
  return { ok: true, html };
}
