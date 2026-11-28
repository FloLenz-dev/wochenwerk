// Notizen: Anlegen, Bearbeiten, Nachfragen nach 10/30/60/180/365/730 Tagen ohne Bearbeitung.
module.exports = async ({ ev, shot, sleep, check }) => {
  const DAY = 864e5;
  await ev(`openNotes()`); await sleep(200);
  check('Reiter Notizen öffnet', await ev(`return S.view === 'notes' && !!document.querySelector('#notesGrid')`));
  check('Leerer Zustand', await ev(`return !!document.querySelector('.notes-empty')`));

  // Neue Notiz über den Editor
  await ev(`openNote(null)`); await sleep(200);
  await ev(`document.querySelector('#nmTitle').value='Einkauf'; document.querySelector('#nmText').value='Milch\\nBrot\\nKaffee'; closeModal()`); await sleep(300);
  check('Notiz angelegt', await ev(`return S.notes.length === 1 && S.notes[0].title === 'Einkauf' && S.notes[0].text.includes('Brot')`));
  await ev(`openNote(null)`); await sleep(200); await ev(`closeModal()`); await sleep(200);
  check('Leere neue Notiz wird verworfen', await ev(`return S.notes.length === 1`));

  // Fristen: Hilfsfunktion setzt das Bearbeitungsdatum zurück
  const mk = (title, days, kept = 0) => ev(`S.notes.push({ id: uid(), title: ${JSON.stringify(title)}, text: 'Text zu ${title}', created: Date.now() - ${days} * ${DAY}, edited: Date.now() - ${days} * ${DAY}, kept: ${kept} }); render();`);
  await mk('Frisch', 3);
  await mk('Zehn Tage', 12);
  await mk('Ein Jahr', 400, 4);   // bis 180 Tage schon behalten, jetzt 1 Jahr fällig
  await mk('Behalten 60', 70, 3); // 60er-Frist schon bestätigt → nicht fällig
  await mk('Drei Jahre', 1100, 6);
  await sleep(200);
  const st = await ev(`return Object.fromEntries(S.notes.map(n => [n.title, [noteStage(n), noteDue(n)]]))`);
  check('Stufen korrekt', JSON.stringify(st) === JSON.stringify({ Einkauf: [0, false], Frisch: [0, false], 'Zehn Tage': [1, true], 'Ein Jahr': [5, true], 'Behalten 60': [3, false], 'Drei Jahre': [6, false] }), JSON.stringify(st));
  check('Fragetext', await ev(`return noteAskText(S.notes.find(n => n.title === 'Ein Jahr'))`) === 'Seit einem Jahr nicht bearbeitet – noch gebraucht?');
  check('Sidebar zeigt Hinweis', await ev(`return !!document.querySelector('.pill.ask')`));
  await shot('notizen');

  // Automatische Nachfrage einmal pro Tag
  await ev(`S.notesAsked = null; askNotes()`); await sleep(1600);
  check('Nachfrage-Dialog öffnet sich', await ev(`return document.querySelectorAll('#nrList .rec-row').length`) === 2);
  await shot('notizen-nachfrage');
  await ev(`document.querySelector('[data-nr-keep]').click()`); await sleep(200);
  check('Behalten → nächste Frist', await ev(`const n = S.notes.find(n => n.title === 'Zehn Tage'); return n.kept === 1 && !noteDue(n)`));
  await ev(`document.querySelector('[data-nr-toss]').click()`); await sleep(400);
  check('Wegwerfen löscht, Dialog schließt', await ev(`return !S.notes.some(n => n.title === 'Ein Jahr') && !modalState`));
  await ev(`askNotes()`); await sleep(1600);
  check('Am selben Tag nicht erneut gefragt', await ev(`return !modalState`));

  // Bearbeiten setzt die Frist zurück
  await ev(`const n = S.notes.find(n => n.title === 'Behalten 60'); openNote(n.id)`); await sleep(200);
  await ev(`document.querySelector('#nmText').value += ' – ergänzt'; closeModal()`); await sleep(300);
  check('Bearbeiten setzt Alter zurück', await ev(`const n = S.notes.find(n => n.title === 'Behalten 60'); return noteAge(n) === 0 && n.kept === 0`));
  await ev(`const n = S.notes.find(n => n.title === 'Frisch'); const t = n.edited; openNote(n.id); closeModal(); return t`);
  check('Nur Öffnen ändert nichts', await ev(`const n = S.notes.find(n => n.title === 'Frisch'); return noteAge(n) === 3`));

  // Filter, Finder, Undo, Zurück zum Board
  await ev(`const i = document.querySelector('#filterInput'); i.value = 'kaffee'; i.dispatchEvent(new Event('input', { bubbles: true }))`); await sleep(200);
  check('Filter', await ev(`return document.querySelectorAll('.note').length`) === 1);
  await ev(`ui.filter = ''; render()`);
  const n0 = await ev(`return S.notes.length`);
  await ev(`deleteNote(S.notes[0].id)`); await sleep(100); await ev(`doUndo()`); await sleep(200);
  check('Löschen rückgängig', await ev(`return S.notes.length`) === n0);
  await ev(`openFinder(); const i = document.querySelector('#fIn'); i.value = 'einkauf'; i.dispatchEvent(new Event('input'))`); await sleep(200);
  check('Finder findet Notiz', await ev(`return [...document.querySelectorAll('.f-item')].some(x => x.textContent.includes('Einkauf'))`));
  await ev(`closeModal()`); await sleep(200);
  await ev(`openNote(S.notes[0].id)`); await sleep(300); await shot('notiz-editor'); await ev(`closeModal()`); await sleep(200);
  await ev(`openBoard(currentSprint().id)`); await sleep(200);
  check('Zurück zum Sprint', await ev(`return S.view === null && !!document.querySelector('#lanes')`));
  await sleep(800);
  check('Gespeichert', await ev(`return saveStateVal`) === 'ok');
};
