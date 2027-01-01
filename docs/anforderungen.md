# Anforderungen – Paw-Presenter-Studio

| Merkmal | Wert |
|---|---|
| Version | 0.1 – Entwurf |
| Stand | 31.12.2026 |
| Zielplattform | Moderne Desktop-Browser |
| Produktform | Statische Webanwendung und eigenständige HTML-Präsentationen |
| Architekturbezug | [arc42-Dokumentation](arc42/arc42.md) |

## 1. Zielsetzung

Paw-Presenter-Studio soll Präsentationen ermöglichen, die sich sowohl klassisch vorführen als auch wie eine Webseite erkunden lassen. Im Zentrum stehen eine eigenständige HTML-Ausgabe, eine visuelle, niedrigschwellige Autorenoberfläche und die Wiederverwendung institutioneller Gestaltungsvorgaben.

Die Anwendung soll kein Nachbau eines bestehenden Präsentationsprogramms sein. Sie nutzt die Möglichkeiten des Webs: frei angeordnete Flächen, vertikale und horizontale Erzählstrukturen, zeitliche Zusammenhänge und perspektivische Wechsel durch Schwenken und Zoomen.

### 1.1 Zielgruppen

| Zielgruppe | Bedarf |
|---|---|
| Lehrkräfte, Verwaltung, Referenten | Ohne Programmierkenntnisse hochwertige Präsentationen erstellen und offline zeigen |
| Institutionen, Behörden, Unternehmen | Einheitliches Corporate Design in vielen Präsentationen nutzen |
| Softwareentwickler und technisch versierte Autoren | Markdown, Code, strukturierte Inhalte und später Diagramme einsetzen |
| Publikum und selbstständig Lernende | Präsentationen intuitiv mit Tastatur, Maus oder Touch erkunden |
| Betreuer von Designpaketen | Wiederverwendbare Gestaltungsvorgaben definieren, aktualisieren und verteilen |

### 1.2 Produktprinzipien

1. **Browser first:** HTML ist das Zielformat; kein Viewer oder Office-Paket erforderlich.
2. **Offline first für Inhalte:** Fertig exportierte Präsentationen funktionieren ohne CDN, Webserver oder Login.
3. **Hybrid:** Visuelle Bearbeitung ist Standard; Markdown ist eine alternative Inhaltseingabe, kein zweiter, inkompatibler Projekttyp.
4. **Gestaltung und Navigation entkoppeln:** Derselbe Szeneninhalt kann in unterschiedlichen räumlichen und linearen Kontexten präsentiert werden.
5. **Corporate Design by design:** Gestaltungsvorgaben werden strukturiert gespeichert, nicht nur durch kopierte Musterfolien oder freie CSS-Dateien.
6. **Datensouveränität:** Projekte und lokale Medien bleiben standardmäßig im Browser bzw. in vom Nutzer heruntergeladenen Dateien.
7. **Editor und Wiedergabe getrennt:** Die exportierte HTML-Datei enthält keine Editor-Funktionalität und ist nicht das primäre bearbeitbare Projektformat.
8. **Barrierearme Navigation:** Keine zwingende Abhängigkeit von Drag-and-drop, Maus, Scrollgesten, Farbe oder Animation allein.

## 2. Begriffe und Navigationskonzept

| Begriff | Bedeutung |
|---|---|
| Präsentation | Dokument mit Metadaten, Designreferenz, Szenen, Navigation, Medien und optionalen Navigationspfaden |
| Szene | Wiederverwendbare Inhaltseinheit, z. B. Titelfläche, Grafik, Kapitelbeginn oder Folie |
| Element | Bearbeitbarer Inhalt innerhalb einer Szene (Text, Markdown, Bild, Form usw.) |
| Navigation | Wie die Szenen der Präsentation durchlaufen werden: Folien, Scroll (mit optionaler Timeline) oder Board (mit Kamerapfad). Jede Präsentation hat **genau eine** Navigation mit beliebig vielen Szenen, der Modus ist wählbar (ADR-012). Der frühere Begriff „Abschnitt“ entfällt |
| Folienmodus | Diskreter Wechsel zwischen Szenen |
| Scrollmodus | Kontinuierliches Scrollen durch geordnete Szenen, vertikal (MVP) oder horizontal (Ausbaustufe) |
| Boardmodus | Räumliche Anordnung von Szenen; der Viewport wird geschwenkt und gezoomt |
| Kameraposition / Fokuspunkt | Gespeicherter Ausschnitt des Boards, optional mit Zoom und einem Titel |
| Pfad | Geordnete Folge von Szenen bzw. Kamerapositionen innerhalb der Navigation |
| Timeline | Inhaltliche und visuelle Anordnung von Stationen in zeitlicher oder definierter Reihenfolge; kein eigener technischer Player |
| Designpaket | Importierbare, versionierte Zusammenstellung von Design-Tokens, Layoutvorlagen, Markenmedien und Regeln |
| Design-Snapshot | Im Projekt eingebettete, fixierte Fassung der verwendeten Gestaltungsvorgaben |

