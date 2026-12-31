import type { DesignPack, SceneElement } from "@pps/model";
import { createId } from "@pps/model";
import { findTemplate } from "./resolve";

export interface InstantiatedTemplate {
  elements: SceneElement[];
  readingOrder: string[];
}

/**
 * Erzeugt Platzhalter-Elemente aus den Slots einer Vorlage (CD-03).
 * Feste Markenelemente werden nicht kopiert; sie bleiben eine eigene, nicht löschbare Ebene (CD-04).
 */
export function instantiateTemplate(
  pack: DesignPack,
  templateId: string,
  takenElementIds: ReadonlySet<string> = new Set(),
): InstantiatedTemplate | undefined {
  const template = findTemplate(pack, templateId);
  if (!template) return undefined;
  const taken = new Set(takenElementIds);
  const elements: SceneElement[] = [];
  for (const [i, slot] of template.slots.entries()) {
    const id = createId(`el-${slot.id}`, taken);
    taken.add(id);
    const base = { id, rect: { ...slot.rect }, zIndex: i, style: { textRole: slot.textRole } };
    elements.push(
      slot.type === "text"
        ? { ...base, type: "text", content: slot.placeholder }
        : { ...base, type: "markdown", source: slot.placeholder },
    );
  }
  return { elements, readingOrder: elements.map((e) => e.id) };
}
