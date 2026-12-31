/** Stabile Meldungsschlüssel des Players; erste Sprache Deutsch (AGENTS.md). */
const de = {
  "player.sections": "Abschnitte",
  "player.prev": "Zurück",
  "player.next": "Weiter",
  "player.fullscreen": "Vollbild",
  "player.fullscreenUnavailable": "Vollbild ist in diesem Browser nicht verfügbar.",
  "player.reduceMotion": "Bewegung reduzieren",
  "player.slideStatus": "Folie {index} von {total}",
  "player.sceneStatus": "Szene {index} von {total}",
  "player.progress": "Fortschritt",
  "player.boardStatus": "Punkt {index} von {total}: {label}",
  "player.boardFree": "Freie Ansicht (letzter Pfadpunkt: {index} von {total})",
  "player.boardOverview": "Übersicht",
  "player.boardReturn": "Zum Pfad",
  "player.boardZoomIn": "Vergrößern",
  "player.boardZoomOut": "Verkleinern",
  "player.boardLinear": "Lineare Ansicht",
  "player.boardSpatial": "Räumliche Ansicht",
  "player.boardControls": "Boardsteuerung",
  "player.boardRegion": "Board, Schwenken mit Pfeiltasten oder Ziehen, Zoom mit Plus und Minus",
  "player.linearRegion": "Lineare Leseansicht des Boards",
  "player.scrollRegion": "Scrollabschnitt",
  "player.stations": "Stationen",
  "player.boundaryNext": "Ende des Abschnitts. Erneut „Weiter“ wechselt zum nächsten Abschnitt.",
  "player.boundaryPrevious": "Anfang des Abschnitts. Erneut „Zurück“ wechselt zum vorherigen Abschnitt.",
  "player.endOfPresentation": "Ende der Präsentation.",
  "player.startOfPresentation": "Anfang der Präsentation.",
  "player.errorTitle": "Die Präsentation kann nicht gestartet werden.",
  "player.errorDetail": "Die eingebetteten Daten sind ungültig oder unvollständig.",
  "player.emptySection": "Dieser Abschnitt enthält keine Szenen.",
} as const;

export type MessageKey = keyof typeof de;

export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  return de[key].replace(/\{(\w+)\}/g, (_m, name: string) => String(params[name] ?? ""));
}
