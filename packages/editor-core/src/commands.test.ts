import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import type { BoardSection, ScrollSection } from "@pps/model";
import { applyCommand } from "./commands";

const base = () => createSampleProject().document;

function ok(r: ReturnType<typeof applyCommand>) {
  if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
  return r;
}

describe("Dokument-Commands", () => {
  it("AddScene erzeugt Szene aus Vorlage in Folien-, Scroll- und Boardabschnitt, ohne das Original zu ändern", () => {
    const doc = base();
    const before = JSON.stringify(doc);
    let r = ok(applyCommand(doc, { type: "AddScene", sectionId: "start", title: "Neu" }));
    expect(r.document.scenes).toHaveLength(doc.scenes.length + 1);
    expect(r.document.sections[0]).toMatchObject({ instances: expect.arrayContaining([expect.objectContaining({ sceneId: r.createdSceneId })]) });
    expect(r.document.scenes.at(-1)?.elements).toHaveLength(2);
    expect(r.document.scenes.at(-1)?.layoutRef).toBe("content");

    r = ok(applyCommand(r.document, { type: "AddScene", sectionId: "story", title: "Heute+1" }));
    const story = r.document.sections[1] as ScrollSection;
    expect(story.timeline?.stations).toHaveLength(5);
    expect(story.timeline?.stations.at(-1)?.label).toBe("Heute+1");

    r = ok(applyCommand(r.document, { type: "AddScene", sectionId: "overview", title: "Extra" }));
    const board = r.document.sections[2] as BoardSection;
    expect(board.placements).toHaveLength(4);
    expect(board.path).toHaveLength(4);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("SetElementText ändert Text oder Markdown; Bildelemente werden abgelehnt", () => {
    const doc = base();
    const r = ok(applyCommand(doc, { type: "SetElementText", sceneId: "intro", elementId: "intro-title", text: "Neuer Titel" }));
    expect(r.document.scenes[0]?.elements[0]).toMatchObject({ content: "Neuer Titel" });
    const md = ok(applyCommand(doc, { type: "SetElementText", sceneId: "agenda", elementId: "agenda-body", text: "# Neu" }));
    expect(md.document.scenes[1]?.elements[1]).toMatchObject({ source: "# Neu" });
    const bad = applyCommand(doc, { type: "SetElementText", sceneId: "intro", elementId: "intro-image", text: "x" });
    expect(bad.ok).toBe(false);
  });

  it("Timeline: Stationen bearbeiten, umsortieren und entfernen (S-04)", () => {
    const doc = base();
    let r = ok(applyCommand(doc, { type: "UpdateTimelineStation", sectionId: "story", stationId: "t2", label: "Fachverfahren II", date: "2005" }));
    expect((r.document.sections[1] as ScrollSection).timeline?.stations[1]).toMatchObject({ label: "Fachverfahren II", date: "2005" });
    r = ok(applyCommand(r.document, { type: "MoveTimelineStation", sectionId: "story", stationId: "t3", delta: -1 }));
    const story = r.document.sections[1] as ScrollSection;
    expect(story.timeline?.stations.map((s) => s.id)).toEqual(["t1", "t3", "t2", "t4"]);
    expect(story.instances.map((i) => i.id)).toEqual(["i-h1", "i-h3", "i-h2", "i-h4"]);
    r = ok(applyCommand(r.document, { type: "RemoveTimelineStation", sectionId: "story", stationId: "t1" }));
    expect((r.document.sections[1] as ScrollSection).timeline?.stations).toHaveLength(3);
    expect(r.document.scenes.find((s) => s.id === "h1")).toBeUndefined();
    // am Rand: unverändert
    const same = ok(applyCommand(r.document, { type: "MoveTimelineStation", sectionId: "story", stationId: "t3", delta: -1 }));
    expect(same.document).toBe(r.document);
  });

  it("Board: Zahlenfelder für Platzierung und Fokuspunkt (B-07)", () => {
    const doc = base();
    let r = ok(applyCommand(doc, { type: "MoveBoardPlacement", sectionId: "overview", placementId: "b2", x: 3000, y: 100 }));
    expect((r.document.sections[2] as BoardSection).placements[1]).toMatchObject({ x: 3000, y: 100 });
    r = ok(applyCommand(r.document, { type: "UpdateFocusPoint", sectionId: "overview", focusPointId: "f2", patch: { zoomFactor: 2, label: "X" } }));
    expect((r.document.sections[2] as BoardSection).focusPoints[1]).toMatchObject({ zoomFactor: 2, label: "X" });
  });

  it("lehnt Änderungen ab, die das Dokument ungültig machen", () => {
    const doc = base();
    expect(applyCommand(doc, { type: "MoveBoardPlacement", sectionId: "overview", placementId: "b1", x: Number.NaN, y: 0 }).ok).toBe(false);
    expect(applyCommand(doc, { type: "MoveBoardPlacement", sectionId: "overview", placementId: "b1", x: 1e12, y: 0 }).ok).toBe(false);
    expect(applyCommand(doc, { type: "SetSceneTitle", sceneId: "intro", title: "" }).ok).toBe(false);
    expect(applyCommand(doc, { type: "AddScene", sectionId: "nope" }).ok).toBe(false);
    expect(applyCommand(doc, { type: "AddScene", sectionId: "start", templateId: "nope" }).ok).toBe(false);
  });
});
