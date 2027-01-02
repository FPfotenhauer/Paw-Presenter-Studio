import { computed, ref, shallowRef, watch } from "vue";
import { applyCommand, canRedo as histCanRedo, canUndo as histCanUndo, createPresentation, emptyHistory, recordChange, redo as histRedo, redoLabel as histRedoLabel, undo as histUndo, undoLabel as histUndoLabel, type Command, type HistoryState, type ElementAlign, type ElementOrderAction, type ShapeStyleDefaults, type StartLayout } from "@pps/editor-core";
import { blockingDiagnostics, checkDesign, createNeutralDesignPack, warningDiagnostics } from "@pps/design";
import { createExampleDesigns, createSampleProject } from "@pps/examples";
import { buildExport } from "@pps/export-html";
import { coalesceKey, historyLabelKey } from "../history-labels";
import { allAssetDescriptors, createId, describeImageAsset } from "@pps/model";
import type { AssetStore, DesignPack, Diagnostic, Id, PresentationDocument, Rect, ShapeKind } from "@pps/model";
import { createIndexedDbDraftStore, loadDesignPack, loadProject, restoreDraft, saveDesignPack, saveDraft, saveProject, type DraftFailure, type DraftStore } from "@pps/project-storage";
// Der Player wird vor dem Editor-Build/-Dev gebaut (`npm run build:player`) und als Text in den Export eingebettet.
import playerBundle from "../../../../packages/player/dist/player.iife.js?raw";
import { describeDiagnostic, t, type MessageKey } from "../i18n/de";

export type EditorMode = "edit" | "preview";
export interface Message {
  id: number;
  severity: "info" | "warning" | "error";
  text: string;
}
export interface ExportOutcome {
  blocking: Diagnostic[];
  warnings: Diagnostic[];
  awaitingConfirmation: boolean;
}

/**
 * UI-Adapter für das Dokument. Dokumentzustand (hier) und UI-Zustand (Auswahl, Modus, Meldungen)
 * werden getrennt gehalten; Änderungen am Dokument laufen ausschließlich über typisierte Commands.
 */
const initial = createPresentation({ id: "p-start", title: t("app.untitled"), start: "blank" });
if (!initial.ok) throw new Error("Die leere Startpräsentation ist ungültig.");
const document = shallowRef<PresentationDocument>(initial.value);
const assets = shallowRef<AssetStore>(new Map());
const mode = ref<EditorMode>("edit");
/** Gewählte Szene; `undefined` bedeutet: die Präsentation selbst ist gewählt (UI-Zustand, nicht im Dokument). */
const selectedSceneId = ref<Id | undefined>(initial.value.scenes[0]?.id);
const messages = ref<Message[]>([]);
const exportOutcome = ref<ExportOutcome | undefined>(undefined);
/** Zählt abgelehnte Änderungen; die Eigenschaftsfelder werden dann neu aufgebaut und zeigen wieder den Dokumentwert. */
const rejectedEdits = ref(0);
/** Änderungen seit dem letzten Speichern als Datei (`.hpres`) bzw. Öffnen/Erstellen; unabhängig vom lokalen Autosave. */
const dirty = ref(false);

export interface DesignChoice {
  pack: DesignPack;
  assets: () => Map<string, Uint8Array>;
  /** `true` für „Ohne Designpaket“. */
  none?: boolean;
  /** `true`, wenn das Paket aus einer `.hdesign`-Datei geladen wurde (nur für diese Sitzung, ADR-013). */
  imported?: boolean;
}
/**
 * Designpaket-Bibliothek: die mitgelieferten (fiktiven) Beispielpakete, nachgeladene Pakete aus `.hdesign`
 * und am Ende „Ohne Designpaket“ (neutrales Paket). Die Bibliothek liegt nur im Arbeitsspeicher; ein Projekt
 * trägt immer seine eigene Kopie als Snapshot (CD-07).
 */