### 2.1 Navigation als zusammenhängende Präsentation

Eine Präsentation hat **genau eine Navigation** mit beliebig vielen Szenen; deren Modus (Folien, Scroll oder Board) ist wählbar und lässt sich wechseln, ohne Szenen zu verlieren. Gemischte Abläufe aus mehreren Teilen mit unterschiedlichen Modi (früher: Folien → Scroll → Board → Folie) gehören damit nicht mehr zum MVP; die Entscheidung des Projektverantwortlichen ist in ADR-012 festgehalten und kann später zurückgenommen werden.

Der Präsentator kann das Board frei verschieben und zoomen oder einem definierten Pfad folgen. Nach einer freien Erkundung kann er zur letzten geführten Position zurückkehren. Interne Sprungziele sind optional. Die Modi dürfen keine voneinander getrennten, nur per Export kombinierbaren Anwendungen sein.

Eine Timeline kann etwa Ereignisse untereinander im Scrollmodus oder als Stationen auf einem horizontal angelegten Board zeigen. Die Reihenfolge der Stationen ist explizit gespeichert und muss nicht aus geometrischen Positionen oder Datumswerten erraten werden.

### 2.2 Zusammenspiel der Eingaben

- Klassische Tastatursteuerung: Weiter/Zurück, Anfang/Ende der Präsentation.
- Der Scrollmodus nutzt natives Browserscrollen; kein globales Abfangen des Mausrads zur Umwandlung in Folienwechsel.
- Board: Ziehen auf freier Fläche schwenkt die Ansicht, explizite Zoomsteuerung sowie optional Mausrad-/Pinch-Zoom in der Boardfläche.
- Das Board hat eine klar erkennbare Steuerung zum Verlassen des Boards (Übersicht, lineare Ansicht); Scrollen bis zum Rand darf nicht die einzige Möglichkeit sein.
- Elemente mit eigener Interaktion, z. B. Links oder Eingabefelder, erhalten ihre Eingaben vor allgemeinen Navigationsevents.
- Eine reduzierte Animationsoption sorgt für direkte bzw. stark verkürzte Übergänge.

## 3. Abgrenzung und Prioritäten

**M = Muss im MVP**, **S = Soll nach Stabilisierung des MVP**, **K = Kann in späteren Ausbaustufen**. Das MVP darf in kleine vertikale Teilabschnitte implementiert werden, gilt aber erst bei Erfüllung aller M-Anforderungen als abgeschlossen.

### 3.1 Im MVP enthalten

- Lokaler Einzelplatzeditor ohne Backend.
- Szeneneditor mit Text, Markdown, Bildern und einfachen Formen.
- Folien-, vertikaler Scroll- und Boardmodus einschließlich geführtem Boardpfad; je Präsentation eine Navigation mit wählbarem Modus (ADR-012, keine Mischpräsentationen im MVP).
- Einfache Timeline-Vorlage mit editierbaren Stationen.
- Importierbare, versionierte Corporate-Design-Pakete mit verpflichtenden Regeln und wiederverwendbaren Layoutvorlagen.
- Projekt speichern/öffnen, automatischer lokaler Entwurf, Undo/Redo, Präsentationsvorschau und eigenständiger HTML-Export.

### 3.2 Nicht im MVP

