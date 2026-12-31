import type { AssetDescriptor, AssetStore, PlayerData, PresentationDocument } from "@pps/model";
import { PLAYER_DATA_VERSION, collectUsedAssetIds } from "@pps/model";

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function publicDescriptor(a: AssetDescriptor): AssetDescriptor {
  // Rechte- und Exporthinweise sind Autorenmetadaten und gehören nicht in die Ausgabe.
  return { id: a.id, name: a.name, mime: a.mime, size: a.size, sha256: a.sha256 };
}

/**
 * Leitet aus dem Autorendokument die eigenständigen Playerdaten ab. Vorschau und Export
 * verwenden dieselbe Funktion (X-01). Das Ergebnis ist eine tiefe Kopie; das Dokument bleibt unberührt.
 * Nicht enthalten: Beschreibung, Policies, Rechtehinweise, nicht verwendete Assets.
 */
export function buildPlayerData(document: PresentationDocument, assets: AssetStore): PlayerData {
  const used = collectUsedAssetIds(document);
  const doc: PresentationDocument = structuredClone(document);
  delete doc.description;
  doc.assets = doc.assets.filter((a) => used.has(a.id)).map(publicDescriptor);
  doc.designSnapshot.pack.assets = doc.designSnapshot.pack.assets.filter((a) => used.has(a.id)).map(publicDescriptor);
  doc.designSnapshot.pack.policies = [];

  const assetUrls: Record<string, string> = {};
  for (const desc of [...doc.assets, ...doc.designSnapshot.pack.assets]) {
    const bytes = assets.get(desc.id);
    if (bytes) assetUrls[desc.id] = `data:${desc.mime};base64,${bytesToBase64(bytes)}`;
  }
  return { playerDataVersion: PLAYER_DATA_VERSION, document: doc, assetUrls };
}