const designLibrary = shallowRef<DesignChoice[]>([
  ...createExampleDesigns().map((d) => ({ pack: d.pack, assets: d.assets })),
  { pack: createNeutralDesignPack(), assets: () => new Map<string, Uint8Array>(), none: true },
]);
/** Index des zuletzt importierten Pakets (für Vorauswahl in Dialogen); UI-Zustand. */
const lastImportedDesign = ref<number | undefined>(undefined);

/** Ausgewähltes Element der aktuellen Szene (UI-Zustand, nicht Teil des Dokuments). */
/** Mehrfachauswahl von Elementen der gewählten Szene (Reihenfolge = Auswahlreihenfolge). */
const selectedElementIds = ref<Id[]>([]);

/** Zuletzt gewählter bzw. bearbeiteter Formstil; neue Formen übernehmen ihn (UI-Zustand, nicht im Dokument). */
const lastShapeStyle = ref<ShapeStyleDefaults | undefined>(undefined);

/** Rückgängig/Wiederholen (P-04): reiner Editor-Zustand, nicht Teil von Dokument, Archiv oder Player. */
interface Snapshot {
  document: PresentationDocument;
  assets: Map<string, Uint8Array>;
}
const history = shallowRef<HistoryState<Snapshot>>(emptyHistory());
/** Nur gesetzt, wenn genau ein Element gewählt ist (Einzelbearbeitung im Eigenschaften-Panel). */
const selectedElementId = computed<Id | undefined>(() => (selectedElementIds.value.length === 1 ? selectedElementIds.value[0] : undefined));

/**
 * Autosave (P-03, ADR-006): Der Entwurf wird kurz nach jeder Änderung lokal in IndexedDB gesichert.
 * Der Status ist immer sichtbar; ein Fehler wird nie als Erfolg gemeldet.
 */
export type AutosaveState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "saving" }
  | { status: "saved"; savedAt: number }
  | { status: "error"; reason: DraftFailure };
const autosave = ref<AutosaveState>({ status: "idle" });
const AUTOSAVE_DELAY_MS = 1500;
let draftStore: DraftStore | undefined;
let autosaveTimer: ReturnType<typeof setTimeout> | undefined;
let autosaveWriting = false;
let autosaveDirtyAgain = false;
let lastSaved: { document: PresentationDocument; assets: AssetStore } | undefined;
let autosaveStarted = false;
let autosaveFailing = false;

/** Zielgröße (logische Einheiten), in die neu platzierte Bilder passen. */
const IMAGE_BOX = { width: 1200, height: 720 } as const;

async function imageDimensions(bytes: Uint8Array, mime: string): Promise<{ width: number; height: number } | undefined> {
  try {
    const bitmap = await createImageBitmap(new Blob([bytes.slice().buffer], { type: mime }));
    const dims = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return dims.width > 0 && dims.height > 0 ? dims : undefined;
  } catch {
    return undefined;
  }
}

function imageRect(docSize: { width: number; height: number }, dims: { width: number; height: number } | undefined): Rect {
  const d = dims ?? { width: 4, height: 3 };
  const k = Math.min(IMAGE_BOX.width / d.width, IMAGE_BOX.height / d.height);
  const width = Math.max(40, Math.round(d.width * k));
  const height = Math.max(40, Math.round(d.height * k));
  return { x: Math.round((docSize.width - width) / 2), y: Math.round((docSize.height - height) / 2), width, height };
}

