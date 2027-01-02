import { describe, expect, it } from "vitest";
import { createSampleProject } from "@pps/examples";
import { createNeutralDesignPack } from "@pps/design";
import { validateDocument } from "@pps/model";
import type { BoardNavigation, ScrollNavigation } from "@pps/model";
import { applyCommand, type ElementStylePatch } from "./commands";

const base = () => createSampleProject().document;

function ok(r: ReturnType<typeof applyCommand>) {
  if (!r.ok) throw new Error(JSON.stringify(r.diagnostics));
  return r;
}

describe("Dokument-Commands", () => {
  it("AddScene erzeugt Szene aus Vorlage im Folien-, Scroll- und Boardabschnitt, ohne das Original zu ändern", () => {
    const doc = base();
    const before = JSON.stringify(doc);
    const r = ok(applyCommand(doc, { type: "AddScene", title: "Neu" }));
    expect(r.document.scenes).toHaveLength(doc.scenes.length + 1);
    expect(r.document.navigation).toMatchObject({ instances: expect.arrayContaining([expect.objectContaining({ sceneId: r.createdSceneId })]) });
    expect(r.document.scenes.at(-1)?.elements).toHaveLength(2);
    expect(r.document.scenes.at(-1)?.layoutRef).toBe("content");

    const scroll = ok(applyCommand(createSampleProject("scroll").document, { type: "AddScene", title: "Heute+1" }));
    const story = scroll.document.navigation as ScrollNavigation;
    expect(story.timeline?.stations).toHaveLength(5);
    expect(story.timeline?.stations.at(-1)?.label).toBe("Heute+1");

    const boardDoc = ok(applyCommand(createSampleProject("board").document, { type: "AddScene", title: "Extra" })).document;
    const board = boardDoc.navigation as BoardNavigation;
    expect(board.placements).toHaveLength(4);
    expect(board.path).toHaveLength(4);
    expect(JSON.stringify(doc)).toBe(before);
  });

  const order = (doc: ReturnType<typeof base>) => {
    const n = doc.navigation;
    return (n.mode === "board" ? n.placements.map((x) => x.sceneId) : n.instances.map((x) => x.sceneId)).join(",");
  };

  it("MoveScene ordnet um: Folien, Scroll (Stationen folgen) und Board (Fokuspunkte folgen)", () => {
    const slides = base();
    expect(order(slides)).toBe("intro,agenda,outro");
    expect(order(ok(applyCommand(slides, { type: "MoveScene", sceneId: "outro", toIndex: 0 })).document)).toBe("outro,intro,agenda");
    expect(order(ok(applyCommand(slides, { type: "MoveScene", sceneId: "intro", toIndex: 99 })).document)).toBe("agenda,outro,intro");
    expect(applyCommand(slides, { type: "MoveScene", sceneId: "intro", toIndex: 0 })).toMatchObject({ ok: true, document: slides });
    expect(applyCommand(slides, { type: "MoveScene", sceneId: "nope", toIndex: 0 }).ok).toBe(false);

    const scroll = ok(applyCommand(createSampleProject("scroll").document, { type: "MoveScene", sceneId: "h4", toIndex: 0 })).document;
    const sn = scroll.navigation as ScrollNavigation;
    expect(order(scroll)).toBe("h4,h1,h2,h3");
    expect(sn.timeline?.stations.map((st) => st.id)).toEqual(["t4", "t1", "t2", "t3"]);

    const boardDoc = createSampleProject("board").document;
    const moved = ok(applyCommand(boardDoc, { type: "MoveScene", sceneId: "a3", toIndex: 0 })).document;
    const bn = moved.navigation as BoardNavigation;
    expect(order(moved)).toBe("a3,a1,a2");
    // Der Pfad läuft jetzt in der neuen Szenenreihenfolge: f3 (Szene a3) zuerst.
    expect(bn.path).toEqual(["f3", "f1", "f2"]);
  });

  it("DuplicateScene kopiert Inhalt mit neuen IDs direkt hinter das Original", () => {
    const doc = base();
    const r = ok(applyCommand(doc, { type: "DuplicateScene", sceneId: "intro" }));
    expect(order(r.document)).toBe(`intro,${r.createdSceneId},agenda,outro`);
    const orig = doc.scenes.find((sc) => sc.id === "intro")!;
    const copy = r.document.scenes.find((sc) => sc.id === r.createdSceneId)!;
    expect(copy.title).toBe(`${orig.title} (Kopie)`);
    expect(copy.elements).toHaveLength(orig.elements.length);
    expect(copy.elements.map((e) => e.id).some((id) => orig.elements.some((o) => o.id === id))).toBe(false);
    expect(copy.readingOrder).toHaveLength(orig.readingOrder.length);
    expect(ok(applyCommand(doc, { type: "DuplicateScene", sceneId: "intro", title: "X" })).document.scenes.at(-1)?.title).toBe("X");

    const scroll = ok(applyCommand(createSampleProject("scroll").document, { type: "DuplicateScene", sceneId: "h2" }));
    const st = (scroll.document.navigation as ScrollNavigation).timeline!.stations;
    expect(st).toHaveLength(5);
    expect(st[2]?.label).toContain("(Kopie)");

    const board = ok(applyCommand(createSampleProject("board").document, { type: "DuplicateScene", sceneId: "a1" }));
    const bn = board.document.navigation as BoardNavigation;
    expect(bn.placements).toHaveLength(4);
    expect(bn.path).toHaveLength(4);
    expect(bn.path[1]).toBe(bn.focusPoints.at(-1)?.id); // Fokuspunkt direkt hinter dem Original
  });

  it("DeleteScene entfernt Szene samt Navigationseinträgen (Instanz, Station, Platzierung, Fokuspunkt)", () => {
    const slides = ok(applyCommand(base(), { type: "DeleteScene", sceneId: "agenda" })).document;
    expect(order(slides)).toBe("intro,outro");
    expect(slides.scenes.map((sc) => sc.id)).toEqual(["intro", "outro"]);

    const scroll = ok(applyCommand(createSampleProject("scroll").document, { type: "DeleteScene", sceneId: "h2" })).document;
    expect((scroll.navigation as ScrollNavigation).timeline?.stations.map((x) => x.id)).toEqual(["t1", "t3", "t4"]);

    const board = ok(applyCommand(createSampleProject("board").document, { type: "DeleteScene", sceneId: "a2" })).document;
    const bn = board.navigation as BoardNavigation;
    expect(bn.placements.map((p) => p.sceneId)).toEqual(["a1", "a3"]);
    expect(bn.focusPoints.map((f) => f.id)).toEqual(["f1", "f3"]);
    expect(bn.path).toEqual(["f1", "f3"]);
    expect(applyCommand(base(), { type: "DeleteScene", sceneId: "nope" }).ok).toBe(false);
  });

  it("Formen: einfügen, Eigenschaften ändern, Tokens prüfen und beim Paketwechsel bereinigen", () => {
    const doc = base();
    const sceneId = doc.scenes[0]!.id;
    const rect = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "rectangle" } }));
    const el = rect.document.scenes[0]!.elements.find((e) => e.id === rect.createdElementId)!;
    // Standard: keine Füllung, dunkle Kontur
    expect(el).toMatchObject({ type: "shape", shape: "rectangle", strokeWidth: 4, strokeToken: "#000000" });
    expect(el.type === "shape" && "fillToken" in el).toBe(false);
    const line = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "arrow" } }));
    const la = line.document.scenes[0]!.elements.find((e) => e.id === line.createdElementId)!;
    expect(la).toMatchObject({ shape: "arrow", strokeWidth: 4 });
    expect(la.type === "shape" && la.strokeToken).toBeTruthy();

    // zuletzt verwendeter Stil; unbekannte Token fallen auf den Standard zurück
    const styled = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "ellipse", style: { fillToken: "color.accent", strokeToken: "color.primary", strokeWidth: 12 } } }));
    expect(styled.document.scenes[0]!.elements.find((e) => e.id === styled.createdElementId)).toMatchObject({ fillToken: "color.accent", strokeToken: "color.primary", strokeWidth: 12 });
    const fallback = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "ellipse", style: { fillToken: "color.nope", strokeToken: "color.nope", strokeWidth: 999 } } }));
    const fb = fallback.document.scenes[0]!.elements.find((e) => e.id === fallback.createdElementId)!;
    expect(fb).toMatchObject({ strokeToken: "#000000", strokeWidth: 4 });
    expect("fillToken" in fb).toBe(false);
    const literal = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "rectangle", style: { fillToken: "#FF0000" } } }));
    expect(literal.document.scenes[0]!.elements.find((e) => e.id === literal.createdElementId)).toMatchObject({ fillToken: "#FF0000" });
    expect(applyCommand(literal.document, { type: "SetShapeProps", sceneId, elementId: literal.createdElementId!, patch: { fillToken: "red; x" } }).ok).toBe(false);
    const noStroke = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: "rectangle", style: { strokeToken: null, strokeWidth: 0 } } }));
    expect("strokeToken" in noStroke.document.scenes[0]!.elements.find((e) => e.id === noStroke.createdElementId)!).toBe(false);

    const id = rect.createdElementId!;
    const changed = ok(applyCommand(rect.document, { type: "SetShapeProps", sceneId, elementId: id, patch: { shape: "ellipse", strokeToken: "color.text", strokeWidth: 6, fillToken: null, alt: "Kreis" } }));
    expect(changed.document.scenes[0]!.elements.find((e) => e.id === id)).toMatchObject({ shape: "ellipse", strokeToken: "color.text", strokeWidth: 6, alt: "Kreis" });
    expect("fillToken" in changed.document.scenes[0]!.elements.find((e) => e.id === id)!).toBe(false);
    expect(applyCommand(rect.document, { type: "SetShapeProps", sceneId, elementId: id, patch: { fillToken: "color.nope" } }).ok).toBe(false);
    const text = doc.scenes[0]!.elements.find((e) => e.type === "text")!;
    expect(applyCommand(doc, { type: "SetShapeProps", sceneId, elementId: text.id, patch: { strokeWidth: 2 } }).ok).toBe(false);
    expect(applyCommand(doc, { type: "SetElementTextRole", sceneId, elementId: id, textRole: "body" }).ok).toBe(false);

    // Paketwechsel: nicht vorhandene Farb-Token der Form werden entfernt statt das Dokument zu beschädigen
    const custom = ok(applyCommand(rect.document, { type: "SetShapeProps", sceneId, elementId: id, patch: { fillToken: "color.accent" } }));
    const neutral = createNeutralDesignPack();
    const swapped = ok(applyCommand(custom.document, { type: "ChangeDesignPack", pack: neutral }));
    const sh = swapped.document.scenes[0]!.elements.find((e) => e.id === id)!;
    expect(sh.type === "shape" && (sh.fillToken === undefined || sh.fillToken in neutral.tokens)).toBe(true);
  });

  it("Elemente: Ebenenreihenfolge, Ausrichten an der Szene und Duplizieren", () => {
    let doc = base();
    const sceneId = doc.scenes[0]!.id;
    const add = (shape: "rectangle" | "ellipse") => {
      const r = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape } }));
      doc = r.document;
      return r.createdElementId!;
    };
    const a = add("rectangle");
    const b = add("ellipse");
    const z = (id: string) => doc.scenes[0]!.elements.find((e) => e.id === id)!.zIndex;
    const stack = () => [...doc.scenes[0]!.elements].sort((x, y) => x.zIndex - y.zIndex).map((e) => e.id);
    expect(stack().slice(-2)).toEqual([a, b]);

    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [a], action: "front" })).document;
    expect(stack().at(-1)).toBe(a);
    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [a], action: "backward" })).document;
    expect(stack().slice(-2)).toEqual([a, b]);
    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [b], action: "back" })).document;
    expect(stack()[0]).toBe(b);
    expect(new Set(doc.scenes[0]!.elements.map((e) => e.zIndex)).size).toBe(doc.scenes[0]!.elements.length); // lückenlos, eindeutig
    expect(z(b)).toBe(0);
    // Schon ganz vorn/hinten: unverändert, Lesereihenfolge nie angetastet
    const same = applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [b], action: "back" });
    expect(same).toMatchObject({ ok: true, document: doc });
    expect(doc.scenes[0]!.readingOrder.at(-1)).toBe(b);

    const { width, height } = doc.size;
    const rectOf = (id: string) => doc.scenes[0]!.elements.find((e) => e.id === id)!.rect;
    for (const [align, check] of [
      ["left", (r: ReturnType<typeof rectOf>) => r.x === 0],
      ["right", (r: ReturnType<typeof rectOf>) => r.x + r.width === width],
      ["centerH", (r: ReturnType<typeof rectOf>) => Math.abs(r.x + r.width / 2 - width / 2) <= 0.5],
      ["top", (r: ReturnType<typeof rectOf>) => r.y === 0],
      ["bottom", (r: ReturnType<typeof rectOf>) => r.y + r.height === height],
      ["middleV", (r: ReturnType<typeof rectOf>) => Math.abs(r.y + r.height / 2 - height / 2) <= 0.5],
    ] as const) {
      doc = ok(applyCommand(doc, { type: "AlignElements", sceneId, elementIds: [a], align, relativeTo: "scene" })).document;
      expect(check(rectOf(a))).toBe(true);
    }

    const dup = ok(applyCommand(doc, { type: "DuplicateElements", sceneId, elementIds: [a] }));
    const copy = dup.document.scenes[0]!.elements.find((e) => e.id === dup.createdElementId)!;
    expect(copy.id).not.toBe(a);
    expect(copy.type).toBe("shape");
    expect(copy.zIndex).toBe(Math.max(...doc.scenes[0]!.elements.map((e) => e.zIndex)) + 1);
    const order = dup.document.scenes[0]!.readingOrder;
    expect(order[order.indexOf(a) + 1]).toBe(copy.id);
    expect(copy.rect.x).toBeLessThanOrEqual(width - copy.rect.width);
    expect(applyCommand(doc, { type: "DuplicateElements", sceneId, elementIds: ["nope"] }).ok).toBe(false);
  });

  it("Mehrfachauswahl: Gruppenverschieben, -löschen, -duplizieren, Anordnen, Ausrichten und Verteilen", () => {
    let doc = base();
    const sceneId = doc.scenes[0]!.id;
    const ids: string[] = [];
    for (const [k, shape] of (["rectangle", "ellipse", "triangle", "rectangle"] as const).entries()) {
      const r = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape }, rect: { x: 100 + k * 300, y: 100 + k * 50, width: 100 + k * 20, height: 80 } }));
      doc = r.document;
      ids.push(r.createdElementId!);
    }
    const [a, b, c, d] = ids as [string, string, string, string];
    const el = (id: string) => doc.scenes[0]!.elements.find((e) => e.id === id)!;
    const stack = () => [...doc.scenes[0]!.elements].sort((x, y) => x.zIndex - y.zIndex).map((e) => e.id);

    // Gruppenverschieben in einem Schritt; unbekannte ID lehnt alles ab
    doc = ok(applyCommand(doc, { type: "SetElementRects", sceneId, rects: [a, b].map((id) => ({ elementId: id, rect: { ...el(id).rect, y: 500 } })) })).document;
    expect([el(a).rect.y, el(b).rect.y]).toEqual([500, 500]);
    expect(applyCommand(doc, { type: "SetElementRects", sceneId, rects: [{ elementId: "nope", rect: el(a).rect }] }).ok).toBe(false);

    // Ausrichten an der Auswahl: linke Kante der gewählten = kleinstes x
    const minX = Math.min(el(b).rect.x, el(c).rect.x);
    doc = ok(applyCommand(doc, { type: "AlignElements", sceneId, elementIds: [b, c], align: "left", relativeTo: "selection" })).document;
    expect([el(b).rect.x, el(c).rect.x]).toEqual([minX, minX]);
    doc = ok(applyCommand(doc, { type: "AlignElements", sceneId, elementIds: [b, c], align: "bottom", relativeTo: "selection" })).document;
    expect(el(b).rect.y + el(b).rect.height).toBe(el(c).rect.y + el(c).rect.height);
    // Ein Element mit „selection“ richtet an der Szene aus
    doc = ok(applyCommand(doc, { type: "AlignElements", sceneId, elementIds: [a], align: "left", relativeTo: "selection" })).document;
    expect(el(a).rect.x).toBe(0);

    // Verteilen: gleiche Abstände, Außenkanten fix; weniger als drei abgelehnt
    doc = ok(applyCommand(doc, { type: "SetElementRects", sceneId, rects: [
      { elementId: a, rect: { x: 0, y: 100, width: 100, height: 50 } },
      { elementId: b, rect: { x: 150, y: 100, width: 100, height: 50 } },
      { elementId: c, rect: { x: 900, y: 100, width: 100, height: 50 } },
    ] })).document;
    doc = ok(applyCommand(doc, { type: "DistributeElements", sceneId, elementIds: [a, b, c], axis: "horizontal" })).document;
    expect([el(a).rect.x, el(b).rect.x, el(c).rect.x]).toEqual([0, 450, 900]);
    expect(applyCommand(doc, { type: "DistributeElements", sceneId, elementIds: [a, b], axis: "horizontal" }).ok).toBe(false);

    // Anordnen der Gruppe behält die relative Reihenfolge
    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [a, c], action: "back" })).document;
    expect(stack().slice(0, 2)).toEqual([a, c]);
    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [a, c], action: "forward" })).document;
    expect(stack().indexOf(a)).toBeLessThan(stack().indexOf(c));
    doc = ok(applyCommand(doc, { type: "ReorderElements", sceneId, elementIds: [b, d], action: "front" })).document;
    expect(stack().slice(-2)).toEqual([b, d]);
    expect(new Set(doc.scenes[0]!.elements.map((e) => e.zIndex)).size).toBe(doc.scenes[0]!.elements.length);

    // Duplizieren der Gruppe: neue IDs, gleiche relative Reihenfolge obenauf
    const dup = ok(applyCommand(doc, { type: "DuplicateElements", sceneId, elementIds: [b, a] }));
    expect(dup.createdElementIds).toHaveLength(2);
    expect(dup.document.scenes[0]!.elements).toHaveLength(doc.scenes[0]!.elements.length + 2);
    const copies = dup.createdElementIds!;
    const top = [...dup.document.scenes[0]!.elements].sort((x, y) => x.zIndex - y.zIndex).slice(-2).map((e) => e.id);
    expect(top).toEqual(copies);

    // Löschen der Gruppe
    const del = ok(applyCommand(doc, { type: "RemoveElements", sceneId, elementIds: [a, b] }));
    expect(del.document.scenes[0]!.elements.some((e) => e.id === a || e.id === b)).toBe(false);
    expect(del.document.scenes[0]!.readingOrder.includes(a)).toBe(false);
    expect(applyCommand(doc, { type: "RemoveElements", sceneId, elementIds: [] }).ok).toBe(false);
  });

  it("SetElementsStyle: gemeinsame Formatierung wirkt je Elementtyp, prüft Token und lehnt Wirkungsloses ab", () => {
    const doc = base();
    const scene = doc.scenes[0]!;
    const text = scene.elements.find((e) => e.type === "text")!;
    const md = ok(applyCommand(doc, { type: "AddElement", sceneId: scene.id, element: { kind: "markdown" } }));
    const sh1 = ok(applyCommand(md.document, { type: "AddElement", sceneId: scene.id, element: { kind: "shape", shape: "rectangle" } }));
    const sh2 = ok(applyCommand(sh1.document, { type: "AddElement", sceneId: scene.id, element: { kind: "shape", shape: "arrow" } }));
    const image = scene.elements.find((e) => e.type === "image");
    const ids = [text.id, md.createdElementId!, sh1.createdElementId!, sh2.createdElementId!, ...(image ? [image.id] : [])];
    const sceneId = scene.id;
    const apply = (patch: ElementStylePatch) =>
      applyCommand(sh2.document, { type: "SetElementsStyle", sceneId, elementIds: ids, patch });
    const get = (d: ReturnType<typeof base>, id: string) => d.scenes[0]!.elements.find((e) => e.id === id)!;

    const styled = ok(apply({ textRole: "heading", colorToken: "color.accent", fillToken: "color.text", strokeToken: "color.text", strokeWidth: 5, fit: "cover", width: 333 })).document;
    expect(get(styled, text.id)).toMatchObject({ style: { textRole: "heading", colorToken: "color.accent" } });
    expect(get(styled, md.createdElementId!)).toMatchObject({ style: { textRole: "heading", colorToken: "color.accent" } });
    expect(get(styled, sh1.createdElementId!)).toMatchObject({ fillToken: "color.text", strokeToken: "color.text", strokeWidth: 5 });
    // Linien/Pfeile bekommen keine Füllung, aber Kontur
    const arrow = get(styled, sh2.createdElementId!);
    expect(arrow).toMatchObject({ strokeToken: "color.text", strokeWidth: 5 });
    expect(arrow.type === "shape" && arrow.fillToken).toBeFalsy();
    if (image) expect(get(styled, image.id)).toMatchObject({ fit: "cover" });
    for (const id of ids) expect(get(styled, id).rect.width).toBe(333);

    // null entfernt optionale Tokens
    const cleared = ok(applyCommand(styled, { type: "SetElementsStyle", sceneId, elementIds: ids, patch: { colorToken: null, fillToken: null } })).document;
    expect("colorToken" in (get(cleared, text.id) as { style: object }).style).toBe(false);
    expect("fillToken" in get(cleared, sh1.createdElementId!)).toBe(false);

    expect(apply({ textRole: "gibtEsNicht" }).ok).toBe(false);
    expect(apply({ fillToken: "color.nope" }).ok).toBe(false);
    // Nur Text gewählt, aber Formwert gesetzt: nichts zu formatieren
    expect(applyCommand(doc, { type: "SetElementsStyle", sceneId, elementIds: [text.id], patch: { fillToken: "color.text" } }).ok).toBe(false);
    expect(applyCommand(doc, { type: "SetElementsStyle", sceneId, elementIds: [], patch: { width: 100 } }).ok).toBe(false);
  });

  it("Gruppen: gruppieren, auflösen, Duplizieren mit eigener Gruppe, Auflösung bei Löschen, Ausrichten als Einheit", () => {
    let doc = base();
    const sceneId = doc.scenes[0]!.id;
    const ids: string[] = [];
    for (const [k, rect] of [
      { x: 100, y: 100, width: 100, height: 100 },
      { x: 300, y: 150, width: 100, height: 100 },
      { x: 700, y: 400, width: 100, height: 100 },
      { x: 1000, y: 100, width: 100, height: 100 },
    ].entries()) {
      const r = ok(applyCommand(doc, { type: "AddElement", sceneId, element: { kind: "shape", shape: k % 2 ? "ellipse" : "rectangle" }, rect }));
      doc = r.document;
      ids.push(r.createdElementId!);
    }
    const [a, b, c, d] = ids as [string, string, string, string];
    const el = (id: string) => doc.scenes[0]!.elements.find((e) => e.id === id)!;

    expect(applyCommand(doc, { type: "GroupElements", sceneId, elementIds: [a] }).ok).toBe(false);
    doc = ok(applyCommand(doc, { type: "GroupElements", sceneId, elementIds: [a, b] })).document;
    expect(el(a).groupId).toBeTruthy();
    expect(el(a).groupId).toBe(el(b).groupId);
    expect(el(c).groupId).toBeUndefined();
    // Erneutes Gruppieren derselben Gruppe ändert nichts
    const same = applyCommand(doc, { type: "GroupElements", sceneId, elementIds: [a, b] });
    expect(same).toMatchObject({ ok: true, document: doc });

    // Gruppe + weiteres Element: flach zusammengeführt (auch wenn nur ein Mitglied gewählt wurde)
    const merged = ok(applyCommand(doc, { type: "GroupElements", sceneId, elementIds: [b, c] })).document;
    const mg = merged.scenes[0]!.elements.find((e) => e.id === a)!.groupId;
    expect(merged.scenes[0]!.elements.filter((e) => e.groupId === mg).map((e) => e.id).sort()).toEqual([a, b, c].sort());

    // Ausrichten: Gruppe [a,b] bleibt als Einheit zusammen, c und d werden einzeln ausgerichtet
    const bounds = (x: string[]) => {
      const rs = x.map((id) => el(id).rect);
      return { l: Math.min(...rs.map((r) => r.x)), r: Math.max(...rs.map((r) => r.x + r.width)) };
    };
    const gapBefore = el(b).rect.x - el(a).rect.x;
    doc = ok(applyCommand(doc, { type: "AlignElements", sceneId, elementIds: [a, c], align: "right", relativeTo: "selection" })).document;
    expect(el(b).rect.x - el(a).rect.x).toBe(gapBefore);
    expect(bounds([a, b]).r).toBe(el(c).rect.x + el(c).rect.width);
    // Verteilen zählt Einheiten: Gruppe + c = nur zwei Einheiten
    expect(applyCommand(doc, { type: "DistributeElements", sceneId, elementIds: [a, b, c], axis: "horizontal" }).ok).toBe(false);
    ok(applyCommand(doc, { type: "DistributeElements", sceneId, elementIds: [a, b, c, d], axis: "horizontal" }));

    // Duplizieren: Kopien bilden eine eigene Gruppe
    const dup = ok(applyCommand(doc, { type: "DuplicateElements", sceneId, elementIds: [a, b] }));
    const copies = dup.document.scenes[0]!.elements.filter((e) => dup.createdElementIds!.includes(e.id));
    expect(copies[0]!.groupId).toBeTruthy();
    expect(copies[0]!.groupId).toBe(copies[1]!.groupId);
    expect(copies[0]!.groupId).not.toBe(el(a).groupId);
    // Nur ein Mitglied kopiert: Kopie ist ungruppiert
    const one = ok(applyCommand(doc, { type: "DuplicateElements", sceneId, elementIds: [a] }));
    expect(one.document.scenes[0]!.elements.find((e) => e.id === one.createdElementId)!.groupId).toBeUndefined();

    // Löschen eines Mitglieds löst die Rest-Gruppe auf
    const removed = ok(applyCommand(doc, { type: "RemoveElements", sceneId, elementIds: [a] })).document;
    expect(removed.scenes[0]!.elements.find((e) => e.id === b)!.groupId).toBeUndefined();

    // Auflösen
    const un = ok(applyCommand(doc, { type: "UngroupElements", sceneId, elementIds: [b] })).document;
    expect(un.scenes[0]!.elements.some((e) => e.groupId !== undefined)).toBe(false);
    expect(applyCommand(un, { type: "UngroupElements", sceneId, elementIds: [a] })).toMatchObject({ ok: true, document: un });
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
    const doc = createSampleProject("scroll").document;
    let r = ok(applyCommand(doc, { type: "UpdateTimelineStation", stationId: "t2", label: "Fachverfahren II", date: "2005" }));
    expect((r.document.navigation as ScrollNavigation).timeline?.stations[1]).toMatchObject({ label: "Fachverfahren II", date: "2005" });
    r = ok(applyCommand(r.document, { type: "MoveTimelineStation", stationId: "t3", delta: -1 }));
    const story = r.document.navigation as ScrollNavigation;
    expect(story.timeline?.stations.map((s) => s.id)).toEqual(["t1", "t3", "t2", "t4"]);
    expect(story.instances.map((i) => i.id)).toEqual(["i-h1", "i-h3", "i-h2", "i-h4"]);
    r = ok(applyCommand(r.document, { type: "RemoveTimelineStation", stationId: "t1" }));
    expect((r.document.navigation as ScrollNavigation).timeline?.stations).toHaveLength(3);
    expect(r.document.scenes.find((s) => s.id === "h1")).toBeUndefined();
    // am Rand: unverändert
    const same = ok(applyCommand(r.document, { type: "MoveTimelineStation", stationId: "t3", delta: -1 }));
    expect(same.document).toBe(r.document);
  });

  it("Board: Zahlenfelder für Platzierung und Fokuspunkt (B-07)", () => {
    const doc = createSampleProject("board").document;
    let r = ok(applyCommand(doc, { type: "MoveBoardPlacement", placementId: "b2", x: 3000, y: 100 }));
    expect((r.document.navigation as BoardNavigation).placements[1]).toMatchObject({ x: 3000, y: 100 });
    r = ok(applyCommand(r.document, { type: "UpdateFocusPoint", focusPointId: "f2", patch: { zoomFactor: 2, label: "X" } }));
    expect((r.document.navigation as BoardNavigation).focusPoints[1]).toMatchObject({ zoomFactor: 2, label: "X" });
  });

  it("lehnt Änderungen ab, die das Dokument ungültig machen", () => {
    const doc = createSampleProject("board").document;
    expect(applyCommand(doc, { type: "MoveBoardPlacement", placementId: "b1", x: Number.NaN, y: 0 }).ok).toBe(false);
    expect(applyCommand(doc, { type: "MoveBoardPlacement", placementId: "b1", x: 1e12, y: 0 }).ok).toBe(false);
    expect(applyCommand(doc, { type: "SetSceneTitle", sceneId: "intro", title: "" }).ok).toBe(false);
    expect(applyCommand(doc, { type: "AddScene", templateId: "nope" }).ok).toBe(false);
  });

  it("SetPresentationTitle und SetSceneBackground setzen bzw. entfernen Werte und prüfen Token-Referenzen", () => {
    const doc = base();
    const titled = ok(applyCommand(doc, { type: "SetPresentationTitle", title: "Anfang" }));
    expect(titled.document.title).toBe("Anfang");
    expect(applyCommand(doc, { type: "SetPresentationTitle", title: "" }).ok).toBe(false);

    const bg = ok(applyCommand(doc, { type: "SetSceneBackground", sceneId: "intro", token: "color.surfaceAlt" }));
    expect(bg.document.scenes[0]?.background).toEqual({ token: "color.surfaceAlt" });
    const reset = ok(applyCommand(bg.document, { type: "SetSceneBackground", sceneId: "intro" }));
    expect(reset.document.scenes[0]?.background).toBeUndefined();
    expect(applyCommand(doc, { type: "SetSceneBackground", sceneId: "intro", token: "color.gibtsNicht" }).ok).toBe(false);
  });

  it("SetNavigationMode wandelt den Abschnitt um und behält alle Szenen in Reihenfolge", () => {
    const doc = base();
    const ids = doc.scenes.map((sc) => sc.id);
    const scroll = ok(applyCommand(doc, { type: "SetNavigationMode", mode: "scroll" })).document.navigation as ScrollNavigation;
    expect(scroll.mode).toBe("scroll");
    expect(scroll.instances.map((i) => i.sceneId)).toEqual(ids);
    expect(scroll.timeline?.stations).toHaveLength(ids.length);
    const board = ok(applyCommand(doc, { type: "SetNavigationMode", mode: "board" })).document.navigation as BoardNavigation;
    expect(board.placements.map((p) => p.sceneId)).toEqual(ids);
    expect(board.path).toHaveLength(ids.length);
    expect(board.placements[1]!.x).toBeGreaterThan(board.placements[0]!.x + doc.size.width);
    const asBoard = ok(applyCommand(doc, { type: "SetNavigationMode", mode: "board" })).document;
    const back = ok(applyCommand(asBoard, { type: "SetNavigationMode", mode: "slides" }));
    expect(back.document.navigation.mode).toBe("slides");
    expect(ok(applyCommand(doc, { type: "SetNavigationMode", mode: "slides" })).document).toBe(doc);
  });

  it("SetPresentationBackground setzt und entfernt den Standardhintergrund", () => {
    const doc = base();
    const r = ok(applyCommand(doc, { type: "SetPresentationBackground", token: "color.surfaceAlt" }));
    expect(r.document.background).toEqual({ token: "color.surfaceAlt" });
    expect(ok(applyCommand(r.document, { type: "SetPresentationBackground" })).document.background).toBeUndefined();
    expect(applyCommand(doc, { type: "SetPresentationBackground", token: "color.nix" }).ok).toBe(false);
  });

  it("SetPresentationSize ändert die Szenengröße und prüft Grenzen", () => {
    const doc = base();
    expect(ok(applyCommand(doc, { type: "SetPresentationSize", size: { width: 1600, height: 1200 } })).document.size).toEqual({ width: 1600, height: 1200 });
    expect(applyCommand(doc, { type: "SetPresentationSize", size: { width: 10, height: 1200 } }).ok).toBe(false);
  });

  it("ChangeDesignPack ersetzt den Snapshot und bereinigt ungültige Referenzen, ohne Inhalte zu löschen", () => {
    const doc = base();
    const neutral = createNeutralDesignPack();
    const withBg = ok(applyCommand(doc, { type: "SetSceneBackground", sceneId: "intro", token: "color.surfaceAlt" })).document;
    const r = ok(applyCommand(withBg, { type: "ChangeDesignPack", pack: neutral }));
    expect(r.document.designSnapshot.pack.id).toBe(neutral.id);
    expect(r.document.scenes[0]?.background).toBeUndefined();
    // Vorlagen-IDs bleiben erhalten, wo das neue Paket sie ebenfalls kennt
    expect(r.document.scenes.every((sc) => !sc.layoutRef || r.document.designSnapshot.pack.templates.some((t) => t.id === sc.layoutRef))).toBe(true);
    expect(r.document.scenes.map((sc) => sc.elements.length)).toEqual(withBg.scenes.map((sc) => sc.elements.length));
  });
});

