// Woche vorzeitig abschließen: Übernahme, Archiv, neue aktuelle Woche, Undo, Montag danach.
module.exports = async ({ ev, shot, sleep, check }) => {
  const before = await ev(`const W=currentSprint(), L=W.lanes[0].id;
    mutate(()=>{ addCard({boardId:W.id,laneId:L,title:'CW-offen'}); const d=addCard({boardId:W.id,laneId:L,title:'CW-erledigt'}); toggleDone(d); });
    return { id: W.id, week: W.week }`);

  // Menüpunkt vorhanden
  const has = await ev(`boardMenu(currentSprint(), 300, 200); const t=[...document.querySelectorAll('.menu')].map(m=>m.textContent).join(); closeMenu(); return t.includes('Woche jetzt abschließen')`);
  check('Menüpunkt „Woche jetzt abschließen“', has);

  await ev(`closeWeekEarly(currentSprint())`); await sleep(200);
  await shot('woche-abschliessen-dialog');
  await ev(`document.querySelector('#cbOk').click()`); await sleep(300);
  await shot('woche-abgeschlossen');

  const after = await ev(`const old=board('${before.id}'), cur=currentSprint(), c=t=>Object.values(S.cards).find(x=>x.title===t);
    return { oldArchived: old.archived, curWeek: cur.week, active: S.activeBoard===cur.id, review: S.review===old.id,
      offenIn: c('CW-offen').boardId===cur.id, carried: c('CW-offen').carried, erledigtIn: c('CW-erledigt').boardId===old.id,
      nextExists: !!sprintFor(weekKey(addDays(planDate(),7))), head: document.querySelector('.eyebrow').textContent }`);
  check('Alter Sprint archiviert', after.oldArchived);
  check('Nächste KW ist aktuell und geöffnet', after.curWeek !== before.week && after.active && after.head === 'Aktueller Sprint', JSON.stringify(after));
  check('Offene Karte übernommen', after.offenIn && after.carried === 1);
  check('Erledigte Karte bleibt im alten Sprint', after.erledigtIn);
  check('Rückblick wird gezeigt', after.review);
  check('Übernächste Woche angelegt (Vorausplanen)', after.nextExists);

  // Erneuter Takt ändert nichts
  const again = await ev(`const n=S.boards.length; tick(true); return { n, n2: S.boards.length, cur: currentSprint().week }`);
  check('Takt danach stabil', again.n === again.n2 && again.cur === after.curWeek);

  // Undo
  const undo = await ev(`doUndo(); return { cur: currentSprint().id, closed: S.closedWeek||null }`);
  check('Rückgängig stellt die Woche wieder her', undo.cur === before.id && !undo.closed, JSON.stringify(undo));

  // Montag danach: Schlüssel wird aufgeräumt
  const mon = await ev(`S.closedWeek='2000-W01'; tick(true); return S.closedWeek===undefined && currentSprint().id==='${before.id}'`);
  check('Veralteter Abschluss wird aufgeräumt', mon);
};
