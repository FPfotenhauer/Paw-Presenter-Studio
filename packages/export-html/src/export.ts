import type { AssetStore, Diagnostic, PresentationDocument, Result } from "@pps/model";
import { allAssetDescriptors, collectUsedAssetIds, sha256Hex, sniffImageMime, validateDocument } from "@pps/model";
import { blockingDiagnostics, checkDesign } from "@pps/design";
import { rendererCss } from "@pps/renderer";
import { playerCss, playerPageCss } from "@pps/player";
import { renderHtml } from "./html";
import { buildPlayerData } from "./player-data";

export interface ExportReport {
  /** Größe der HTML-Datei in Bytes. */
  sizeBytes: number;
  assetCount: number;
  warnings: Diagnostic[];
}

export interface ExportSuccess {
  html: string;
  report: ExportReport;
}

/** Prüft Struktur, Designregeln und Medien. Fehler blockieren den Export (CD-06, X-03). */
export async function checkExport(document: PresentationDocument, assets: AssetStore): Promise<Diagnostic[]> {
  const out: Diagnostic[] = [];
  const structural = validateDocument(document);
  if (!structural.ok) return structural.diagnostics;
  out.push(...structural.diagnostics, ...checkDesign(document));
  const used = collectUsedAssetIds(document);
  for (const desc of allAssetDescriptors(document)) {
    if (!used.has(desc.id)) continue;
    const bytes = assets.get(desc.id);
    if (!bytes) {
      out.push({ code: "asset.missing", severity: "error", path: desc.id, params: { assetId: desc.id } });
    } else if (
      bytes.byteLength !== desc.size ||
      sniffImageMime(bytes) !== desc.mime ||
      (await sha256Hex(bytes)) !== desc.sha256
    ) {
      out.push({ code: "asset.corrupt", severity: "error", path: desc.id, params: { assetId: desc.id } });
    }
  }
  return out;
}

/**
 * Erzeugt die eigenständige HTML-Präsentation. `playerBundle` ist der gebaute IIFE-Player
 * (vom Aufrufer injiziert, damit dieses Paket rein und testbar bleibt).
 */
export async function buildExport(
  document: PresentationDocument,
  assets: AssetStore,
  playerBundle: string,
): Promise<Result<ExportSuccess>> {
  const diagnostics = await checkExport(document, assets);
  if (blockingDiagnostics(diagnostics).length > 0) return { ok: false, diagnostics };
  const data = buildPlayerData(document, assets);
  const rendered = await renderHtml({
    title: document.title,
    css: `${rendererCss}${playerPageCss}${playerCss}`,
    playerBundle,
    data,
  });
  if (!rendered.ok) return { ok: false, diagnostics: rendered.diagnostics };
  const warnings = diagnostics.filter((d) => d.severity === "warning");
  return {
    ok: true,
    value: {
      html: rendered.html,
      report: {
        sizeBytes: new TextEncoder().encode(rendered.html).byteLength,
        assetCount: Object.keys(data.assetUrls).length,
        warnings,
      },
    },
    diagnostics,
  };
}
