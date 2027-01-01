/**
 * Rückgängig/Wiederholen als reine, UI-unabhängige Zustandsfunktionen (P-04).
 * Ein Eintrag hält den Zustand VOR einer Änderung; Dokumente sind unveränderlich (applyCommand klont),
 * daher genügt es, Verweise zu speichern.
 */
export interface HistoryEntry<T> {
  state: T;
  /** Schlüssel der Änderung, die beim Rückgängigmachen zurückgenommen wird (für Anzeige/Meldungen). */
  label: string;
}

export interface HistoryState<T> {
  past: readonly HistoryEntry<T>[];
  future: readonly HistoryEntry<T>[];
  /** Für das Zusammenfassen schneller Folgeänderungen (z. B. Pfeiltasten). */
  lastKey?: string;
  lastAt?: number;
}

export const DEFAULT_HISTORY_LIMIT = 100;
/** Aufeinanderfolgende Änderungen mit gleichem Schlüssel innerhalb dieser Zeit ergeben einen Schritt. */
export const COALESCE_MS = 1000;

export function emptyHistory<T>(): HistoryState<T> {
  return { past: [], future: [] };
}

export const canUndo = <T>(h: HistoryState<T>): boolean => h.past.length > 0;
export const canRedo = <T>(h: HistoryState<T>): boolean => h.future.length > 0;
export const undoLabel = <T>(h: HistoryState<T>): string | undefined => h.past[h.past.length - 1]?.label;
export const redoLabel = <T>(h: HistoryState<T>): string | undefined => h.future[h.future.length - 1]?.label;

export interface RecordOptions {
  coalesceKey?: string;
  now?: number;
  limit?: number;
}

/** Hält den Zustand vor einer erfolgreichen Änderung fest und verwirft den Wiederholen-Zweig. */
export function recordChange<T>(h: HistoryState<T>, before: T, label: string, options: RecordOptions = {}): HistoryState<T> {
  const now = options.now ?? Date.now();
  const limit = options.limit ?? DEFAULT_HISTORY_LIMIT;
  const key = options.coalesceKey;
  const base = key !== undefined ? { lastKey: key, lastAt: now } : {};
  if (key !== undefined && h.lastKey === key && h.lastAt !== undefined && now - h.lastAt < COALESCE_MS && h.past.length > 0) {
    return { past: h.past, future: [], ...base };
  }
  const past = [...h.past, { state: before, label }];
  return { past: past.length > limit ? past.slice(past.length - limit) : past, future: [], ...base };
}

export interface HistoryStep<T> {
  history: HistoryState<T>;
  /** Wiederherzustellender Zustand. */
  state: T;
  label: string;
}

/** Nimmt die letzte Änderung zurück; `current` wandert auf den Wiederholen-Stapel. */
export function undo<T>(h: HistoryState<T>, current: T): HistoryStep<T> | undefined {
  const entry = h.past[h.past.length - 1];
  if (!entry) return undefined;
  return {
    history: { past: h.past.slice(0, -1), future: [...h.future, { state: current, label: entry.label }] },
    state: entry.state,
    label: entry.label,
  };
}

export function redo<T>(h: HistoryState<T>, current: T): HistoryStep<T> | undefined {
  const entry = h.future[h.future.length - 1];
  if (!entry) return undefined;
  return {
    history: { past: [...h.past, { state: current, label: entry.label }], future: h.future.slice(0, -1) },
    state: entry.state,
    label: entry.label,
  };
}
