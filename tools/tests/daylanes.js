// Spalten „Heute“/„Morgen“: Umstellung alter Daten, tägliches Nachrücken, Fälliges nach „Heute“.
module.exports = async ({ ev, sleep, shot, check }) => {
  const t = `const t=x=>laneOf(Object.values(S.cards).find(c=>c.title===x)).name;`;
  // Ganz alter Stand: „In Arbeit“, Regeln auf Spalte 1 und 2
  const mig = await ev(`${t}
    const W=currentSprint();
    W.lanes=[{id:'o',name:'Offen',done:false},{id:'w',name:'In Arbeit',done:false},{id:'e',name:'Erledigt',done:true}];
    addCard({boardId:W.id,laneId:'w',title:'T-wip'});
    S.settings.lanes=['Offen','In Arbeit','Erledigt'];
    S.recurring.push({id:'r1',title:'R',active:false,lane:1,rule:{type:'weekly',days:[1]}},{id:'r2',title:'R2',active:false,lane:2,rule:{type:'weekly',days:[1]}});
    delete S.dayLanes; migrateDayLanes();
    return { lanes:W.lanes.map(l=>l.name).join(','), set:S.settings.lanes.join(','), card:t('T-wip'),
             r1:S.recurring.find(r=>r.id==='r1').lane, r2:S.recurring.find(r=>r.id==='r2').lane };`);
  check('Alt → Sprint-Spalten', mig.lanes === 'Offen,Heute,Morgen,Erledigt', mig.lanes);
  check('Alt → Vorgabe', mig.set === 'Offen,Heute,Morgen,Erledigt', mig.set);
  check('Karte aus „In Arbeit“ steht in „Heute“', mig.card === 'Heute', mig.card);
  check('Regeln: In Arbeit → Heute, Erledigt → Erledigt', mig.r1 === 1 && mig.r2 === 3, `${mig.r1},${mig.r2}`);

  // Zwischenstand 1: Morgen vor Heute → wird gedreht
  const v1 = await ev(`
    const W=currentSprint(), h=dayLane(W,'heute'), m=dayLane(W,'morgen');
    W.lanes=[W.lanes[0],m,h,W.lanes[3]]; S.settings.lanes=['Offen','Morgen','Heute','Erledigt'];
    S.recurring.find(r=>r.id==='r1').lane=2;
    S.dayLanes=true; migrateDayLanes();
    return { lanes:W.lanes.map(l=>l.name).join(','), set:S.settings.lanes.join(','), r1:S.recurring.find(r=>r.id==='r1').lane };`);
  check('Stand 1 → Heute vor Morgen', v1.lanes === 'Offen,Heute,Morgen,Erledigt' && v1.set === v1.lanes, JSON.stringify(v1));
  check('Regel bleibt auf „Heute“', v1.r1 === 1, v1.r1);

  // Tageswechsel: Morgen → Heute, Fälliges → Heute, Erledigtes bleibt
  const sh = await ev(`${t}
    const W=currentSprint(), m=dayLane(W,'morgen'), o=W.lanes[0], e=doneLane(W), d=n=>ymd(addDays(new Date(),n));
    addCard({boardId:W.id,laneId:m.id,title:'T-morgen'});
    addCard({boardId:W.id,laneId:o.id,title:'T-faellig',due:d(0)});
    addCard({boardId:W.id,laneId:o.id,title:'T-ueberfaellig',due:d(-1)});
    addCard({boardId:W.id,laneId:o.id,title:'T-spaeter',due:d(2)});
    addCard({boardId:W.id,laneId:e.id,title:'T-erledigt',due:d(0)});
    S.dayShifted='2000-01-01'; ui.lastDay=null; tick();
    return { m:t('T-morgen'), f:t('T-faellig'), u:t('T-ueberfaellig'), s:t('T-spaeter'), e:t('T-erledigt'), again:shiftDayLanes() };`);
  check('Morgen rückt nicht automatisch nach', sh.m === 'Morgen', JSON.stringify(sh));
  check('Heute/früher Fälliges → Heute', sh.f === 'Heute' && sh.u === 'Heute');
  check('Später Fälliges bleibt', sh.s === 'Offen');
  check('Erledigtes bleibt erledigt', sh.e === 'Erledigt');
  check('Am selben Tag kein zweites Nachrücken', sh.again === 0);

  // Frisch umgestellt: Fälliges ja, Morgen nicht
  const first = await ev(`${t}
    const W=currentSprint(), m=dayLane(W,'morgen');
    addCard({boardId:W.id,laneId:m.id,title:'T-morgen2'}); addCard({boardId:W.id,laneId:m.id,title:'T-morgen-faellig',due:ymd(new Date())});
    delete S.dayShifted; shiftDayLanes();
    return { m:t('T-morgen2'), f:t('T-morgen-faellig') };`);
  check('Fälliges aus Morgen rückt nach Heute', first.m === 'Morgen' && first.f === 'Heute', JSON.stringify(first));

  const nb = await ev(`return createBoard('custom','X',{},false).lanes.map(l=>l.name).join(',')`);
  check('Neue Boards: Offen, Heute, Morgen, Erledigt', nb === 'Offen,Heute,Morgen,Erledigt', nb);
  await ev(`render()`); await sleep(300); await shot('tagesspalten');
};
