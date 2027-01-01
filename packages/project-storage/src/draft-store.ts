import type { AssetStore, Diagnostic, PresentationDocument, Result } from "@pps/model";
import { loadProject, saveProject, type LoadedProject } from "./archive";

/**
 * Lokaler Entwurfsspeicher (Autosave, P-03, ADR-006). Ein Eintrag ist das vollständig serialisierte `.hpres`-Archiv:
 * Es wird beim Speichern mit denselben Prüfungen geschrieben wie ein Export und beim Wiederherstellen wie jede
 * externe Datei als unvertrauenswürdig geladen (Q-04, Q-05). Ein Schreibvorgang ersetzt den Eintrag atomar:
 * scheitert er, bleibt der zuletzt erfolgreiche Stand unverändert.
 */
export interface DraftRecord {
  /** Zeitpunkt des Speicherns (Millisekunden seit Epoche). */
  savedAt: number;
  title: string;
  bytes: Uint8Array;
}

export type DraftFailure = "unavailable" | "quota" | "failed";

export class DraftStoreError extends Error {
  constructor(readonly reason: DraftFailure, cause?: unknown) {
    super(reason, { cause });
  }
}

export interface DraftStore {
  load(): Promise<DraftRecord | undefined>;
  /** Ersetzt den aktuellen Entwurf atomar. */
  save(record: DraftRecord): Promise<void>;
  /** Legt einen nicht lesbaren Entwurf beiseite, damit er nicht überschrieben wird (ein Platz). */
  quarantine(record: DraftRecord): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = "pps-drafts";
const STORE = "drafts";
const CURRENT = "current";
const QUARANTINE = "quarantine";

function classify(error: unknown): DraftStoreError {
  if (error instanceof DraftStoreError) return error;
  const name = (error as { name?: string } | null)?.name;
  return new DraftStoreError(name === "QuotaExceededError" ? "quota" : "failed", error);
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB-Anfrage fehlgeschlagen"));
  });
}

/** Schließt eine Transaktion erst als Erfolg ab, wenn sie festgeschrieben ist (`complete`), nicht schon nach `put`. */
function committed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB-Transaktion fehlgeschlagen"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB-Transaktion abgebrochen"));
  });
}

/** IndexedDB ohne Fremdabhängigkeit; `factory` erlaubt Tests und Umgebungen ohne IndexedDB. */
export function createIndexedDbDraftStore(factory: IDBFactory | undefined = globalThis.indexedDB): DraftStore {
  let opened: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    if (!factory) return Promise.reject(new DraftStoreError("unavailable"));
    opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      let req: IDBOpenDBRequest;
      try {
        req = factory.open(DB_NAME, 1);
      } catch (e) {
        reject(new DraftStoreError("unavailable", e));
        return;
      }
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(new DraftStoreError("unavailable", req.error));
      req.onblocked = () => reject(new DraftStoreError("unavailable"));
    }).catch((e: unknown) => {
      opened = undefined;
      throw e;
    });
    return opened;
  }

  async function put(key: string, record: DraftRecord): Promise<void> {
    try {
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      const done = committed(tx);
      tx.objectStore(STORE).put(record, key);
      await done;
    } catch (e) {
      throw classify(e);
    }
  }

  return {
    async load() {
      try {
        const db = await open();
        const value: unknown = await request(db.transaction(STORE, "readonly").objectStore(STORE).get(CURRENT));
        return isDraftRecord(value) ? value : undefined;
      } catch (e) {
        throw classify(e);
      }
    },
    save: (record) => put(CURRENT, record),
    async quarantine(record) {
      await put(QUARANTINE, record);
      await this.clear();
    },
    async clear() {
      try {
        const db = await open();
        const tx = db.transaction(STORE, "readwrite");
        const done = committed(tx);
        tx.objectStore(STORE).delete(CURRENT);
        await done;
      } catch (e) {
        throw classify(e);
      }
    },
  };
}

function isDraftRecord(v: unknown): v is DraftRecord {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r["savedAt"] === "number" && typeof r["title"] === "string" && r["bytes"] instanceof Uint8Array;
}

/** In-Memory-Variante für Tests; optional mit einstellbarem Fehler beim Schreiben. */
export function createMemoryDraftStore(): DraftStore & { current?: DraftRecord; quarantined?: DraftRecord; failNextSave?: DraftFailure } {
  const store: DraftStore & { current?: DraftRecord; quarantined?: DraftRecord; failNextSave?: DraftFailure } = {
    load: () => Promise.resolve(store.current),
    save(record) {
      if (store.failNextSave) {
        const reason = store.failNextSave;
        delete store.failNextSave;
        return Promise.reject(new DraftStoreError(reason));
      }
      store.current = record;
      return Promise.resolve();
    },
    quarantine(record) {
      store.quarantined = record;
      delete store.current;
      return Promise.resolve();
    },
    clear() {
      delete store.current;
      return Promise.resolve();
    },
  };
  return store;
}

export interface DraftSaveResult {
  savedAt: number;
}

/** Serialisiert und speichert den Entwurf. Ein Fehler hinterlässt den bisherigen Entwurf unverändert. */
export async function saveDraft(
  store: DraftStore,
  document: PresentationDocument,
  assets: AssetStore,
  now: () => number = Date.now,
): Promise<Result<DraftSaveResult> | { ok: false; diagnostics: Diagnostic[]; reason: DraftFailure }> {
  const archive = await saveProject(document, assets);
  if (!archive.ok) return archive;
  const savedAt = now();
  try {
    await store.save({ savedAt, title: document.title, bytes: archive.value });
  } catch (e) {
    const reason = classify(e).reason;
    return { ok: false, diagnostics: [{ code: `draft.${reason}`, severity: "error", path: "$" }], reason };
  }
  return { ok: true, value: { savedAt }, diagnostics: [] };
}

export type RestoredDraft = { ok: true; project: LoadedProject; savedAt: number; title: string } | { ok: false; diagnostics: Diagnostic[]; reason?: DraftFailure };

/**
 * Lädt den letzten Entwurf. Kein Entwurf: `undefined`. Ist der Entwurf nicht lesbar (beschädigt, zu neu, ungültig),
 * wird er beiseitegelegt statt überschrieben und der Fehler gemeldet.
 */
export async function restoreDraft(store: DraftStore): Promise<RestoredDraft | undefined> {
  let record: DraftRecord | undefined;
  try {
    record = await store.load();
  } catch (e) {
    const reason = classify(e).reason;
    return { ok: false, diagnostics: [{ code: `draft.${reason}`, severity: "error", path: "$" }], reason };
  }
  if (!record) return undefined;
  const loaded = await loadProject(record.bytes);
  if (!loaded.ok) {
    try {
      await store.quarantine(record);
    } catch {
      // Beiseitelegen ist best effort; der Fehler des Entwurfs wird trotzdem gemeldet.
    }
    return { ok: false, diagnostics: loaded.diagnostics };
  }
  return { ok: true, project: loaded.value, savedAt: record.savedAt, title: record.title };
}
