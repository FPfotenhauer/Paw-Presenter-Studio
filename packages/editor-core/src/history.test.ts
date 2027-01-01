import { describe, expect, it } from "vitest";
import { COALESCE_MS, canRedo, canUndo, emptyHistory, recordChange, redo, redoLabel, undo, undoLabel } from "./history";

describe("Verlauf (Rückgängig/Wiederholen)", () => {
  it("nimmt Änderungen schrittweise zurück und stellt sie wieder her", () => {
    let h = emptyHistory<number>();
    expect(canUndo(h)).toBe(false);
    h = recordChange(h, 1, "a"); // Zustand 1 → 2
    h = recordChange(h, 2, "b"); // 2 → 3
    expect(undoLabel(h)).toBe("b");
    const u1 = undo(h, 3)!;
    expect([u1.state, u1.label]).toEqual([2, "b"]);
    const u2 = undo(u1.history, u1.state)!;
    expect([u2.state, u2.label]).toEqual([1, "a"]);
    expect(undo(u2.history, u2.state)).toBeUndefined();
    expect(redoLabel(u2.history)).toBe("a");
    const r1 = redo(u2.history, u2.state)!;
    expect([r1.state, r1.label]).toEqual([2, "a"]);
    const r2 = redo(r1.history, r1.state)!;
    expect(r2.state).toBe(3);
    expect(canRedo(r2.history)).toBe(false);
    expect(canUndo(r2.history)).toBe(true);
  });

  it("verwirft den Wiederholen-Zweig bei einer neuen Änderung", () => {
    let h = recordChange(emptyHistory<number>(), 1, "a");
    const u = undo(h, 2)!;
    expect(canRedo(u.history)).toBe(true);
    h = recordChange(u.history, 1, "c");
    expect(canRedo(h)).toBe(false);
  });

  it("begrenzt die Tiefe und behält die jüngsten Schritte", () => {
    let h = emptyHistory<number>();
    for (let i = 0; i < 10; i += 1) h = recordChange(h, i, `s${i}`, { limit: 3 });
    expect(h.past.map((e) => e.state)).toEqual([7, 8, 9]);
  });

  it("fasst schnelle Änderungen mit gleichem Schlüssel zusammen, danach wieder getrennt", () => {
    let h = emptyHistory<number>();
    h = recordChange(h, 0, "move", { coalesceKey: "k", now: 1000 });
    h = recordChange(h, 1, "move", { coalesceKey: "k", now: 1300 });
    h = recordChange(h, 2, "move", { coalesceKey: "k", now: 1600 });
    expect(h.past).toHaveLength(1);
    expect(undo(h, 3)!.state).toBe(0); // ein Schritt zurück bis zum Ausgangszustand
    h = recordChange(h, 3, "move", { coalesceKey: "k", now: 1600 + COALESCE_MS + 1 });
    expect(h.past).toHaveLength(2);
    h = recordChange(h, 4, "other", { coalesceKey: "x", now: 1600 + COALESCE_MS + 2 });
    expect(h.past).toHaveLength(3);
    h = recordChange(h, 5, "plain", { now: 1600 + COALESCE_MS + 3 });
    expect(h.past).toHaveLength(4);
  });

  it("verändert übergebene Zustände nicht", () => {
    const h = recordChange(emptyHistory<number>(), 1, "a");
    const before = JSON.stringify(h);
    undo(h, 2);
    redo(h, 2);
    expect(JSON.stringify(h)).toBe(before);
  });
});
