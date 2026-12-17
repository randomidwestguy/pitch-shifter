const { app, BrowserWindow, Menu, nativeTheme, shell } = require('electron');
const path = require('path');
const PAGE = path.join(__dirname, 'app', 'index.html');
let win = null;

function open() {
  win = new BrowserWindow({
    width: 1120, height: 940, minWidth: 420, minHeight: 560,
    title: 'Pitch Shifter', backgroundColor: '#e4e8ff', show: false,
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 15 },
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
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

app.setAboutPanelOptions({
  applicationName: 'Pitch Shifter',
  applicationVersion: app.getVersion(),
  copyright: '© 2026 Alex Gamble',
  credits: 'Change the pitch, key and speed of your audio.\nMP3 encoding by lamejs. Typeface: Figtree.'
});

app.whenReady().then(() => {
  nativeTheme.themeSource = 'light';
  Menu.setApplicationMenu(menu());
  open();
  app.on('activate', () => { if (!win) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
