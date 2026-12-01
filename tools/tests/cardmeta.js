// Fälligkeit steht rechts neben kurzer Beschreibung, bei langer darunter.
module.exports = async ({ ev, shot, sleep, check }) => {
  await ev(`const W=currentSprint(), L=W.lanes[0].id, d=n=>ymd(addDays(new Date(),n));
    mutate(()=>{ addCard({boardId:W.id,laneId:L,title:'K-kurz',desc:'Kurz',due:d(-2)});
                 addCard({boardId:W.id,laneId:L,title:'K-lang',desc:'Eine ziemlich lange Beschreibung, die sicher die ganze Breite der Karte braucht und umbricht',due:d(1)});
                 addCard({boardId:W.id,laneId:L,title:'K-ohne',due:d(0)}); });`);
  await sleep(300);
  const pos = await ev(`const r={}; for (const c of document.querySelectorAll('.card')) {
      const t=c.querySelector('.card-title').textContent; if(!t.startsWith('K-')) continue;
      const d=c.querySelector('.card-desc'), m=c.querySelector('.chip.due');
      r[t]={ same: d ? m.getBoundingClientRect().top < d.getBoundingClientRect().bottom : null, h: c.offsetHeight }; }
    return r`);
  check('Kurze Beschreibung: Fälligkeit daneben', pos['K-kurz'].same === true, JSON.stringify(pos));
  check('Lange Beschreibung: Fälligkeit darunter', pos['K-lang'].same === false, JSON.stringify(pos));
  await shot('cardmeta');
};
