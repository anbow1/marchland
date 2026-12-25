// Marchland for Windows: a window onto the game. The game itself is packed in the exe (bundle.cjs), so it plays
// without the internet from the first start; with it, a new version downloads by itself, only what changed, and is
// kept on the disk by the game's service worker, as on the web.
const { app, BrowserWindow, ipcMain, Menu, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { gameFiles } = require('./bundle.cjs');

const GAME = process.env.MARCHLAND_URL || 'https://anbow1.github.io/marchland/';

app.setName('Marchland');
Menu.setApplicationMenu(null);
// A laptop with two graphics chips: the strong one.
app.commandLine.appendSwitch('force_high_performance_gpu');

/** What the shell remembers between starts: full screen or a window, and the newest version of the game it handed out. */
const memoryFile = () => path.join(app.getPath('userData'), 'shell.json');
function loadMemory() {
  const memory = { fullScreen: true, atMs: null };
  try {
    const kept = JSON.parse(fs.readFileSync(memoryFile(), 'utf8'));
    if (typeof kept.fullScreen === 'boolean') memory.fullScreen = kept.fullScreen;
    if (typeof kept.atMs === 'number') memory.atMs = kept.atMs;
  } catch {
    // The first start.
  }
  return memory;
}
function storeMemory({ fullScreen, atMs }) {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(memoryFile(), JSON.stringify({ fullScreen, atMs }));
  } catch (error) {
    console.warn('nothing remembered:', error);
  }
}

let win = null;

function open() {
  const memory = loadMemory();
  // A game kept by an earlier Marchland.exe, which wrote no memory: of what date, nobody knows.
  const hasOldGame = fs.existsSync(path.join(app.getPath('userData'), 'Service Worker'));
  const files = gameFiles({
    game: GAME,
    dir: path.join(__dirname, 'game'),
    fromWeb: (request, init) => net.fetch(request, { ...init, bypassCustomProtocolHandlers: true }),
    memory: {
      hasOldGame,
      get atMs() {
        return memory.atMs;
      },
      set atMs(ms) {
        if (memory.atMs === ms) return;
        memory.atMs = ms;
        storeMemory(memory);
      },
    },
  });
  if (files.packed) protocol.handle(new URL(GAME).protocol.slice(0, -1), (request) => (files.owns(request) ? files.answer(request) : net.fetch(request, { bypassCustomProtocolHandlers: true })));

  win = new BrowserWindow({
    width: 1600,
    height: 900,
    fullscreen: memory.fullScreen,
    backgroundColor: '#1b2740',
    icon: path.join(__dirname, 'icon.png'),
    title: 'Marchland',
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  if (!memory.fullScreen) win.maximize();
  win.once('ready-to-show', () => win.show());
  const setFullScreen = (on) => {
    memory.fullScreen = on;
    storeMemory(memory);
    win.setFullScreen(on);
    if (!on) win.maximize();
  };
  // Only the game's own page may ask.
  const fromGame = (event) => event.senderFrame !== null && event.senderFrame.url.startsWith(new URL('.', GAME).href);
  ipcMain.handle('full-screen?', (event) => fromGame(event) && win.isFullScreen());
  ipcMain.on('full-screen', (event, on) => {
    if (fromGame(event)) setFullScreen(on === true);
  });
  ipcMain.on('quit', (event) => {
    if (fromGame(event)) app.quit();
  });
  // F11: full screen; F5: reload; Ctrl+Shift+I: the developer tools (for reports).
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      setFullScreen(!win.isFullScreen());
      event.preventDefault();
    } else if (input.key === 'F5') {
      win.webContents.reload();
      event.preventDefault();
    } else if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });
  // Links out of the game open in the browser, not in this window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void win.loadURL(GAME);
}

// One game at a time (two would write over each other's saves): a second start shows the first one's window.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(open);
  app.on('window-all-closed', () => app.quit());
} else app.quit();
