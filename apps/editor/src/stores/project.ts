import { computed, ref, shallowRef } from "vue";
import { applyCommand, createPresentation, type Command, type StartLayout } from "@pps/editor-core";
import { blockingDiagnostics, checkDesign, createNeutralDesignPack, warningDiagnostics } from "@pps/design";
import { createExampleDesignPack, createExamplePackAssets, createSampleProject } from "@pps/examples";
import { buildExport } from "@pps/export-html";
import { allAssetDescriptors, createId, describeImageAsset } from "@pps/model";
import type { AssetStore, DesignPack, Diagnostic, Id, PresentationDocument, Rect } from "@pps/model";
import { loadProject, saveProject } from "@pps/project-storage";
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
/** Ungespeicherte Änderungen seit dem letzten Speichern/Öffnen/Erstellen (es gibt noch keinen Autosave, P-03). */
const dirty = ref(false);

export interface DesignChoice {
  pack: DesignPack;
  assets: () => Map<string, Uint8Array>;
  /** `true` für „Ohne Designpaket“. */
  none?: boolean;
}
/**
 * Auswahl im Dialog „Neue Präsentation“: das fiktive Beispielpaket oder kein Paket.
 * Das Designpaket ist optional; ohne Paket greift das eingebaute neutrale Paket (Paketimport: CD-01 offen).
 */
const designChoices: DesignChoice[] = [
  { pack: createExampleDesignPack(), assets: createExamplePackAssets },
  { pack: createNeutralDesignPack(), assets: () => new Map(), none: true },
];
/** Ausgewähltes Element der aktuellen Szene (UI-Zustand, nicht Teil des Dokuments). */
const selectedElementId = ref<Id | undefined>(undefined);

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

export function useProject() {
  const diagnostics = computed(() => checkDesign(document.value));
  const selectedScene = computed(() => document.value.scenes.find((s) => s.id === selectedSceneId.value));

  function select(sceneId: Id | undefined): void {
    if (sceneId !== selectedSceneId.value) selectedElementId.value = undefined;
    selectedSceneId.value = sceneId;
  }

  function selectElement(id: Id | undefined): void {
    selectedElementId.value = id;
  }

  function dispatch(command: Command): boolean {
    const result = applyCommand(document.value, command);
    if (!result.ok) {
      sayDiagnostics("app.editRejected", result.diagnostics);
      rejectedEdits.value += 1;
      return false;
    }
    document.value = result.document;
    dirty.value = true;
    if (result.createdSceneId) select(result.createdSceneId);
    if (result.createdElementId) selectedElementId.value = result.createdElementId;
    if (selectedElementId.value && !document.value.scenes.some((sc) => sc.elements.some((e) => e.id === selectedElementId.value))) {
      selectedElementId.value = undefined;
    }
    exportOutcome.value = undefined;
    return true;
  }

  /** Fügt ein Text- oder Markdownelement in die gewählte Szene ein (E-01, E-02). */
  function addElement(kind: "text" | "markdown"): boolean {
    const scene = selectedScene.value;
    if (!scene) return false;
    return dispatch({ type: "AddElement", sceneId: scene.id, element: { kind } });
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
    if (!dispatch({ type: "AddAsset", asset })) return false;
    assets.value = new Map(assets.value).set(asset.id, bytes);
    const alt = asset.name.replace(/\.[^.]+$/, "");
    const rect = imageRect(document.value.size, await imageDimensions(bytes, asset.mime));
    return dispatch({ type: "AddElement", sceneId: scene.id, element: { kind: "image", assetId: asset.id, alt }, rect });
  }

  function loadSample(): void {
    const sample = createSampleProject();
    document.value = sample.document;
    assets.value = sample.assets;
    select(sample.document.scenes[0]?.id);
    exportOutcome.value = undefined;
    dirty.value = false;
  }

  /** Wechselt das Designpaket des Projekts ausdrücklich (CD-07); Paket-Assets werden mit ausgetauscht. */
  function changeDesign(index: number): boolean {
    const choice = designChoices[index];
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
    const choice = designChoices[input.designIndex];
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
    selectElement,
    addElement,
    addImageFile,
    messages,
    exportOutcome,
    rejectedEdits,
    dirty,
    designChoices,
    createNew,
    changeDesign,
    diagnostics,
    playerBundleAvailable: playerBundle.length > 0,
    select,
    dispatch,
    loadSample,
    saveArchive,
    openArchive,
    exportHtml,
    setMode(next: EditorMode): void {
      mode.value = next;
    },
  };
}