describe("Drehung", () => {
  it("normalisiert den Winkel, entfernt 0 und lehnt ungültige Werte ab; das Dokument bleibt gültig", () => {
    const doc = base();
    const scene = doc.scenes.find((s) => s.elements.length > 0)!;
    const id = scene.elements[0]!.id;
    const turn = (d: typeof doc, rotation: number) => applyCommand(d, { type: "SetElementsStyle", sceneId: scene.id, elementIds: [id], patch: { rotation } });
    const a = ok(turn(doc, 450));
    const rotationOf = (d: typeof doc) => d.scenes.find((s) => s.id === scene.id)!.elements.find((e) => e.id === id)!.rotation;
    expect(rotationOf(a.document)).toBe(90);
    expect(rotationOf(ok(turn(a.document, -30)).document)).toBe(330);
    expect(rotationOf(ok(turn(a.document, 360)).document)).toBeUndefined();
    expect(turn(doc, Number.NaN).ok).toBe(false);
    const checked = validateDocument(a.document);
    expect(checked.ok).toBe(true);
    const bad = structuredClone(a.document) as unknown as { scenes: { elements: { rotation?: number }[] }[] };
    bad.scenes.find((s) => s.elements.length > 0)!.elements[0]!.rotation = 400;
    expect(validateDocument(bad).ok).toBe(false);
  });
});