- Kollaboratives gleichzeitiges Bearbeiten, Cloud-Speicher, Rollenverwaltung.
- Import oder Export von PPTX und vollständige Reproduktion fremder Folienformate.
- Beliebiges JavaScript oder beliebiges HTML/CSS von Autoren im selben Ausführungskontext.
- Vollständige Video-/Audio-Verarbeitung, komplexe Animationstimeline, KI-Generierung.
- Live-REST-Daten, interaktive Webanwendungen und externe Einbettungen.
- Mobile Bearbeitung mit vollständigem Funktionsumfang; mobile Wiedergabe ist dagegen erforderlich.
- Vollständiger Satz institutioneller Designrichtlinien eines konkreten Auftraggebers.
- Verbindliche Lizenzentscheidung, bis sie vom Projektverantwortlichen getroffen wurde. *(Inzwischen getroffen: BSD-3-Clause, siehe [ADR-009](adr/ADR-009-lizenz.md).)*

## 4. Funktionale Anforderungen

ID und Priorität sind stabil. Der Text beschreibt das zu erreichende Verhalten; Umsetzungsvorschläge stehen in der Architektur. Akzeptanzkriterien sind überprüfbare Mindestbeispiele, keine vollständige Testspezifikation.

### 4.1 Projektverwaltung und Speicherung

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| P-01 | M | Neues Projekt aus leerer Präsentation oder Vorlage erstellen; Titel, Beschreibung und Standard-Szenenformat festlegen | Titel, 16:9-Format und ausgewählte Vorlage werden gespeichert und beim Öffnen wiederhergestellt |
| P-02 | M | Projektdatei mit versioniertem Manifest und benötigten lokalen Medien herunterladen und wieder öffnen | Export/Import eines Projekts mit Foto und Logo erhält alle Inhalte ohne externe Dateien |
| P-03 | M | Entwurf automatisch lokal speichern; Zustand und Speicherfehler anzeigen | Browser-Reload stellt den letzten erfolgreich gespeicherten Stand wieder her; ein Speicherfehler wird nicht als Erfolg gemeldet |
| P-04 | M | Undo/Redo für Autorenaktionen einschließlich Szenen-, Board- und Designänderungen | Verschieben, Löschen und Rückgängig/Wiederholen führen zu konsistentem Dokumentzustand |
| P-05 | M | Unbekannte oder nicht unterstützte Dateiformate und ungültige Daten kontrolliert ablehnen; Import erst nach Validierung anwenden | Bisheriges geöffnetes Projekt bleibt bei fehlerhaftem Import unverändert |
| P-06 | S | Projekt duplizieren, lokal organisieren, Wiederherstellung älterer Sicherungen anbieten | Kopie hat eigene ID und kann unabhängig bearbeitet werden |
| P-07 | K | Austausch mit Git-freundlicher entpackter JSON-/Medienstruktur und später optionalem Synchronisierungsdienst | Reproduzierbare Dateistruktur und Konfliktstrategie sind dokumentiert |

### 4.2 Visuelle und hybride Bearbeitung

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| E-01 | M | Szenen anlegen, duplizieren, löschen, umbenennen und in der Navigation sortieren | Szenenübersicht und Vorschau zeigen dieselbe Reihenfolge |
| E-02 | M | Text, Überschriften, Bilder und einfache Formen über die Oberfläche einfügen | Elemente erscheinen ohne das Schreiben von Code auf der Szene |
| E-03 | M | Elemente auswählen, verschieben, skalieren, ausrichten und in Ebenen sortieren | Ein per Drag-and-drop und anschließend per X/Y-Feldern bewegtes Element besitzt die erwartete Position |
| E-04 | M | Formatierung über Eigenschaften, Design-Tokens und zulässige lokale Stile ändern | Textgröße, Rolle und Farbe wirken im Editor und Export gleich |
| E-05 | M | Markdown als eigenes Element mit Quelltextbearbeitung und sicherer Vorschau unterstützen | Überschriften, Listen, Links und Codeblöcke werden in Vorschau und Export konsistent dargestellt; rohe Skripte laufen nicht |
| E-06 | M | SVG/HTML nicht als frei ausführbaren Quellcode importieren; gebräuchliche Rasterbilder lokal einbetten, zugängliche Beschreibung erfassen | Ein Bild mit Alt-Text ist offline sichtbar; nicht unterstütztes aktives Format wird nachvollziehbar abgelehnt |
| E-07 | M | Tastaturzugängliche Alternative zu Drag-and-drop und Größenänderungen bereitstellen | Ein Element kann ohne Maus ausgewählt, positioniert und gelöscht werden |
| E-08 | M | Szene in logischen Einheiten unabhängig von Editor-Zoom und Monitorauflösung speichern | Wechsel der Fenstergröße verändert nicht die gespeicherten Elementkoordinaten |
| E-09 | S | Rich-Text, Tabellen, Diagramme, Mermaid, sichere SVG-Bilder, gruppierte Elemente, Raster und Fanglinien erweitern | Jedes neue Element ist serialisierbar, sicher validierbar und im Export reproduzierbar |
| E-10 | K | Deklarative interaktive Inhalte und isolierte HTML-Komponenten unterstützen | Fremdcode bleibt isoliert; Netzwerkabhängigkeit und Exportverhalten sind explizit erkennbar |

