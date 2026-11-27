@echo off
rem Startet den Planner mit sichtbarer Konsole (zum Debuggen). Fenster schliessen = Server stoppen.
cd /d "%~dp0"
node server.js --open
