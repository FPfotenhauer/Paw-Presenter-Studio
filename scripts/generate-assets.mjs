// Erzeugt die neutralen Beispielassets (Testbild, fiktives Platzhalterlogo) deterministisch als PNG
// und schreibt sie als Base64 nach examples/src/assets-data.ts. Keine externen Abhängigkeiten.
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (width * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 Bit, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Testbild 640x360: flächige Formen auf Verlauf aus Bändern.
const testImage = png(640, 360, (x, y) => {
  const band = Math.floor((x + y) / 40) % 2 === 0;
  let c = band ? [226, 238, 233, 255] : [206, 224, 216, 255];
  const d1 = Math.hypot(x - 200, y - 190);
  if (d1 < 120) c = d1 < 80 ? [23, 107, 82, 255] : [90, 160, 135, 255];
  const d2 = Math.hypot(x - 430, y - 150);
  if (d2 < 70) c = [180, 84, 26, 255];
  if (x > 330 && x < 580 && y > 230 && y < 300) c = [24, 50, 65, 255];
  return c;
});

// Fiktives Platzhalterlogo 280x120: grüne Fläche mit weißem Rhombus. Kein reales Markenzeichen.
const logo = png(280, 120, (x, y) => {
  const inRound = x >= 0 && x < 280 && y >= 0 && y < 120;
  if (!inRound) return [0, 0, 0, 0];
  const diamond = Math.abs(x - 60) + Math.abs(y - 60) < 40;
  if (diamond) return [255, 255, 255, 255];
  if (x > 120 && x < 250 && y > 38 && y < 52) return [255, 255, 255, 255];
  if (x > 120 && x < 210 && y > 68 && y < 78) return [200, 230, 218, 255];
  return [23, 107, 82, 255];
});

// Weitere fiktive Platzhalterlogos für die Beispiel-Designpakete (alle ohne reales Vorbild).
// Schule: orange Fläche mit weißem Kreis und zwei Balken.
const schoolLogo = png(280, 120, (x, y) => {
  if (Math.hypot(x - 60, y - 60) < 34) return [255, 255, 255, 255];
  if (Math.hypot(x - 60, y - 60) < 44) return [253, 224, 160, 255];
  if (x > 120 && x < 250 && y > 34 && y < 50) return [255, 255, 255, 255];
  if (x > 120 && x < 220 && y > 64 && y < 74) return [253, 224, 160, 255];
  return [15, 118, 110, 255];
});
// Kanzlei: dunkelblaue Fläche mit goldener Linie und weißem Quadrat.
const lawLogo = png(280, 120, (x, y) => {
  if (y > 104 && y < 110) return [176, 141, 60, 255];
  if (x > 34 && x < 86 && y > 34 && y < 86) return [255, 255, 255, 255];
  if (x > 40 && x < 80 && y > 40 && y < 80) return [30, 42, 68, 255];
  if (x > 120 && x < 250 && y > 40 && y < 52) return [245, 241, 232, 255];
  if (x > 120 && x < 200 && y > 66 && y < 74) return [176, 141, 60, 255];
  return [30, 42, 68, 255];
});
// Studio: transparenter Hintergrund, helles Dreieck und Balken (für dunkle Flächen).
const studioLogo = png(280, 120, (x, y) => {
  const tri = y > 20 && y < 100 && Math.abs(x - 60) < (y - 20) * 0.5;
  if (tri) return [56, 189, 248, 255];
  if (x > 120 && x < 250 && y > 40 && y < 54) return [243, 244, 246, 255];
  if (x > 120 && x < 210 && y > 66 && y < 76) return [56, 189, 248, 255];
  return [0, 0, 0, 0];
});

const out = [
  ["test-image", "Testbild.png", testImage],
  ["brand-logo", "Beispiel-Logo.png", logo],
  ["school-logo", "Schule-Logo.png", schoolLogo],
  ["law-logo", "Kanzlei-Logo.png", lawLogo],
  ["studio-logo", "Studio-Logo.png", studioLogo],
]
  .map(([id, name, buf]) => {
    const sha = createHash("sha256").update(buf).digest("hex");
    return `  { id: ${JSON.stringify(id)}, name: ${JSON.stringify(name)}, mime: "image/png", size: ${buf.length}, sha256: ${JSON.stringify(sha)}, base64: ${JSON.stringify(buf.toString("base64"))} },`;
  })
  .join("\n");

const here = dirname(fileURLToPath(import.meta.url));
writeFileSync(
  join(here, "..", "examples", "src", "assets-data.ts"),
  `// GENERIERT von scripts/generate-assets.mjs – nicht von Hand bearbeiten.
// Neutrale, selbst erzeugte Testassets; das Logo ist ein fiktiver Platzhalter ohne reales Vorbild.
export interface EmbeddedAsset {
  id: string;
  name: string;
  mime: "image/png";
  size: number;
  sha256: string;
  base64: string;
}

export const EMBEDDED_ASSETS: readonly EmbeddedAsset[] = [
${out}
];
`,
);
console.log("assets-data.ts geschrieben");
