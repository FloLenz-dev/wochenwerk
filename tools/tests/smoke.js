// Standard-Rundumtest: Grundfunktionen + Screenshots der wichtigsten Ansichten.
module.exports = async ({ ev, shot, sleep, check, stopServer, restartServer }) => {
  // Startzustand
  const st = await ev(`return { sprint: !!currentSprint(), backlog: !!backlog(), pool: !!pool(), cards: Object.keys(S.cards).length }`);
  check('Sprint, Backlog und Wiederholbar angelegt', st.sprint && st.backlog && st.pool, JSON.stringify(st));

  // Testkarten mit Fälligkeiten
  await ev(`const W=currentSprint(), L=W.lanes[0].id, d=n=>ymd(addDays(new Date(),n));
    mutate(()=>{ addCard({boardId:W.id,laneId:L,title:'T-ohne'}); addCard({boardId:W.id,laneId:L,title:'T-morgen',due:d(1)});
                 addCard({boardId:W.id,laneId:L,title:'T-gestern',due:d(-1)}); addCard({boardId:W.id,laneId:L,title:'T-heute',due:d(0),prio:2}); });`);
  await sleep(300);
  await shot('board');

  // Sortierung Eigene / Fällig
  const order = `return laneView(currentSprint(), currentSprint().lanes[0]).map(c=>c.title).filter(t=>t.startsWith('T-')).join(',')`;
  const custom = await ev(order);
  await ev(`setSort('due')`); await sleep(200);
  check('Fällig-Sortierung', await ev(order) === 'T-gestern,T-heute,T-morgen,T-ohne', await ev(order));
  await ev(`setSort('custom')`); await sleep(200);
  check('Eigene Reihenfolge wiederhergestellt', await ev(order) === custom);

  // Wiederholbar: Kopie statt Verschieben
  const pool = await ev(`const t=cardsOf(pool().id)[0], n=cardsOf(pool().id).length; let c; mutate(()=>{ c=sendCard(t, currentSprint().id); });
    return { stays: !!S.cards[t.id] && S.cards[t.id].boardId===pool().id, copy: c.id!==t.id, n, n2: cardsOf(pool().id).length }`);
  check('Vorlage bleibt in Wiederholbar, Kopie im Sprint', pool.stays && pool.copy && pool.n === pool.n2);

  // Abhaken
  const done = await ev(`const c=Object.values(S.cards).find(c=>c.title==='T-ohne'); mutate(()=>toggleDone(c)); return isDone(c)`);
  check('Abhaken verschiebt nach Erledigt', done);

  // Speichern + Ausfallsicherheit
  await sleep(800);
  check('Gespeichert', await ev(`return saveStateVal`) === 'ok');
  await stopServer();
  await ev(`mutate(()=>addCard({boardId:currentSprint().id,laneId:currentSprint().lanes[0].id,title:'T-offline'}))`); await sleep(800);
  check('Server weg wird angezeigt', await ev(`return saveStateVal`) === 'error');
  await restartServer(); await sleep(11000);
  check('Nachspeichern nach Server-Neustart', await ev(`return saveStateVal`) === 'ok');

  // Menüs / Dialoge / Dock
  await ev(`const c=document.querySelector('.card'); c.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:420,clientY:330}))`);
  await sleep(200); await shot('kontextmenue'); await ev(`closeMenu()`);
  await ev(`openSettings()`); await sleep(300); await shot('einstellungen'); await ev(`closeModal()`);
  await ev(`openRecurring()`); await sleep(300); await shot('wiederkehrend'); await ev(`closeModal()`);
  await ev(`const el=document.querySelector('.card'); const dt=new DataTransfer(); el.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));`);
  await sleep(400); await shot('rohrpost'); await ev(`endDrag()`);
};
