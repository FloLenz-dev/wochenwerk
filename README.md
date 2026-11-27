# Wochenwerk (Planner)

Ein lokales Kanban-Tool mit Wochen-Sprints. Es braucht nur Node.js, keine weiteren Pakete und keine Cloud.

## Starten

| Datei | Wofür |
|---|---|
| `Planner.vbs` | Doppelklick → öffnet den Planner als eigenes App-Fenster, ohne Konsole. Der Server beendet sich 5 Min. nach dem Schließen selbst. |
| `Planner.bat` | Wie oben, aber mit sichtbarer Konsole (zum Debuggen). |
| `Desktop-Verknuepfung.ps1` | Legt einmalig eine „Planner“-Verknüpfung auf dem Desktop an (Rechtsklick → *Mit PowerShell ausführen*). |

Adresse: http://localhost:4711 (ändern mit der Umgebungsvariable `PLANNER_PORT`).

## Daten

- `data/planner.json` speichert alles (wird automatisch angelegt).
- `data/backups/` enthält ein tägliches Backup; die letzten 30 werden behalten.
- Export und Import als JSON findest du in den Einstellungen.

## Automatik

- **Jede Kalenderwoche ein Sprint** (KW 48, KW 49 …). Er wird automatisch angelegt, und optional ist die nächste Woche schon vorbereitet.
- **Wochenwechsel:** Der alte Sprint wandert ins Archiv. Offene Karten kommen in den neuen Sprint und bekommen das Badge ↪ mit der Zahl der Übernahmen.
- **Wiederkehrende Tasks:** an Wochentagen, jeden Sprint, alle N Wochen oder monatlich. Sie werden mit Fälligkeitsdatum, Tags, Priorität und Checkliste erzeugt.

## Woche zurücksetzen

Im ⋯-Menü oben rechts im Sprint findest du **Woche zurücksetzen…**. Ein Dialog fragt, was passieren soll:
- **Aufgaben:** in den Backlog verschieben oder löschen. Erledigte Aufgaben werden auf Wunsch immer gelöscht.
- **Kopien aus „Wiederholbar“:** werden auf Wunsch gelöscht, die Vorlagen bleiben ja erhalten.
- **Sprint-Ziel:** wird auf Wunsch geleert.
- **Wiederkehrende Tasks:** werden gelöscht und frisch erzeugt, also unerledigt und mit leeren Checklisten. Das gilt auch für Tage der Woche, die schon vorbei sind.

Mit `Strg+Z` machst du das Zurücksetzen rückgängig.

## Zwei Backlogs

- **Backlog** ist für einmalige Aufgaben. Ziehst du eine Karte in einen Sprint, verschwindet sie aus dem Backlog.
- **Wiederholbar** ist für Vorlagen. Ziehst du eine Karte in einen Sprint, entsteht dort eine **Kopie** mit zurückgesetzter Checkliste, und das Original bleibt liegen. Das funktioniert per Drag & Drop, Dock, Taste (`W`/`N`/`B`), Menü und Board-Wechsel im Editor. Das `+` auf der Karte kopiert sie direkt in diese Woche, und die Karte zählt mit, wie oft sie verwendet wurde (z. B. 4×).
  Ziehst du eine Sprint-Karte nach „Wiederholbar“, wird sie zur Vorlage.

## Verschieben

- **Drag & Drop** zwischen Spalten. Beim Ziehen erscheint unten ein Dock mit *Backlog / Diese Woche / Nächste Woche / Erledigt / Papierkorb*. Du kannst auch auf ein Board in der Seitenleiste ziehen.
- **Tasten** (Maus über einer Karte): `B` Backlog · `W` diese Woche · `N` nächste Woche · `X` erledigt · `←/→` Spalte · `↑/↓` Reihenfolge · `E` bearbeiten · `D` duplizieren · `Entf` löschen.
- **Ordnung** (Umschalter oben rechts): *Eigene* zeigt deine Reihenfolge, so wie du sie ziehst. *Fällig* sortiert Überfälliges und Heutiges nach oben und Zettel ohne Datum nach unten; bei gleichem Datum entscheidet die Priorität. „Erledigt“ und „Wiederholbar“ bleiben dabei unverändert. Deine eigene Reihenfolge wird nie überschrieben: Schaltest du zurück auf *Eigene*, ist sie wieder da.
- **Überall:** `C` neue Karte · `Strg+K` Suche · `/` Filter · `Strg+Z` rückgängig · `R` Wiederkehrend · `Alt+1…9` Board wechseln · `?` Hilfe.

## Schnelleingabe

`Zahnarzt anrufen #privat !! @fr` legt eine Karte mit Tag, mittlerer Priorität und Fälligkeit am Freitag an.
Das Fälligkeitsdatum geht so: `@heute`, `@morgen`, `@mo`…`@so`, `@3.12.` oder `@2026-12-03`. Für die Priorität gibt es `!` `!!` `!!!`.
Wenn du mehrere Zeilen einfügst, entsteht pro Zeile eine Karte.

## Maskottchen

Unten in der Seitenleiste steht Rosie Kupferkessel hinterm Tresen. Sie zeigt an, wie viel heute fällig und überfällig ist. Ein Klick öffnet den aktuellen Sprint, gefiltert auf heute.
Für ein **eigenes Bild** legst du eine Datei als `public/mascot.png` ab (`.gif`, `.jpg` und `.webp` gehen auch). Das Bild ersetzt Rosie automatisch. In den Einstellungen kannst du das Maskottchen ausblenden.

## Lizenz

MIT, siehe `LICENSE`.
