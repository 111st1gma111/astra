const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  runSteps: (steps) => ipcRenderer.invoke('steps:run', steps),
  setActivity: (text) => ipcRenderer.send('rpc:activity', text),
  anim: (name) => ipcRenderer.send('companion:anim', name),
  toggleCompanion: (on) => ipcRenderer.send('companion:toggle', on),
  onAnim: (cb) => ipcRenderer.on('companion:anim', (_, n) => cb(n)),
  onSpeak: (cb) => ipcRenderer.on('speak', (_, t) => cb(t)),
  onHotkey: (cb) => ipcRenderer.on('hotkey', (_, id) => cb(id)),
  onPtt: (cb) => ipcRenderer.on('ptt', () => cb()),
  openExternal: (u) => ipcRenderer.send('open:url', u)
});