describe("Hintergrundbilder", () => {
  const bd = { kind: "dots", color: "color.primary", opacity: 0.1, size: 80 } as const;
  it("setzt und entfernt Hintergrundbilder für Szene, Präsentation und Navigation", () => {
    const doc = base();
    const sceneId = doc.scenes[0]!.id;
    const a = ok(applyCommand(doc, { type: "SetSceneBackdrop", sceneId, backdrop: bd }));
    expect(a.document.scenes[0]!.backdrop).toEqual(bd);
    expect(ok(applyCommand(a.document, { type: "SetSceneBackdrop", sceneId })).document.scenes[0]!.backdrop).toBeUndefined();
    expect(ok(applyCommand(doc, { type: "SetPresentationBackdrop", backdrop: bd })).document.backdrop).toEqual(bd);
    // Folien haben keine Fläche hinter den Szenen
    expect(applyCommand(doc, { type: "SetNavigationBackdrop", backdrop: bd }).ok).toBe(false);
    const scroll = ok(applyCommand(doc, { type: "SetNavigationMode", mode: "scroll" })).document;
    const withNav = ok(applyCommand(scroll, { type: "SetNavigationBackdrop", backdrop: { ...bd, kind: "timeline", direction: "vertical" } })).document;
    expect(withNav.navigation.mode === "scroll" && withNav.navigation.backdrop?.kind).toBe("timeline");
    expect(validateDocument(withNav).ok).toBe(true);
    const board = ok(applyCommand(scroll, { type: "SetNavigationMode", mode: "board" })).document;
    expect(ok(applyCommand(board, { type: "SetNavigationBackdrop", backdrop: bd })).document.navigation.mode).toBe("board");
  });

  it("lehnt ungültige Werte ab und behält die Farbe beim Paketwechsel", () => {
    const doc = base();
    const sceneId = doc.scenes[0]!.id;
    for (const bad of [{ ...bd, color: "color.gibtEsNicht" }, { ...bd, color: "red" }, { ...bd, opacity: 0.9 }, { ...bd, size: 5 }]) {
      expect(applyCommand(doc, { type: "SetSceneBackdrop", sceneId, backdrop: bad }).ok).toBe(false);
    }
    const withBd = ok(applyCommand(doc, { type: "SetPresentationBackdrop", backdrop: { ...bd, color: "color.accent" } })).document;
    const neutral = ok(applyCommand(withBd, { type: "ChangeDesignPack", pack: createNeutralDesignPack() })).document;
    expect(neutral.backdrop?.color).toBe(String(withBd.designSnapshot.pack.tokens["color.accent"]).toUpperCase());
    expect(validateDocument(neutral).ok).toBe(true);
  });
});
