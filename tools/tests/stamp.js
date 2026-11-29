// Erledigt-Stempel zeigt das Datum des Abhakens.
module.exports = async ({ ev, shot, sleep, check }) => {
  await ev(`const W=currentSprint(), L=W.lanes[0].id;
    mutate(()=>{ addCard({boardId:W.id,laneId:L,title:'Stempel-Test'}); });
    const c=Object.values(S.cards).find(c=>c.title==='Stempel-Test'); mutate(()=>toggleDone(c));`);
  await sleep(600);
  const txt = await ev(`const c=Object.values(S.cards).find(c=>c.title==='Stempel-Test');
    return document.querySelector('[data-card="'+c.id+'"] .stamp')?.textContent`);
  const want = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
  check('Stempel zeigt Datum', txt === want, txt);
  await shot('stempel');
};