### 4.3 Navigation und klassische Folien

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| N-01 | M | Den Navigationsmodus der Präsentation wählen und wechseln | Folien-, Scroll- und Boardmodus sind wählbar; beim Wechsel bleiben alle Szenen in Reihenfolge erhalten |
| N-02 | M | Klassische Szenen mit Vor/Zurück, Vollbildoption und Positionsanzeige abspielen | Navigation ist per Tastatur und sichtbarer Steuerung möglich; Ende der Präsentation wird klar gemeldet |
| N-03 | K | Zwischen mehreren Teilen mit eigenem Modus wechseln (entfällt im MVP, ADR-012) | – |
| N-04 | K | Zum zuletzt besuchten Zustand eines Teils zurückkehren; beim ersten Besuch dessen Startzustand verwenden | Beim Zurückwechseln wird die gespeicherte Scrollposition bzw. Boardkamera wiederhergestellt |
| N-05 | M | Einfache diskrete Übergänge ohne Animation oder mit Überblendung anbieten | Bei reduzierter Bewegung erfolgt der Übergang ohne sichtbare Kamerafahrt oder Überblendung |
| N-06 | S | Sprungmarken, Inhaltsübersicht und Präsentatoransicht mit Notizen ergänzen | Sprungziel ist stabil über Szenen-ID adressierbar |
| N-07 | K | Optionale nichtlineare Pfade und bedingte Verzweigungen | Navigation validiert alle Ziele und bietet einen Rückweg |

### 4.4 Scroll und Timeline

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| S-01 | M | Die Szenen in Reihenfolge kontinuierlich vertikal darstellen | Nutzer kann mit Mausrad, Touch, Tastatur und Scrollleiste durch alle Szenen scrollen |
| S-02 | M | Sichtbare Szenen und Fortschritt bestimmen; Szenen gezielt anspringen | „Weiter“ bewegt zur nächsten Szene, auch wenn zwischen Szenen gestoppt wurde |
| S-03 | M | Szenen ohne erzwungenes Scroll-Snapping darstellen; optionalen Snap am Szenenanfang als spätere Erweiterung zulassen | Zwischen zwei Szenen kann angehalten werden, ohne dass der Player zwangsweise weiterschaltet |
| S-04 | M | Timeline-Vorlage mit frei editierbaren Stationen, Labels und optionalen Datumswerten bereitstellen | Mindestens vier Ereignisse lassen sich anlegen, umsortieren und in der richtigen Reihenfolge präsentieren |
| S-05 | M | Zoom-/Schriftvergrößerung und unterschiedliche Viewportgrößen berücksichtigen | Die Präsentation bleibt scrollbar, Steuerung bleibt erreichbar und Inhalte werden nicht unbemerkt abgeschnitten |
| S-06 | S | Horizontalen Scrollmodus sowie optionale Sticky-Kompositionen und scrollabhängige Animationen anbieten | Inhalte bleiben auch bei deaktivierter Animation vollständig zugänglich; natives Scrollen bleibt möglich |
| S-07 | K | Komplexe Scrollytelling-Effekte, Parallax, frei definierbare Animationskurven und Zeitleistenachsen | Übergänge sind deklarativ gespeichert und deterministisch testbar |

