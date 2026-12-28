// Serves the game to this computer only (127.0.0.1). Needs Node.js.
const http = require('http'), fs = require('fs'), path = require('path');
const { exec, spawn } = require('child_process');
const PORT = 8123, URL_ = `http://127.0.0.1:${PORT}/`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
// Opens the game in its own window, where the music may start at once. It has its own browser profile, because
// a browser that is already running ignores the sound setting. Without Chrome or Edge it opens a normal tab.
function open() {
  if (process.argv.includes('--no-open')) return;
  const { ProgramFiles, 'ProgramFiles(x86)': x86, LOCALAPPDATA } = process.env;
  const browser = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap(p => [ProgramFiles, x86, LOCALAPPDATA].filter(Boolean).map(d => path.join(d, p))).find(p => fs.existsSync(p));
  if (!browser || !LOCALAPPDATA) { exec(`start "" "${URL_}"`); return; }
  spawn(browser, [`--app=${URL_}`, '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${path.join(LOCALAPPDATA, 'BeachTracks')}`,
    '--no-first-run', '--no-default-browser-check', '--start-maximized'], { detached: true, stdio: 'ignore' }).unref();
}

http.createServer((req, res) => {
  let file;
  try { file = path.join(__dirname, decodeURIComponent(req.url.split('?')[0])); } catch { res.writeHead(400).end(); return; }
  if (file === path.join(__dirname, path.sep)) file = path.join(__dirname, 'index.html');
  if (!file.startsWith(__dirname + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(data);
  });
})
  .on('error', e => { if (e.code === 'EADDRINUSE') open(); else throw e; })
  .listen(PORT, '127.0.0.1', () => { console.log(`Game: ${URL_}\nClose this window to stop.`); open(); });
