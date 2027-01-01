import { EMBEDDED_ASSETS } from "./assets-data";
import { decodeBase64 } from "./sample-project";

export { createSampleProject, decodeBase64, type SampleProject } from "./sample-project";
export { createExampleDesignPack } from "./design-pack";
export { createExampleDesigns, createSchoolDesignPack, createLawDesignPack, createStudioDesignPack, type ExampleDesign } from "./design-packs";
export { EMBEDDED_ASSETS } from "./assets-data";

/** Binärdaten der Assets des Beispiel-Designpakets (nur das Logo). */
export function createExamplePackAssets(): Map<string, Uint8Array> {
  const logo = EMBEDDED_ASSETS.find((a) => a.id === "brand-logo");
  return logo ? new Map([[logo.id, decodeBase64(logo.base64)]]) : new Map();
}
