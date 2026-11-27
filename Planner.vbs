' Startet den Planner ohne Konsolenfenster und öffnet ihn als App-Fenster.
' Der Server läuft unsichtbar im Hintergrund weiter (braucht kaum Ressourcen),
' damit Speichern auch nach Standby oder eingefrorenem Fenster zuverlässig klappt.
' Ein erneuter Start öffnet nur das Fenster wieder.
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir
sh.Run "node """ & dir & "\server.js"" --open", 0, False