### 4.5 Board und räumliche Navigation

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| B-01 | M | Szenen frei auf einer zweidimensionalen Arbeitsfläche positionieren | Zwei benachbarte Szenen und eine weiter entfernte Szene können unabhängig verschoben werden |
| B-02 | M | Board im Präsentationsmodus frei schwenken und zoomen | Ziehen auf freier Fläche ändert nur die Kamera; der Dokumentinhalt wird nicht verschoben |
| B-03 | M | Übersicht/Fit-to-content und steuerbare Zoomgrenzen bereitstellen | Von einem beliebigen zulässigen Zoom kann zur Gesamtübersicht zurückgekehrt werden |
| B-04 | M | Kamerapositionen aus der aktuellen Ansicht speichern, benennen, sortieren und als Pfad präsentieren | Drei Blickpunkte werden per Weiter/Zurück in definierter Reihenfolge aufgerufen |
| B-05 | M | Geführte Präsentation und freie Exploration kombinieren; zuletzt erreichten Pfadpunkt bewusst wieder aufrufen | Nach manuellem Pan/Zoom führt „Zum Pfad“ an die vorherige geführte Position zurück |
| B-06 | M | Tastatursteuerung für Kamerabewegung, Zoom, Pfad und Navigationsmodus; Touch-Wiedergabe | Board ist ohne Maus und bei reduzierter Bewegung bedienbar |
| B-07 | M | Szenenpositionen auch im Board-Editor über Zahlenfelder verändern können | Autor kann Boardplatzierung ohne Ziehen ändern; Undo/Redo erhält die Position |
| B-08 | S | Verbindungslinien, Gruppen, Mini-Map, automatische Pfad-Erzeugung und Ausrichtung ergänzen | Boardinhalte und Navigationspfad bleiben getrennt bearbeitbar |
| B-09 | K | Erweiterte Kameraanimation und freie thematische Netzwerke mit Verzweigungen | Direkte Sprungziele bleiben auch ohne Animation erreichbar |

**Board-Abgrenzung:** „Frei“ bedeutet im MVP eine große, begrenzte zweidimensionale Welt mit gültigen Koordinaten und Zoomgrenzen, nicht eine technisch unbeschränkte Fläche oder 3D-Szene. Die Kamera kann unabhängig vom Inhalt navigieren. Content und Kameraänderungen in der Wiedergabe dürfen das Projekt nicht verändern.

### 4.6 Corporate Design

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| CD-01 | M | Designpaket aus versionierten Metadaten, Tokens, Vorlagen, festen Markenelementen, Regeln und lokalen Assets importieren/exportieren | Ein institutionelles Paket kann in einem anderen Browser importiert und für neue Projekte verwendet werden |
| CD-02 | M | Semantische Farb-, Schrift-, Abstands- und Gestaltungsrollen definieren | Ein Wechsel der Primärfarbe ändert alle davon abhängigen, nicht überschriebenen Elemente |
| CD-03 | M | Wiederverwendbare Layoutvorlagen bereitstellen, mindestens Titel, Inhalt, Kapiteltrenner und Timeline | Neue Szene aus Vorlage enthält passende Platzhalter und Branding |
| CD-04 | M | Logos, Fußzeilen, Hintergrundelemente und definierte Schutzbereiche als feste Gestaltungselemente vorgeben | Pflichtlogo ist nicht versehentlich löschbar; ein verschobenes Inhaltselement im Logo-Schutzbereich erzeugt die konfigurierte Regelmeldung |
| CD-05 | M | Steuerung erlaubter Schriftfamilien, Farbrollen, Schriftgrößen und lokaler Überschreibungen anbieten | Bei gesperrter Überschreibung sind unzulässige Änderungen in der Oberfläche nicht möglich; die Dokumentvalidierung erkennt importierte Abweichungen |
| CD-06 | M | Regelverletzungen als Information, Warnung oder blockierenden Fehler anzeigen; Pflichtverletzungen verhindern HTML-Export | Fehlendes Pflichtlogo blockiert Export; eine Empfehlung darf bestätigt und als Warnung behandelt werden |
| CD-07 | M | Verwendete Paketfassung samt benötigten Medien als Design-Snapshot im Projekt fixieren; Aktualisierung explizit anstoßen | Nach Import von Version 2 bleibt ein bestehendes Projekt mit Version 1 visuell unverändert; Upgrade zeigt vor Bestätigung Konflikte |
| CD-08 | M | Designpakete über eine einfache Verwaltungsoberfläche erstellen/bearbeiten oder über ein dokumentiertes deklaratives Format authoren | Verantwortlicher kann ein Paket ohne Quellcodeänderung erstellen, exportieren und in zweitem Projekt einsetzen; im MVP ist die deklarative Variante ausreichend |
| CD-09 | M | Pflichtgestaltung für jeden unterstützten Navigationsmodus definieren | Logo- und Layoutvorgaben sind pro Modus/Template nachvollziehbar; ein Board erhält definierte Szenen- oder Board-Markenbereiche |
| CD-10 | M | Lizenz-/Herkunftsmetadaten für eingebettete Schriften und Markenmedien erfassen; Anwender über fremde Rechte informieren | Fehlende oder als nicht exportierbar gekennzeichnete erforderliche Ressourcen führen zu Meldung bzw. Exportfehler; keine pauschale Lizenzannahme |
| CD-11 | S | Komfortablen visuellen Designpaket- und Masterlayout-Editor mit Prüfvorschau ergänzen | Paketverantwortlicher kann Vorlagen ohne JSON bearbeiten |
| CD-12 | S | Kontrastprüfung, Inhaltsüberlauf, Typografie und Abstandsregeln erweitern | Prüfung benennt betroffene Szene und Regel, nicht nur einen allgemeinen Fehler |
| CD-13 | K | Zentral administrierte und signierte Designpakete mit Rollen und Freigabeprozessen | Signatur und Berechtigungen werden außerhalb bloßer clientseitiger Sperren überprüft |

