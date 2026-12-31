import { computed, ref, shallowRef } from "vue";
import { applyCommand, createPresentation, type Command, type StartLayout } from "@pps/editor-core";
import { blockingDiagnostics, checkDesign, warningDiagnostics } from "@pps/design";
import { createExampleDesignPack, createExamplePackAssets, createSampleProject } from "@pps/examples";
import { buildExport } from "@pps/export-html";
import type { AssetStore, DesignPack, Diagnostic, Id, PresentationDocument } from "@pps/model";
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
const initial = createSampleProject();
const document = shallowRef<PresentationDocument>(initial.document);
const assets = shallowRef<AssetStore>(initial.assets);
const mode = ref<EditorMode>("edit");
const selection = ref<{ sectionId: Id; sceneId: Id | undefined }>({
  sectionId: initial.document.sections[0]?.id ?? "",
  sceneId: initial.document.scenes[0]?.id,
});
const messages = ref<Message[]>([]);
const exportOutcome = ref<ExportOutcome | undefined>(undefined);
/** Zählt abgelehnte Änderungen; die Eigenschaftsfelder werden dann neu aufgebaut und zeigen wieder den Dokumentwert. */
const rejectedEdits = ref(0);
/** Ungespeicherte Änderungen seit dem letzten Speichern/Öffnen/Erstellen (es gibt noch keinen Autosave, P-03). */
const dirty = ref(false);

export interface DesignChoice {
  pack: DesignPack;
  assets: () => Map<string, Uint8Array>;
}
/** Verfügbare Designpakete; bisher nur das fiktive Beispielpaket (Paketimport: CD-01 offen). */
const designChoices: DesignChoice[] = [{ pack: createExampleDesignPack(), assets: createExamplePackAssets }];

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
  const selectedSection = computed(() => document.value.sections.find((s) => s.id === selection.value.sectionId));
  const selectedScene = computed(() => document.value.scenes.find((s) => s.id === selection.value.sceneId));

  function select(sectionId: Id, sceneId: Id | undefined): void {
    selection.value = { sectionId, sceneId };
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
    if (result.createdSceneId) select(selection.value.sectionId, result.createdSceneId);
    exportOutcome.value = undefined;
    return true;
  }

  function loadSample(): void {
    const sample = createSampleProject();
    document.value = sample.document;
    assets.value = sample.assets;
    select(sample.document.sections[0]?.id ?? "", sample.document.scenes[0]?.id);
    exportOutcome.value = undefined;
    dirty.value = false;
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
    select("section-1", result.value.scenes[0]?.id);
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
    select(loaded.value.document.sections[0]?.id ?? "", loaded.value.document.scenes[0]?.id);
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
    selection,
    selectedSection,
    selectedScene,
    messages,
    exportOutcome,
    rejectedEdits,
    dirty,
    designChoices,
    createNew,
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
