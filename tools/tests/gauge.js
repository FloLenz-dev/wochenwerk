// Tacho bei 0/40/75/100 % nebeneinander zeigen
module.exports = async ({ ev, shot, sleep, check }) => {
  const ok = await ev(`const d=document.createElement('div'); d.id='gtest';
    d.style.cssText='position:fixed;inset:0;z-index:9999;display:flex;gap:30px;align-items:center;justify-content:center;background:#1b1714';
    d.innerHTML=[0,40,75,100].map(p=>'<div class="stat" style="--steam:'+(p<25?0:(0.3+0.55*p/100))+'">'+gauge(p)+'<div class="stat-txt"><b>'+p+'%</b></div></div>').join('');
    document.body.appendChild(d); return document.querySelectorAll('#gtest .gauge.full').length===1`);
  check('Volldampf-Klasse nur bei 100 %', ok);
  await sleep(500); await shot('tacho-stufen');
};
