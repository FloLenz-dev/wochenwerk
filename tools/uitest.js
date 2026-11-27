// UI-Test für Wochenwerk – läuft auf einer KOPIE, deine Daten in data/ bleiben unberührt.
//
//   node tools/uitest.js                    -> Standard-Test (tools/tests/smoke.js)
//   node tools/uitest.js tools/tests/x.js   -> eigener Test
//
// Ablauf: server.js + public/ werden in einen Temp-Ordner kopiert und dort auf Port 4799
// gestartet; Edge läuft headless und wird über das DevTools-Protokoll gesteuert.
// Screenshots landen in tools/out/. Exit-Code 1 bei JS-Fehlern oder fehlgeschlagenen Checks.
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = 4799, DEBUG_PORT = 9333;
const WORK = path.join(os.tmpdir(), 'wochenwerk-uitest');
const OUT = path.join(__dirname, 'out');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const testFile = path.resolve(process.argv[2] || path.join(__dirname, 'tests', 'smoke.js'));
  if (!EDGE) throw new Error('Kein Edge/Chrome gefunden');
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(WORK, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'server.js'), path.join(WORK, 'server.js'));
  fs.cpSync(path.join(ROOT, 'public'), path.join(WORK, 'public'), { recursive: true });

  const startServer = () => spawn(process.execPath, ['server.js'], { cwd: WORK, env: { ...process.env, PLANNER_PORT: String(PORT) }, stdio: 'ignore' });
  let srv = startServer();
  const browser = spawn(EDGE, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${path.join(WORK, 'browser')}`, '--window-size=1500,900', 'about:blank'], { stdio: 'ignore' });
  const cleanup = () => { try { browser.kill(); } catch {} try { srv.kill(); } catch {} };

  try {
    let list;
    for (let i = 0; i < 30 && !list; i++) { await sleep(300); try { list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json(); } catch {} }
    const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0; const pend = {}; const errors = [];
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; }
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value).join(' '));
    };
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    /** Code im Seitenkontext ausführen (async erlaubt, Ergebnis per return) */
    const ev = async code => {
      const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true });
      if (r.result.exceptionDetails) throw new Error('Seitenfehler: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
      return r.result.result.value;
    };
    /** Screenshot nach tools/out/<name>.png, optional Ausschnitt {x,y,width,height,scale} */
    const shot = async (name, clip) => {
      const r = await send('Page.captureScreenshot', clip ? { clip: { scale: 1, ...clip } } : {});
      const f = path.join(OUT, name + '.png'); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); return f;
    };
    let failed = 0;
    const check = (label, ok, info = '') => { console.log(`${ok ? '  ok ' : 'FAIL '} ${label}${info ? '  ' + info : ''}`); if (!ok) failed++; };
    const restartServer = async () => { srv.kill(); await sleep(300); srv = startServer(); await sleep(800); };
    const stopServer = async () => { srv.kill(); await sleep(300); };

    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.navigate', { url: `http://localhost:${PORT}/` }); await sleep(1500);

    const test = require(testFile);
    await test({ ev, send, shot, sleep, check, stopServer, restartServer, workDir: WORK });

    console.log(errors.length ? 'JS-FEHLER:\n  ' + errors.join('\n  ') : 'Keine JS-Fehler.');
    console.log(`Screenshots: ${OUT}`);
    ws.close(); cleanup();
    process.exit(errors.length || failed ? 1 : 0);
  } catch (e) { console.error(e); cleanup(); process.exit(1); }
}
main();
