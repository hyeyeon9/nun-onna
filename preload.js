const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('snowBridge', {
  onSettings: (cb) => ipcRenderer.on('settings', (_e, s) => cb(s)),
  onCursor: (cb) => ipcRenderer.on('cursor', (_e, p) => cb(p)),
});