function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return `p-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
let messageCounter = 0;

function say(severity: Message["severity"], text: string): void {
  messageCounter += 1;
  messages.value = [{ id: messageCounter, severity, text }, ...messages.value].slice(0, 6);
}

function sayDiagnostics(key: MessageKey, diagnostics: Diagnostic[]): void {
  say("error", t(key));
  for (const d of diagnostics.slice(0, 5)) say(d.severity, describeDiagnostic(d));
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement("a");
  a.href = url;
  a.download = filename;
  window.document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function fileSlug(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9äöüß]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "praesentation";
}

export function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

export function useProject() {
  const diagnostics = computed(() => checkDesign(document.value));
  const selectedScene = computed(() => document.value.scenes.find((s) => s.id === selectedSceneId.value));

  function select(sceneId: Id | undefined): void {
    if (sceneId !== selectedSceneId.value) selectedElementIds.value = [];
    selectedSceneId.value = sceneId;
  }

  function selectElements(ids: Id[]): void {
    const next = [...new Set(ids)];
    const cur = selectedElementIds.value;
    if (next.length !== cur.length || next.some((id, i) => id !== cur[i])) selectedElementIds.value = next;
    rememberShapeStyle();
  }

  /** Merkt sich den Stil der zuletzt gewählten Form der Auswahl (auch nach Änderungen daran). */
  function rememberShapeStyle(): void {
    const scene = selectedScene.value;
    if (!scene) return;
    for (const id of [...selectedElementIds.value].reverse()) {
      const el = scene.elements.find((e) => e.id === id);
      if (el?.type !== "shape") continue;
      const line = el.shape === "line" || el.shape === "arrow";
      lastShapeStyle.value = {
        fillToken: line ? (lastShapeStyle.value?.fillToken ?? null) : (el.fillToken ?? null),
        strokeToken: el.strokeToken ?? null,
        strokeWidth: el.strokeWidth,
      };
      return;
    }
  }

  /** Zustand, den der Verlauf sichert: Dokument samt zugehöriger Medien. */
  function snapshot(): Snapshot {
    return { document: document.value, assets: assets.value };
  }

  /**
   * Führt einen Command aus und sichert den Zustand davor im Verlauf.
   * `baseline`/`label` erlauben, mehrere Commands (z. B. Medium + Element) als einen Schritt zu verbuchen.
   */
  function dispatch(command: Command, options: { record?: boolean; baseline?: Snapshot; label?: Parameters<typeof historyLabelKey>[0] } = {}): boolean {
    const before = options.baseline ?? snapshot();
    const result = applyCommand(document.value, command);
    if (!result.ok) {
      sayDiagnostics("app.editRejected", result.diagnostics);
      rejectedEdits.value += 1;
      return false;
    }
    if (result.document !== document.value && options.record !== false) {
      const key = coalesceKey(command);
      history.value = recordChange(history.value, before, options.label ?? command.type, key === undefined ? {} : { coalesceKey: key });
    }
    document.value = result.document;
    dirty.value = true;
    if (result.createdSceneId) select(result.createdSceneId);
    if (result.createdElementIds) selectedElementIds.value = result.createdElementIds;
    else if (result.createdElementId) selectedElementIds.value = [result.createdElementId];
    const existing = new Set(document.value.scenes.flatMap((sc) => sc.elements.map((e) => e.id)));
    if (selectedElementIds.value.some((id) => !existing.has(id))) selectedElementIds.value = selectedElementIds.value.filter((id) => existing.has(id));
    rememberShapeStyle();
    exportOutcome.value = undefined;
    return true;
  }

  function sceneOrder(): Id[] {
    const nav = document.value.navigation;
    return nav.mode === "board" ? nav.placements.map((pl) => pl.sceneId) : nav.instances.map((i) => i.sceneId);
  }

  /** Dupliziert die Szene direkt hinter dem Original und wählt die Kopie (dispatch wählt createdSceneId). */
  function duplicateScene(sceneId: Id): boolean {
    const title = document.value.scenes.find((sc) => sc.id === sceneId)?.title ?? "";
    return dispatch({ type: "DuplicateScene", sceneId, title: t("app.sceneCopyTitle", { title }) });
  }

  /** Löscht die Szene und wählt die Nachbarszene (sonst die Präsentation). */
  function deleteScene(sceneId: Id): boolean {
    const order = sceneOrder();
    const at = order.indexOf(sceneId);
    const neighbour = order[at + 1] ?? order[at - 1];
    if (!dispatch({ type: "DeleteScene", sceneId })) return false;
    if (selectedSceneId.value === sceneId || !document.value.scenes.some((sc) => sc.id === selectedSceneId.value)) select(neighbour);
    say("info", t("app.sceneDeleted"));
    return true;
  }

  function moveScene(sceneId: Id, toIndex: number): boolean {
    return dispatch({ type: "MoveScene", sceneId, toIndex });
  }

  function autosaveNeeded(): boolean {
    return !(lastSaved && lastSaved.document === document.value && lastSaved.assets === assets.value);
  }

  function scheduleAutosave(delay = AUTOSAVE_DELAY_MS): void {
    if (!draftStore || !autosaveNeeded()) return;
    if (autosave.value.status !== "saving") autosave.value = { status: "pending" };
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => void runAutosave(), delay);
  }

  async function runAutosave(): Promise<void> {
    clearTimeout(autosaveTimer);
    if (!draftStore || !autosaveNeeded()) return;
    if (autosaveWriting) {
      autosaveDirtyAgain = true;
      return;
    }
    autosaveWriting = true;
    autosave.value = { status: "saving" };
    const snapshotNow = { document: document.value, assets: assets.value };
    const result = await saveDraft(draftStore, snapshotNow.document, snapshotNow.assets);
    autosaveWriting = false;
    if (result.ok) {
      lastSaved = snapshotNow;
      autosaveFailing = false;
      autosave.value = { status: "saved", savedAt: result.value.savedAt };
    } else {
      const reason: DraftFailure = "reason" in result ? result.reason : "failed";
      autosave.value = { status: "error", reason };
      if (!autosaveFailing) say("error", t(`app.autosave.error.${reason}` as const));
      autosaveFailing = true;
    }
    if (autosaveDirtyAgain || (result.ok && autosaveNeeded())) {
      autosaveDirtyAgain = false;
      scheduleAutosave();
    }
  }

  /**
   * Startet den Autosave: stellt einen vorhandenen Entwurf wieder her (über den Import mit voller Validierung)
   * und beobachtet danach Dokument und Medien. Ohne IndexedDB bleibt der Status sichtbar auf „Fehler“.
   */
  async function startAutosave(store: DraftStore = createIndexedDbDraftStore()): Promise<void> {
    if (autosaveStarted) return;
    autosaveStarted = true;
    draftStore = store;
    const untouched = document.value;
    const restored = await restoreDraft(store);
    if (restored?.ok) {
      // Hat die Person schon gearbeitet, bevor der Speicher antwortete, gewinnt die aktuelle Arbeit.
      if (document.value === untouched) {
        document.value = restored.project.document;
        assets.value = restored.project.assets;
        history.value = emptyHistory();
        selectedElementIds.value = [];
        const nav = restored.project.document.navigation;
        selectedSceneId.value = nav.mode === "board" ? nav.placements[0]?.sceneId : nav.instances[0]?.sceneId;
        dirty.value = true;
        lastSaved = { document: document.value, assets: assets.value };
        autosave.value = { status: "saved", savedAt: restored.savedAt };
        say("info", t("app.autosave.restored", { title: restored.title, time: formatTime(restored.savedAt) }));
      }
    } else if (restored) {
      const reason = restored.reason;
      if (reason) autosave.value = { status: "error", reason };
      say("error", reason ? t(`app.autosave.error.${reason}` as const) : t("app.autosave.restoreFailed"));
    }
    watch([document, assets], () => scheduleAutosave());
    const flush = (): void => {
      if (globalThis.document.visibilityState === "hidden") void runAutosave();
    };
    globalThis.document.addEventListener("visibilitychange", flush);
    globalThis.addEventListener("pagehide", () => void runAutosave());
    if (autosaveNeeded() && dirty.value) scheduleAutosave();
  }

  /** Nach Undo/Redo: Auswahl auf vorhandene Szene/Elemente zurückführen. */
  function restore(state: Snapshot): void {
    document.value = state.document;
    assets.value = state.assets;
    dirty.value = true;
    exportOutcome.value = undefined;
    if (!state.document.scenes.some((sc) => sc.id === selectedSceneId.value)) {
      const nav = state.document.navigation;
      const first = nav.mode === "board" ? nav.placements[0]?.sceneId : nav.instances[0]?.sceneId;
      select(first);
    }
    const existing = new Set(state.document.scenes.flatMap((sc) => sc.elements.map((e) => e.id)));
    selectedElementIds.value = selectedElementIds.value.filter((id) => existing.has(id));
  }

  function undo(): boolean {
    const step = histUndo(history.value, snapshot());
    if (!step) return false;
    history.value = step.history;
    restore(step.state);
    say("info", t("app.undone", { label: t(historyLabelKey(step.label as Parameters<typeof historyLabelKey>[0])) }));
    return true;
  }

  function redo(): boolean {
    const step = histRedo(history.value, snapshot());
    if (!step) return false;
    history.value = step.history;
    restore(step.state);
    say("info", t("app.redone", { label: t(historyLabelKey(step.label as Parameters<typeof historyLabelKey>[0])) }));
    return true;
  }

  const canUndo = computed(() => histCanUndo(history.value));
  const canRedo = computed(() => histCanRedo(history.value));
  const undoName = computed(() => {
    const l = histUndoLabel(history.value);
    return l ? t(historyLabelKey(l as Parameters<typeof historyLabelKey>[0])) : undefined;
  });
  const redoName = computed(() => {
    const l = histRedoLabel(history.value);
    return l ? t(historyLabelKey(l as Parameters<typeof historyLabelKey>[0])) : undefined;
  });

  /** Fügt ein Text- oder Markdownelement in die gewählte Szene ein (E-01, E-02). */
  function addElement(kind: "text" | "markdown"): boolean {
    const scene = selectedScene.value;
    if (!scene) return false;
    return dispatch({ type: "AddElement", sceneId: scene.id, element: { kind } });
  }

  /** Aktionen auf der Elementauswahl (Anordnen, Ausrichten, Verteilen, Duplizieren, Löschen). */
  function onSelection(make: (sceneId: Id, elementIds: Id[]) => Command, min = 1): boolean {
    const scene = selectedScene.value;
    const ids = selectedElementIds.value;
    if (!scene || ids.length < min) return false;
    return dispatch(make(scene.id, [...ids]));
  }
  const reorderElements = (action: ElementOrderAction): boolean => onSelection((sceneId, elementIds) => ({ type: "ReorderElements", sceneId, elementIds, action }));
  const alignElements = (align: ElementAlign, relativeTo: "scene" | "selection"): boolean =>
    onSelection((sceneId, elementIds) => ({ type: "AlignElements", sceneId, elementIds, align, relativeTo }));
  const distributeElements = (axis: "horizontal" | "vertical"): boolean => onSelection((sceneId, elementIds) => ({ type: "DistributeElements", sceneId, elementIds, axis }), 3);
  const duplicateElements = (): boolean => onSelection((sceneId, elementIds) => ({ type: "DuplicateElements", sceneId, elementIds }));
  const groupElements = (): boolean => onSelection((sceneId, elementIds) => ({ type: "GroupElements", sceneId, elementIds }), 2);
  const ungroupElements = (): boolean => onSelection((sceneId, elementIds) => ({ type: "UngroupElements", sceneId, elementIds }));
  const deleteElements = (): boolean => onSelection((sceneId, elementIds) => ({ type: "RemoveElements", sceneId, elementIds }));

  /** Fügt eine Grundform in die gewählte Szene ein. */
  function addShape(shape: ShapeKind): boolean {
    const scene = selectedScene.value;
    if (!scene) return false;
    return dispatch({ type: "AddElement", sceneId: scene.id, element: { kind: "shape", shape, ...(lastShapeStyle.value ? { style: lastShapeStyle.value } : {}) } });
  }

  /** Importiert eine Bilddatei (nur Raster, Signaturprüfung) und platziert sie in der gewählten Szene (E-06). */
  async function addImageFile(file: File): Promise<boolean> {
    const scene = selectedScene.value;
    if (!scene) return false;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const taken = new Set(allAssetDescriptors(document.value).map((a) => a.id));
    const described = await describeImageAsset(createId("asset", taken), file.name, bytes);
    if (!described.ok) {
      sayDiagnostics("app.imageRejected", described.diagnostics);
      return false;
    }
    const asset = described.value;
    const baseline = snapshot();
    if (!dispatch({ type: "AddAsset", asset }, { record: false })) return false;
    assets.value = new Map(assets.value).set(asset.id, bytes);
    const alt = asset.name.replace(/\.[^.]+$/, "");
    const rect = imageRect(document.value.size, await imageDimensions(bytes, asset.mime));
    const added = dispatch({ type: "AddElement", sceneId: scene.id, element: { kind: "image", assetId: asset.id, alt }, rect }, { baseline, label: "AddImage" });
    if (!added) {
      // Element abgelehnt: das bereits eingetragene Medium wieder zurücknehmen
      document.value = baseline.document;
      assets.value = baseline.assets;
    }
    return added;
  }

  function loadSample(): void {
    const sample = createSampleProject();
    document.value = sample.document;
    assets.value = sample.assets;
    select(sample.document.scenes[0]?.id);
    exportOutcome.value = undefined;
    dirty.value = false;
    history.value = emptyHistory();
  }

  /** Lädt ein Designpaket aus `.hdesign` in die Bibliothek; erst nach vollständiger Prüfung (CD-01, Q-05). */
  async function importDesignPack(file: File): Promise<boolean> {
    let loaded;
    try {
      loaded = await loadDesignPack(new Uint8Array(await file.arrayBuffer()));
    } catch {
      say("error", t("app.designImportFailed"));
      return false;
    }
    if (!loaded.ok) {
      sayDiagnostics("app.designImportFailed", loaded.diagnostics);
      return false;
    }
    const { pack, assets: packAssets } = loaded.value;
    const entry: DesignChoice = { pack, assets: () => new Map(packAssets), imported: true };
    const list = [...designLibrary.value];
    const same = list.findIndex((d) => d.pack.id === pack.id && d.pack.version === pack.version);
    let index: number;
    if (same >= 0) {
      list[same] = entry;
      index = same;
    } else {
      index = list.findIndex((d) => d.none);
      if (index < 0) index = list.length;
      list.splice(index, 0, entry);
    }
    designLibrary.value = list;
    lastImportedDesign.value = index;
    say("info", t(same >= 0 ? "app.designReplaced" : "app.designImported", { name: pack.name, version: pack.version }));
    return true;
  }

  async function downloadDesign(pack: DesignPack, packAssets: Map<string, Uint8Array>): Promise<void> {
    const saved = await saveDesignPack(pack, packAssets);
    if (!saved.ok) return sayDiagnostics("app.designExportFailed", saved.diagnostics);
    download(new Blob([saved.value.slice().buffer], { type: "application/zip" }), `${fileSlug(pack.id)}-${pack.version}.hdesign`);
    say("info", t("app.designExported", { name: pack.name, version: pack.version }));
  }

  /** Exportiert ein Paket der Bibliothek als `.hdesign`. */
  async function exportLibraryDesign(index: number): Promise<void> {
    const choice = designLibrary.value[index];
    if (choice) await downloadDesign(choice.pack, choice.assets());
  }

  /** Exportiert den Design-Snapshot des aktuellen Projekts samt Medien als `.hdesign` (z. B. zum Weitergeben). */
  async function exportProjectDesign(): Promise<void> {
    const pack = document.value.designSnapshot.pack;
    const packAssets = new Map<string, Uint8Array>();
    for (const a of pack.assets) {
      const bytes = assets.value.get(a.id);
      if (bytes) packAssets.set(a.id, bytes);
    }
    await downloadDesign(pack, packAssets);
  }

  /** Wechselt das Designpaket des Projekts ausdrücklich (CD-07); Paket-Assets werden mit ausgetauscht. */
  function changeDesign(index: number): boolean {
    const choice = designLibrary.value[index];
    if (!choice) return false;
    const oldAssets = assets.value;
    if (!dispatch({ type: "ChangeDesignPack", pack: choice.pack })) return false;
    const next = new Map<string, Uint8Array>();
    for (const a of document.value.assets) {
      const bytes = oldAssets.get(a.id);
      if (bytes) next.set(a.id, bytes);
    }
    for (const [id, bytes] of choice.assets()) next.set(id, bytes);
    assets.value = next;
    say("info", t("app.designChanged", { name: choice.pack.name }));
    return true;
  }

  /** Legt ein neues Projekt aus Titel, Designpaket und Startfolie an (P-01). Gibt `true` bei Erfolg zurück. */
  function createNew(input: { title: string; description: string; start: StartLayout; designIndex: number }): boolean {
    const choice = designLibrary.value[input.designIndex];
    if (!choice) return false;
    const result = createPresentation({ id: randomId(), title: input.title, description: input.description, start: input.start, pack: choice.pack });
    if (!result.ok) {
      sayDiagnostics("app.newFailed", result.diagnostics);
      return false;
    }
    document.value = result.value;
    assets.value = choice.assets();
    select(result.value.scenes[0]?.id);
    exportOutcome.value = undefined;
    mode.value = "edit";
    dirty.value = false;
    history.value = emptyHistory();
    say("info", t("app.newDone", { title: result.value.title }));
    return true;
  }

  async function saveArchive(): Promise<void> {
    const result = await saveProject(document.value, assets.value);
    if (!result.ok) return sayDiagnostics("app.saveFailed", result.diagnostics);
    const bytes = result.value;
    download(new Blob([bytes.slice().buffer], { type: "application/zip" }), `${fileSlug(document.value.title)}.hpres`);
    dirty.value = false;
    say("info", t("app.saved", { size: Math.ceil(bytes.byteLength / 1024) }));
  }

  /** Lädt zuerst in ein temporäres Ergebnis; das aktuelle Projekt wird nur bei Erfolg ersetzt (P-05). */
  async function openArchive(file: File): Promise<void> {
    let loaded;
    try {
      loaded = await loadProject(new Uint8Array(await file.arrayBuffer()));
    } catch {
      say("error", t("app.loadFailed"));
      return;
    }
    if (!loaded.ok) return sayDiagnostics("app.loadFailed", loaded.diagnostics);
    document.value = loaded.value.document;
    assets.value = loaded.value.assets;
    select(loaded.value.document.scenes[0]?.id);
    exportOutcome.value = undefined;
    dirty.value = false;
    history.value = emptyHistory();
    say("info", t("app.loaded"));
  }

  async function exportHtml(confirmWarnings = false): Promise<void> {
    const result = await buildExport(document.value, assets.value, playerBundle);
    if (!result.ok) {
      exportOutcome.value = { blocking: blockingDiagnostics(result.diagnostics), warnings: warningDiagnostics(result.diagnostics), awaitingConfirmation: false };
      return;
    }
    const warnings = result.value.report.warnings;
    if (warnings.length > 0 && !confirmWarnings) {
      exportOutcome.value = { blocking: [], warnings, awaitingConfirmation: true };
      return;
    }
    exportOutcome.value = undefined;
    download(new Blob([result.value.html], { type: "text/html" }), `${fileSlug(document.value.title)}.html`);
    say("info", t("app.exportDone", { size: Math.ceil(result.value.report.sizeBytes / 1024), assets: result.value.report.assetCount }));
  }

  return {
    document,
    assets,
    mode,
    selectedSceneId,
    selectedScene,
    selectedElementId,
    selectedElementIds,
    selectElements,
    addElement,
    addShape,
    reorderElements,
    alignElements,
    distributeElements,
    duplicateElements,
    deleteElements,
    groupElements,
    ungroupElements,
    addImageFile,
    messages,
    exportOutcome,
    rejectedEdits,
    dirty,
    designLibrary,
    lastImportedDesign,
    importDesignPack,
    exportLibraryDesign,
    exportProjectDesign,
    createNew,
    changeDesign,
    diagnostics,
    playerBundleAvailable: playerBundle.length > 0,
    select,
    dispatch,
    autosave,
    startAutosave,
    undo,
    redo,
    canUndo,
    canRedo,
    undoName,
    redoName,
    duplicateScene,
    deleteScene,
    moveScene,
    loadSample,
    saveArchive,
    openArchive,
    exportHtml,
    setMode(next: EditorMode): void {
      mode.value = next;
    },
  };
}
