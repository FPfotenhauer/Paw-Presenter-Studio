import type { Diagnostic, Id, PresentationDocument, Scene, SectionMode } from "@pps/model";
import { allAssetDescriptors, collectUsedAssetIds } from "@pps/model";
import { findTemplate, rectsOverlap } from "./resolve";

/** Modi, in denen jede Szene verwendet wird (nur verwendete Szenen werden geprüft). */
function usedScenes(doc: PresentationDocument): Map<Id, { scene: Scene; modes: Set<SectionMode>; sectionId: Id }> {
  const out = new Map<Id, { scene: Scene; modes: Set<SectionMode>; sectionId: Id }>();
  const byId = new Map(doc.scenes.map((s) => [s.id, s]));
  for (const section of doc.sections) {
    const ids =
      section.mode === "board" ? section.placements.map((p) => p.sceneId) : section.instances.map((i) => i.sceneId);
    for (const id of ids) {
      const scene = byId.get(id);
      if (!scene) continue;
      const entry = out.get(id) ?? { scene, modes: new Set<SectionMode>(), sectionId: section.id };
      entry.modes.add(section.mode);
      out.set(id, entry);
    }
  }
  return out;
}

/**
 * Prüft ein Dokument gegen die Policies seines Design-Snapshots sowie gegen eingebaute Regeln
 * (Modusabdeckung CD-09, Asset-Rechte CD-10). Dieselbe Funktion dient UI und Exportprüfung (CD-06).
 * Wichtig: Regeln schützen vor Versehen, sie sind keine manipulationssichere Zugriffskontrolle.
 */
export function checkDesign(doc: PresentationDocument): Diagnostic[] {
  const pack = doc.designSnapshot.pack;
  const out: Diagnostic[] = [];
  const used = usedScenes(doc);

  for (const { scene, modes, sectionId } of used.values()) {
    const sp = `$.scenes[${doc.scenes.indexOf(scene)}]`;
    const template = findTemplate(pack, scene.layoutRef);

    if (template) {
      for (const mode of modes) {
        if (!template.modes.includes(mode)) {
          out.push({
            code: "design.templateModeUnsupported",
            severity: "error",
            path: `${sp}.layoutRef`,
            params: { template: template.id, mode },
            sceneId: scene.id,
            sectionId,
          });
        }
      }
    }

    for (const policy of pack.policies) {
      if (policy.type === "requiredFixedElement") {
        const present = template?.fixedElements.some((f) => f.id === policy.elementId) ?? false;
        if (!present) {
          out.push({
            code: "design.requiredElementMissing",
            severity: policy.severity,
            path: `${sp}.layoutRef`,
            params: { elementId: policy.elementId },
            sceneId: scene.id,
            sectionId,
            ruleId: policy.id,
          });
        }
      } else if (template && policy.templateIds.includes(template.id)) {
        const zone = template.clearZones.find((z) => z.id === policy.zoneId);
        if (!zone) continue;
        for (const [ei, el] of scene.elements.entries()) {
          if (rectsOverlap(el.rect, zone.rect)) {
            out.push({
              code: "design.protectedZoneViolated",
              severity: policy.severity,
              path: `${sp}.elements[${ei}].rect`,
              params: { elementId: el.id, zoneId: zone.id },
              sceneId: scene.id,
              sectionId,
              ruleId: policy.id,
            });
          }
        }
      }
    }
  }

  const usedAssets = collectUsedAssetIds(doc);
  const designAssetIds = new Set(pack.assets.map((a) => a.id));
  for (const asset of allAssetDescriptors(doc)) {
    if (!usedAssets.has(asset.id)) continue;
    if (asset.exportAllowed === false) {
      out.push({
        code: "asset.notExportable",
        severity: "error",
        path: `$.assets.${asset.id}`,
        params: { assetId: asset.id },
      });
    }
    if (designAssetIds.has(asset.id) && !asset.rightsNote) {
      out.push({
        code: "asset.rightsMissing",
        severity: "warning",
        path: `$.designSnapshot.pack.assets.${asset.id}`,
        params: { assetId: asset.id },
      });
    }
  }
  return out;
}

export function blockingDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((d) => d.severity === "error");
}

export function warningDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnostics.filter((d) => d.severity === "warning");
}
