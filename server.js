// Planner – lokaler Server (keine Abhängigkeiten, nur Node.js)
// Start:  node server.js [--open] [--idle-exit]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, exec } = require('child_process');

const PORT = Number(process.env.PLANNER_PORT) || 4711;
const HOST = '127.0.0.1';
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const FILE = path.join(DATA_DIR, 'planner.json');
const BAK_DIR = path.join(DATA_DIR, 'backups');
const OPEN = process.argv.includes('--open');
const IDLE_EXIT = process.argv.includes('--idle-exit');
const APP_URL = `http://localhost:${PORT}/`;

fs.mkdirSync(BAK_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

let lastSeen = Date.now();

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Einmal pro Tag den alten Stand sichern, die letzten 30 Backups behalten
function dailyBackup() {
  if (!fs.existsSync(FILE)) return;
  const target = path.join(BAK_DIR, `planner-${today()}.json`);
  if (fs.existsSync(target)) return;
  fs.copyFileSync(FILE, target);
  const all = fs.readdirSync(BAK_DIR).filter(f => f.startsWith('planner-')).sort();
  for (const f of all.slice(0, Math.max(0, all.length - 30))) fs.unlinkSync(path.join(BAK_DIR, f));
}

function writeState(json) {
  JSON.parse(json); // validieren
  dailyBackup();
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, json, 'utf8');
  fs.renameSync(tmp, FILE);
}

function readBody(req, cb) {
  const chunks = [];
  let size = 0;
  req.on('data', c => {
    size += c.length;
    if (size > 25 * 1024 * 1024) { req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => cb(Buffer.concat(chunks).toString('utf8')));
}

const server = http.createServer((req, res) => {
  lastSeen = Date.now();
  const url = new URL(req.url, APP_URL);

  if (url.pathname === '/api/ping') { res.writeHead(204); return res.end(); }

  if (url.pathname === '/api/state') {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
      return res.end(fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '');
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      return readBody(req, body => {
        try { writeState(body); res.writeHead(204); res.end(); }
        catch (e) { res.writeHead(400); res.end(String(e.message)); }
      });
    }
    res.writeHead(405); return res.end();
  }

  // statische Dateien
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});

function openBrowser() {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft\\Edge\\Application\\msedge.exe'),
      path.join(process.env.ProgramFiles || '', 'Microsoft\\Edge\\Application\\msedge.exe'),
      path.join(process.env.ProgramFiles || '', 'Google\\Chrome\\Application\\chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    ];
    const exe = candidates.find(p => p && fs.existsSync(p));
    if (exe) {
      // App-Modus: eigenes Fenster ohne Tabs/Adressleiste
      spawn(exe, [`--app=${APP_URL}`, '--window-size=1520,940'], { detached: true, stdio: 'ignore' }).unref();
    } else {
      exec(`start "" "${APP_URL}"`);
    }
  } else {
    exec(`${process.platform === 'darwin' ? 'open' : 'xdg-open'} "${APP_URL}"`);
  }
}

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    // läuft schon – nur das Fenster öffnen
    if (OPEN) openBrowser();
    console.log(`Planner läuft bereits auf ${APP_URL}`);
    setTimeout(() => process.exit(0), 300);
  } else {
    console.error(err);
    process.exit(1);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Planner läuft auf ${APP_URL}`);
  console.log(`Daten: ${FILE}`);
  if (OPEN) openBrowser();
});

// Im versteckten Modus beenden, wenn das Fenster länger als 5 Minuten zu ist
if (IDLE_EXIT) {
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    if (now - lastTick > 3 * 60 * 1000) lastSeen = now;   // Rechner war im Standby – nicht sofort beenden
    lastTick = now;
    if (now - lastSeen > 30 * 60 * 1000) process.exit(0);
  }, 60 * 1000);
}