**Wichtig:** Im serverlosen MVP sind Sperren und Regelprüfungen ein Schutz vor unbeabsichtigter Abweichung, keine manipulationssichere Zugriffskontrolle. Wer eine HTML-Datei oder ein Projektarchiv direkt editiert, kann technische Vorgaben umgehen. Eine tatsächlich verbindliche institutionelle Durchsetzung erfordert später ein separates Vertrauens- und Freigabemodell.

### 4.7 Wiedergabe und Export

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| X-01 | M | Editor-Vorschau mit derselben Rendering-/Navigationslogik wie finaler Player bereitstellen | Inhalte, Markenlayout und Navigationszustände stimmen für Testprojekte überein |
| X-02 | M | Eigenständige HTML-Datei mit Projektansicht, lokalem CSS, Player-JavaScript, Medien und erforderlichen Fonts erzeugen | Datei per Doppelklick in Browser öffnen; alle drei Modi und lokale Assets funktionieren offline unter file:// |
| X-03 | M | Export validieren und Größe sowie erforderliche Ressourcen vor Download transparent machen | Fehlende Medien und blockierende Designfehler werden mit konkretem Fehler gemeldet; kein scheinbar erfolgreicher kaputter Export |
| X-04 | M | Optionalen Vollbildmodus per Nutzeraktion und brauchbaren Fallback bei Verweigerung bieten | Wiedergabe funktioniert auch dann, wenn Vollbild nicht verfügbar ist |
| X-05 | M | Relative bzw. interne Navigationsziele im Export stabil auflösen; externe Links nur auf bewusste Nutzeraktion öffnen | Keine externe Anfrage zum Start einer Offline-Präsentation; externe Links sind erkennbar |
| X-06 | M | Bearbeitbare Projektdatei von Player-HTML unterscheiden; Export enthält keinen Editor und keine privaten Notizen/Autosaves | Öffnen des HTML zeigt nur freigegebene Präsentationsinhalte und erforderliche Playerdaten |
| X-07 | S | Optionales HTML-ZIP mit separaten Assets für große Medien sowie PDF/Druckdarstellung linearisierter Inhalte | ZIP wird nach Entpacken offline wiedergegeben; PDF erklärt Board-/Timeline-Linearisierung |
| X-08 | K | Video, Audio, Live-Daten und Offline-Ersatzinhalte mit expliziter Online-/Offline-Kennzeichnung | Abhängigkeiten werden vor Export transparent ausgewiesen; lokale Vorschau bleibt verfügbar |

## 5. UX-Anforderungen

