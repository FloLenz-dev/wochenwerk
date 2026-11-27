// Belohnungen: Stempel, Wochen-Plaketten, Rosie-Stufen, Wochenrückblick, Vergilben
module.exports = async ({ ev, shot, sleep, check }) => {
  // Aktuellen Sprint leeren und 10 Testzettel anlegen (2 davon überfällig)
  await ev(`const W=currentSprint(); for (const c of cardsOf(W.id)) delete S.cards[c.id]; W.cheered=0;
    const d=n=>ymd(addDays(new Date(),n));
    mutate(()=>{ for (let i=0;i<10;i++) addCard({boardId:W.id,laneId:W.lanes[0].id,title:'R-'+i, due: i===8?d(-1):i===9?d(-9):''}); });`);
  await sleep(200);
  const doneN = n => ev(`const cs=Object.values(S.cards).filter(c=>c.title.startsWith('R-')).sort((a,b)=>a.title.localeCompare(b.title));
    for (const c of cs.slice(0,${n})) if(!isDone(c)) mutate(()=>toggleDone(c)); return true`);
  const state = () => ev(`const m=document.querySelector('.mascot');
    return { medal: document.querySelector('.nav-item.active .medal-wrap')?.title || '', lvl: m.className, txt: document.querySelector('.mascot-plate span').textContent }`);

  check('Keine Plakette unter 50 %', (await state()).medal === '');

  // Stempel-Animation beim Abhaken
  await ev(`const c=Object.values(S.cards).find(c=>c.title==='R-0'); mutate(()=>toggleDone(c));`);
  check('Stempel knallt beim Abhaken', await ev(`return !!document.querySelector('.stamp.slam')`));
  await ev(`render()`);
  check('Stempel-Animation nur einmal', await ev(`return !document.querySelector('.stamp.slam') && !!document.querySelector('.stamp')`));

  const steps = [[5, 'Kupfer', 'lvl-50', 'Halbzeit'], [8, 'Messing-Niete', 'lvl-75', 'Drei Viertel'], [9, 'Zahnrad', 'lvl-90', 'Fast geschafft'], [10, 'Goldene', 'lvl-100', 'Volldampf']];
  for (const [n, medal, lvl, txt] of steps) {
    await doneN(n); await sleep(150);
    const st = await state();
    check(`${n * 10} %: ${medal}, Rosie ${lvl}`, st.medal.includes(medal) && st.lvl.includes(lvl) && st.txt.includes(txt), JSON.stringify(st));
    if (n === 5) await shot('belohnung-50');
  }
  await sleep(600);
  await shot('belohnung-100');
  check('Rosie hat sich die Stufe gemerkt', await ev(`return currentSprint().cheered`) === 100);

  // Vergilben: zwei überfällige Zettel wieder öffnen
  await ev(`for (const t of ['R-8','R-9']) { const c=Object.values(S.cards).find(c=>c.title===t); mutate(()=>toggleDone(c)); }`);
  await sleep(200);
  const ages = await ev(`return [...document.querySelectorAll('.card.due-overdue')].map(e=>e.style.getPropertyValue('--age'))`);
  check('Überfällige Zettel vergilben je nach Alter', ages.length === 2 && ages.includes('0.28') && ages.includes('0.92'), JSON.stringify(ages));
  await shot('vergilbt');

  // Wochenrückblick: Vorwoche simulieren
  await ev(`const mon=addDays(thisMonday(),-7); const b=createBoard('sprint','KW '+isoWeek(mon).w,{week:weekKey(mon),start:ymd(mon),goal:''});
    const L=b.lanes[0].id, D=doneLane(b).id;
    for (let i=0;i<14;i++){ const c=addCard({boardId:b.id,laneId:i<12?D:L,title:'V-'+i}); if(i<12) c.doneAt=addDays(mon, i<5?2:i%4).getTime()+3600e3; }
    tick(true);`);
  await sleep(300);
  const rv = await ev(`return document.querySelector('.review')?.textContent.replace(/\\s+/g,' ').trim() || ''`);
  check('Rückblick erscheint', rv.includes('12 von 14') && rv.includes('86 %') && rv.includes('Mittwoch') && rv.includes('2 in diese Woche'), rv);
  check('Archivierte Woche behält ihre Plakette', await ev(`const b=S.boards.find(b=>b.title!==undefined||true); return S.boards.filter(b=>b.result&&b.result.pct===86).length`) === 1);
  await shot('rueckblick');
  await ev(`document.querySelector('[data-act="review-close"]').click()`); await sleep(200);
  check('Rückblick lässt sich abheften', await ev(`return !document.querySelector('.review') && !S.review`));
  await ev(`ui.archiveOpen=true; render()`); await sleep(200);
  check('Plakette im Archiv', await ev(`return [...document.querySelectorAll('.nav-item .medal-wrap')].some(e=>e.title.includes('86'))`));
  await shot('archiv-plakette');
};
