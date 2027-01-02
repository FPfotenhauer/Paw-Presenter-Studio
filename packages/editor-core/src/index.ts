export { applyCommand, type Command, type CommandResult, type ElementAlign, type ElementStylePatch, type ElementOrderAction, type ShapeStyleDefaults } from "./commands";
export { createPresentation, DEFAULT_SCENE_SIZE, type NewPresentationOptions, type StartLayout } from "./create";
export {
  COALESCE_MS,
  DEFAULT_HISTORY_LIMIT,
  canRedo,
  canUndo,
  emptyHistory,
  recordChange,
  redo,
  redoLabel,
  undo,
  undoLabel,
  type HistoryState,
  type HistoryStep,
} from "./history";
