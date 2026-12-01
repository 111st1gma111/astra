const { app, BrowserWindow, Tray, Menu, ipcMain, globalShortcut, shell, screen, nativeImage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

const DEFAULTS = {
  theme: 'cream', accent: '#e8b84a', wake: 'лайра', companion: true, discordId: '',
  ai: { url: 'https://api.openai.com/v1', key: '', model: 'gpt-4o-mini', persona: 'Ты — Лайра, дружелюбный голосовой ассистент. Отвечай коротко.' },
  voice: { rate: 1, volume: 1, pttKey: 'F9', voiceName: '' },
  commands: [{
    id: 'study', name: 'Режим учёбы', phrase: 'режим учёбы', hotkey: 'Ctrl+Alt+L',
    steps: [
      { type: 'kill', value: 'Discord' },
      { type: 'url', value: 'https://www.youtube.com/results?search_query=lofi+hip+hop+radio' },
      { type: 'if_hour', value: '22' },
      { type: 'anim', value: 'dance' },
      { type: 'speak', value: 'Фокус включён, Discord закрыт, лофи играет' }
    ]
  }]
};

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = DEFAULTS;
function load() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { settings = DEFAULTS; }
}
function save(s) { settings = s; fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); }

let win, overlay, tray, rpc, rpcReady = false, quitting = false;

function createMain() {
  win = new BrowserWindow({
    width: 1100, height: 720, minWidth: 820, minHeight: 560, title: 'Lyra', backgroundColor: '#f3ead3',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: true }
  });
  win.loadFile('renderer/index.html');
  win.on('close', (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function createOverlay() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  overlay = new BrowserWindow({
    width: 280, height: 400, x: width - 300, y: height - 400,
    transparent: true, frame: false, resizable: false, skipTaskbar: true, focusable: false,
    alwaysOnTop: true, hasShadow: false, title: 'Lyra Companion',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: true }
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile('renderer/companion.html');
  if (!settings.companion) overlay.hide();
}

function startRpc() {
  if (!settings.discordId) return;
  try {
    const RPC = require('discord-rpc');
    rpc = new RPC.Client({ transport: 'ipc' });
    rpc.on('ready', () => { rpcReady = true; setActivity('Готова помогать'); });
    rpc.login({ clientId: settings.discordId }).catch(() => {});
  } catch { /* discord-rpc не установлен или Discord закрыт */ }
}
function setActivity(text) {
  if (!rpcReady || !rpc) return;
  rpc.setActivity({ details: 'Голосовой ассистент Lyra', state: text || 'Готова помогать', startTimestamp: new Date(), instance: false }).catch(() => {});
}

function registerHotkeys() {
  globalShortcut.unregisterAll();
  for (const c of settings.commands) {
    if (!c.hotkey) continue;
    try { globalShortcut.register(c.hotkey, () => win && win.webContents.send('hotkey', c.id)); } catch {}
  }
  if (settings.voice.pttKey) {
    try { globalShortcut.register(settings.voice.pttKey, () => win && win.webContents.send('ptt')); } catch {}
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function runSteps(steps) {
  const log = [];
  for (const s of steps) {
    try {
      if (s.type === 'kill') {
        const exe = s.value.endsWith('.exe') ? s.value : s.value + '.exe';
        await new Promise((res) => execFile('taskkill', ['/IM', exe, '/F'], { windowsHide: true }, () => res()));
        log.push('Закрыто: ' + s.value);
      } else if (s.type === 'url') { await shell.openExternal(s.value); log.push('Открыто: ' + s.value); }
      else if (s.type === 'launch') { await shell.openPath(s.value); log.push('Запущено: ' + s.value); }
      else if (s.type === 'delay') { await sleep(Number(s.value) * 1000 || 0); log.push('Пауза ' + s.value + ' c'); }
      else if (s.type === 'notify') { new Notification({ title: 'Lyra', body: s.value }).show(); }
      else if (s.type === 'anim') { overlay && overlay.webContents.send('companion:anim', s.value); }
      else if (s.type === 'speak') { win && win.webContents.send('speak', s.value); log.push(s.value); }
      else if (s.type === 'if_hour') {
        if (new Date().getHours() < Number(s.value)) { log.push('Условие не выполнено (час < ' + s.value + ')'); break; }
        log.push('Условие выполнено: час ≥ ' + s.value);
      }
    } catch (e) { log.push('Ошибка: ' + e.message); }
  }
  return log;
}

app.whenReady().then(() => {
  load();
  app.setAppUserModelId('local.lyra.assistant');
  createMain(); createOverlay(); startRpc(); registerHotkeys();

  const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMklEQVR4nGP8z8Dwn4EIwESMolGFxChiYGBg+M9AgwDGQY0kXWMQMyBqgBEDBgYGAAAHeAkB0iXdCwAAAABJRU5ErkJggg==');
  tray = new Tray(icon);
  tray.setToolTip('Lyra');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть', click: () => win.show() },
    { label: 'Показать/скрыть компаньона', click: () => { overlay.isVisible() ? overlay.hide() : overlay.show(); } },
    { type: 'separator' },
    { label: 'Выход', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('click', () => win.show());

  ipcMain.handle('settings:get', () => settings);
  ipcMain.handle('settings:save', (_, s) => { save(s); registerHotkeys(); return true; });
  ipcMain.handle('steps:run', (_, steps) => runSteps(steps));
  ipcMain.on('rpc:activity', (_, t) => setActivity(t));
  ipcMain.on('companion:anim', (_, n) => overlay && overlay.webContents.send('companion:anim', n));
  ipcMain.on('companion:toggle', (_, on) => { on ? overlay.show() : overlay.hide(); });
  ipcMain.on('open:url', (_, u) => { if (/^https?:\/\//.test(u)) shell.openExternal(u); });
});

app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
if (!app.requestSingleInstanceLock()) app.quit();
