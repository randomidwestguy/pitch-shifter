const { app, BrowserWindow, Menu, nativeTheme, shell, ipcMain, utilityProcess } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { spawn } = require('child_process');
const PAGE = path.join(__dirname, 'app', 'index.html');
let win = null;

function open() {
  win = new BrowserWindow({
    width: 1120, height: 940, minWidth: 420, minHeight: 560,
    title: 'Pitch Shifter', backgroundColor: '#e4e8ff', show: false,
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 15 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(PAGE);
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  // The app never needs to leave its own page
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Menu items press the matching button on the page
const press = id => () => {
  if (!win) return open();
  win.webContents.executeJavaScript(
    `(()=>{const b=document.getElementById('${id}');if(b&&!b.disabled&&!b.hidden)b.click()})()`, true);
};

function menu() {
  return Menu.buildFromTemplate([
    { label: 'Pitch Shifter', submenu: [
      { role: 'about', label: 'About Pitch Shifter' }, { type: 'separator' },
      { role: 'hide', label: 'Hide Pitch Shifter' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' },
      { role: 'quit', label: 'Quit Pitch Shifter' }
    ] },
    { label: 'File', submenu: [
      { label: 'Add Files…', accelerator: 'Cmd+O', click: press('file') }, { type: 'separator' },
      { label: 'Save File…', accelerator: 'Cmd+S', click: press('one') },
      { label: 'Save Mix…', accelerator: 'Shift+Cmd+S', click: press('mix') }, { type: 'separator' },
      { label: 'Clear All Files', accelerator: 'Shift+Cmd+Backspace', click: press('clear') }, { type: 'separator' },
      { role: 'close' }
    ] },
    { role: 'editMenu' },
    { label: 'Playback', submenu: [
      { label: 'Play or Pause', accelerator: 'Cmd+P', click: press('play') },
      { label: 'Hear Original', accelerator: 'Cmd+E', click: press('ab') },
      { label: 'Loop', accelerator: 'Cmd+L', click: press('loop') }, { type: 'separator' },
      { label: 'Pitch Up', accelerator: 'Cmd+Up', click: press('up') },
      { label: 'Pitch Down', accelerator: 'Cmd+Down', click: press('down') },
      { label: 'Reset Pitch and Speed', accelerator: 'Cmd+0', click: press('reset') }
    ] },
    { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' }
  ]);
}

// "What are they saying?": Whisper small through sherpa-onnx, downloaded the first time it's used
const MODEL_URL = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2';
const MODEL_FILES = ['small-encoder.int8.onnx', 'small-decoder.int8.onnx', 'small-tokens.txt'];
const modelDir = () => path.join(app.getPath('userData'), 'whisper-small');
const haveModel = () => MODEL_FILES.every(f => fs.existsSync(path.join(modelDir(), f)));

function download(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const go = (u, hops) => {
      https.get(u, { headers: { 'User-Agent': 'Pitch-Shifter' } }, res => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && hops < 8) {
          res.resume(); return go(new URL(res.headers.location, u).href, hops + 1);
        }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error(`The speech model could not be downloaded (error ${res.statusCode}).`)); }
        const total = Number(res.headers['content-length']) || 0;
        let got = 0, last = 0;
        const out = fs.createWriteStream(file);
        res.on('data', c => { got += c.length; const now = Date.now(); if (now - last > 150) { last = now; onProgress(got, total); } });
        res.on('error', reject); out.on('error', reject);
        out.on('finish', () => { onProgress(got, total); resolve(); });
        res.pipe(out);
      }).on('error', () => reject(new Error('The speech model could not be downloaded. Check your internet connection and try again.')));
    };
    go(url, 0);
  });
}

function unpack(archive, into) {
  return new Promise((resolve, reject) => {
    const p = spawn('/usr/bin/tar', ['-xjf', archive, '-C', into, ...MODEL_FILES.map(f => `sherpa-onnx-whisper-small/${f}`)]);
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve() : reject(new Error('The speech model could not be unpacked.')));
  });
}

async function fetchModel(send) {
  // the earlier, less accurate base model isn't used any more
  fs.rmSync(path.join(app.getPath('userData'), 'whisper-base'), { recursive: true, force: true });
  if (haveModel()) return;
  const tmp = fs.mkdtempSync(path.join(app.getPath('temp'), 'pitch-shifter-'));
  try {
    const archive = path.join(tmp, 'model.tar.bz2');
    await download(MODEL_URL, archive, (got, total) => send({ stage: 'download', got, total }));
    send({ stage: 'unpack', got: 1, total: 1 });
    await unpack(archive, tmp);
    fs.mkdirSync(modelDir(), { recursive: true });
    for (const f of MODEL_FILES) fs.renameSync(path.join(tmp, 'sherpa-onnx-whisper-small', f), path.join(modelDir(), f));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

let service = null, serviceReady = null, seq = 0;
const pending = new Map();
function startService() {
  if (serviceReady) return serviceReady;
  serviceReady = new Promise((resolve, reject) => {
    service = utilityProcess.fork(path.join(__dirname, 'whisper-service.js'), [], { serviceName: 'Pitch Shifter speech' });
    service.on('message', m => {
      if (m.t === 'ready') resolve();
      else if (m.t === 'done') { pending.get(m.id)?.resolve(m.r); pending.delete(m.id); }
      else if (m.t === 'err') { if (pending.has(m.id)) { pending.get(m.id).reject(new Error(m.msg)); pending.delete(m.id); } else reject(new Error(m.msg)); }
    });
    service.on('exit', () => {
      const err = new Error('The speech engine stopped. Try again.');
      for (const p of pending.values()) p.reject(err);
      pending.clear(); service = null; serviceReady = null; reject(err);
    });
    service.postMessage({ t: 'load', dir: modelDir() });
  });
  return serviceReady;
}

let preparing = null;
ipcMain.handle('words:prepare', e => {
  const send = p => { if (!e.sender.isDestroyed()) e.sender.send('words:progress', p); };
  if (!preparing) preparing = fetchModel(send).then(() => { send({ stage: 'open', got: 1, total: 1 }); return startService(); }).finally(() => { preparing = null; });
  return preparing.then(() => true);
});
async function ask(m) {
  await startService();
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    service.postMessage({ ...m, id, x: Array.from(m.x) });
  });
}
ipcMain.handle('words:detect', (_e, x) => ask({ t: 'detect', x }));
ipcMain.handle('words:run', (_e, x, lang) => ask({ t: 'run', x, lang }));

app.setAboutPanelOptions({
  applicationName: 'Pitch Shifter',
  applicationVersion: app.getVersion(),
  copyright: '© 2026 Alex Gamble',
  credits: 'Change the pitch, key and speed of your audio.\nMP3 encoding by lamejs. Speech recognition by Whisper through sherpa-onnx. Typeface: Figtree.'
});

app.whenReady().then(() => {
  nativeTheme.themeSource = 'light';
  Menu.setApplicationMenu(menu());
  open();
  app.on('activate', () => { if (!win) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
