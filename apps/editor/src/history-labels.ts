import type { Command } from "@pps/editor-core";
import type { MessageKey } from "./i18n/de";

/** Anzeigename einer Änderung im Verlauf („Rückgängig: …“); erzwingt per Typ einen Eintrag je Command. */
const LABELS: Record<Command["type"] | "AddImage", MessageKey> = {
  AddScene: "history.AddScene",
  SetSceneTitle: "history.SetSceneTitle",
  DuplicateScene: "history.DuplicateScene",
  DeleteScene: "history.DeleteScene",
  MoveScene: "history.MoveScene",
  SetPresentationTitle: "history.SetPresentationTitle",
  SetPresentationBackground: "history.SetPresentationBackground",
  SetNavigationMode: "history.SetNavigationMode",
  SetPresentationSize: "history.SetPresentationSize",
  ChangeDesignPack: "history.ChangeDesignPack",
  SetSceneBackground: "history.SetSceneBackground",
  SetSceneBackdrop: "history.SetBackdrop",
  SetPresentationBackdrop: "history.SetBackdrop",
  SetNavigationBackdrop: "history.SetBackdrop",
  SetElementText: "history.SetElementText",
  AddAsset: "history.AddAsset",
  AddElement: "history.AddElement",
  SetElementRect: "history.SetElementRect",
  SetElementTextRole: "history.SetElementTextRole",
  SetImageProps: "history.SetImageProps",
  SetShapeProps: "history.SetShapeProps",
  RemoveElement: "history.RemoveElement",
  SetElementRects: "history.SetElementRects",
  SetElementsStyle: "history.SetElementsStyle",
  GroupElements: "history.GroupElements",
  UngroupElements: "history.UngroupElements",
  RemoveElements: "history.RemoveElements",
  DuplicateElements: "history.DuplicateElements",
  ReorderElements: "history.ReorderElements",
  AlignElements: "history.AlignElements",
  DistributeElements: "history.DistributeElements",
  UpdateTimelineStation: "history.UpdateTimelineStation",
  MoveTimelineStation: "history.MoveTimelineStation",
  RemoveTimelineStation: "history.RemoveTimelineStation",
  MoveBoardPlacement: "history.MoveBoardPlacement",
  SetBoardPlacementScale: "history.SetBoardPlacementScale",
  UpdateFocusPoint: "history.UpdateFocusPoint",
  AddImage: "history.AddImage",
};

export const historyLabelKey = (type: keyof typeof LABELS): MessageKey => LABELS[type];

/** Schnelle Folgeänderungen desselben Ziels (Pfeiltasten, Ziehen, Zahlenfelder) ergeben einen Verlaufsschritt. */
export function coalesceKey(command: Command): string | undefined {
  switch (command.type) {
    case "SetElementRect":
      return `rect:${command.sceneId}:${command.elementId}`;
    case "SetElementRects":
      return `rects:${command.sceneId}:${command.rects.map((r) => r.elementId).join(",")}`;
    case "SetSceneBackdrop":
      return `backdrop:${command.sceneId}`;
    case "SetPresentationBackdrop":
    case "SetNavigationBackdrop":
      return command.type;
    case "MoveBoardPlacement":
    case "SetBoardPlacementScale":
      return `${command.type}:${command.placementId}`;
    default:
      return undefined;
  }
}