- **Autorenansicht:** links die Präsentation mit ihrer Szenenliste, Mitte Inhaltsfläche oder Boardübersicht, rechts kontextbezogene Eigenschaften: Wird die Präsentation gewählt, erscheinen Titel, Navigation (Modus), Standard-Hintergrund, Szenengröße und Designpaket; wird eine Szene gewählt, ihre Eigenschaften (Titel, Hintergrund, Layout, Position/Größe im Abschnitt, Elemente). Keine erzwungene PowerPoint-Oberflächenkopie.
- **Modusabhängige Werkzeuge:** Board bietet Kamerapunkte und Zoom; Scroll zeigt Szenenreihenfolge und Timeline-Stationen; Folienmodus zeigt Einzelfolie.
- **Design:** Auswahl eines Designpakets bei Projekterstellung, Anzeige der Paketversion und Regelstatus; gesperrte Werte sind als solche erklärt.
- **Präsentationsansicht:** Vollbild-tauglich, sparsame einblendbare Steuerung, klare Orientierung (Position, Fortschritt).
- **Dark Mode:** Die Editor-Oberfläche bietet ein helles und ein dunkles Farbschema; Standard ist die Systemvorgabe (`prefers-color-scheme`), die Wahl (System/Hell/Dunkel) ist in der Werkzeugleiste umschaltbar und wird lokal im Browser gemerkt. Kontrast- und Fokusanforderungen (Q-08) gelten in beiden Schemata. Das Schema betrifft nur die Oberfläche, nicht das Corporate Design der Präsentation (Q-10); ein dunkles Präsentationsdesign ist Sache des Designpakets. Der Player behält vorerst sein eigenes Bedienelement-Design – offen: Folgen des Player-Chromes der Systemvorgabe.
- **Fehler:** Import-, Speicher-, Design- und Exportprobleme nennen Ursache, betroffene Ressource und mögliche Korrektur.
- **Zugänglichkeit:** logische Fokusfolge, sichtbarer Tastaturfokus, semantische Bedienelemente, Alt-Texte, verständliche Warnungen, reduzierte Bewegung. Autoren legen zusätzlich eine Lesereihenfolge fest (MVP: Elementreihenfolge als Standard, explizit veränderbar).

## 6. Nichtfunktionale Anforderungen

Die Zahlen sind **vorgeschlagene Entwicklungs- und Abnahmeziele**, keine garantierten Produktwerte. Im ersten Spike werden Referenzhardware, Browser und exakte Messmethodik dokumentiert.

| ID | Prio | Qualitätsziel | Nachweis |
|---|---|---|---|
| Q-01 | M | Portabilität: eigenständiger Offlineexport ohne Server/CDN und ohne anfängliche Netzwerkzugriffe | Playwright und manuelle file://-Prüfung mit abgeschaltetem Netzwerk in Zielbrowsern |
| Q-02 | M | Kompatibilität | Aktuelle stabile Chromium- und Firefox-Desktopversionen bei Abnahme; Player ergänzend auf WebKit/Safari, Touch-Viewport und iOS/Android repräsentativ prüfen; tatsächlich getestete Geräte/Versionen festhalten |
| Q-03 | M | Performance: Referenzprojekt mit 50 Szenen, ca. 300 Elementen und 20 MB eingebetteten Bild-/Font-Assets | Ziel: Start des lokalen HTML unter 3 s, Pan/Zoom bei üblichen Ausschnitten mit 95. Perzentil Framezeit ≤ 33 ms auf dokumentiertem Referenzgerät; mindestens drei Messläufe |
| Q-04 | M | Robustheit und Datenintegrität | Roundtrip-Tests, Schutz vor ungültigen Referenzen, kontrollierte Schema-Migration, Fehler ohne Verlust des zuletzt erfolgreichen Autosaves |
| Q-05 | M | Sicherheit | Unvertrauenswürdige Projekt-/Designpakete, Eingabe- und Markdown-Sanitization, Archivgrößen-Limits, keine unkontrollierte Skriptausführung; Angriffstests |
| Q-06 | M | Datenschutz | Keine Telemetrie, keine Cloud-Anmeldung, keine automatische Übertragung; Netzwerktest für Kernfunktionen nach App-Ladung |
| Q-07 | M | Wartbarkeit | TypeScript strict, getrennte Pakete, kleine Vue-Komponenten, automatisierte Tests, CI und nachvollziehbare Architekturentscheidungen |
| Q-08 | M | Barrierearme Bedienung | Tastaturtests, Fokusprüfung, reduzierte Bewegungen, Alt-Texte/Lesereihenfolge und lineare Alternative im Board; Orientierung an WCAG 2.2 AA als Ziel, keine ungeprüfte Konformitätszusage |
| Q-09 | M | Konsistenz zwischen Editor und HTML | Referenzprojekte über beide Laufzeiten rendern; relevante Geometrien und Designregeln vergleichen, visuelle Regressionstests mit Toleranzen |
| Q-10 | M | Verlässliches Corporate Design | Versionierter Snapshot, Exportregeln, Ressourcenprüfungen sowie kontrollierte Designaktualisierung ohne stilles Ändern alter Präsentationen |
| Q-11 | S | Offline erneut startbarer Editor | Service-Worker-Strategie nach Spike; kein Verwechseln mit der zwingenden Offlinefähigkeit der exportierten HTML |
| Q-12 | S | Erweiterbarkeit | Neue deklarative Elementart oder ein weiterer Navigationsmodus mit lokal begrenzten Änderungen und dokumentierten Verträgen |

## 7. Übergreifende Abnahmeszenarien

| ID | Ablauf | Erfolgskriterien |
|---|---|---|
| A-01 | Designpaket „Beispiel-Institution“ importieren, Präsentation aus Titelvorlage anlegen, primäre Farbrolle und Logo verwenden | Branding automatisch angewendet; gesperrte Werte nicht versehentlich änderbar |
| A-02 | Je ein Projekt im Folien-, Scroll- (Timeline mit vier Stationen) und Boardmodus (mindestens drei Blickpunkte) erstellen; Modus wechseln | Alle Szenen bleiben beim Wechsel erhalten; Fortschritt und Boardzustand funktionieren je Modus |
| A-03 | A-02 per Maus, Tastatur und Touch bedienen, freie Boarderkundung starten und zurück zum Pfad wechseln | Keine unauflösbaren Navigationszustände; keine unbeabsichtigte Änderung des Autorenprojekts |
| A-04 | Projekt schließen, Projektarchiv erneut in frischer Browserinstanz importieren | Alle Szenen, Assets, Designversion, Lesereihenfolge und Pfade erhalten |
| A-05 | Pflichtlogo entfernen oder unzulässige Schrift in manipuliertes Projekt schreiben | Import/Validierung meldet Verstoß, Export bleibt bis zur Korrektur blockiert; Warnungen werden getrennt behandelt |
| A-06 | A-02 als HTML exportieren, in einem sauberen Browserprofil ohne Netzwerk per file:// öffnen | Lokale Medien und Branding sichtbar; alle Navigationsmodi funktionieren; keine App-/CDN-Anfrage |
| A-07 | Fehlerhaftes Archiv, manipulierte Markdown-Links und überdimensionierte Datei importieren | Reproduzierbare Ablehnung bzw. sichere Darstellung; aktuelle Präsentation unverändert, keine Ausführung fremder Skripte |
| A-08 | Designpaket mit neuer Version installieren, separat vorhandenes altes Projekt öffnen und bewusst aktualisieren | Kein stilles Update; Konflikte vorher sichtbar; Änderung rückgängig machbar |
| A-09 | Systemseitig reduzierte Bewegung aktivieren; Board und Folien per Tastatur bedienen | Direkte Übergänge, erreichbare Navigation, linearer Pfad und lesbare Inhalte |
| A-10 | Referenzprojekt Q-03 wiederholt exportieren und in Zielbrowsern wiedergeben | Messbericht mit Lade-/Framezeiten, Exportgröße, Testumgebung und dokumentierten Abweichungen |

## 8. Entwicklungsreihenfolge

| Abschnitt | Ziel |
|---|---|
| 0 – Spikes | Offline-Bundle unter file://, gemeinsamer DOM-Renderer, Kameramathematik, natives Scrollen, Export-Sicherheit und Designregeln überprüfen |
| 1 – Vertikaler Schnitt | Kleines versioniertes Beispielprojekt, einfache Bearbeitung, gemeinsame Wiedergabe aller drei Modi, minimales Designpaket und HTML-Roundtrip |
| 2 – Autorenwerkzeuge | Szenen-/Elementbearbeitung, Markdown, Bilder, Undo/Redo, Projektarchiv und Autosave, Navigationseditor |
| 3 – Räumliche Präsentation | Boardeditor, Kamera-/Pfadwerkzeuge, Timeline-Vorlage, verfeinerte Moduswechsel, Eingabekonflikte |
| 4 – Design und MVP-Abnahme | Regeln, Paketinstallation/-Upgrade, Vorlagen, Snapshots, CD-Validierung, Security-/Accessibility-/Performance-Tests |
| 5 – Ausbau | Horizontales Scrollen, Scrollytelling, Masterlayout-Editor, zusätzliche Elementtypen, PDF/ZIP, weitere Funktionen nach Priorisierung |

Die Architektur und Planung sind noch keine Implementierung. Vor Abschluss der Phase 0 müssen nicht belegte Annahmen als konkrete ADRs entschieden werden.
