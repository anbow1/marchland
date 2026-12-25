// What the game may ask of its window (src/ui/shell.ts): full screen or not, and to be closed.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('marchlandShell', {
  isFullScreen: () => ipcRenderer.invoke('full-screen?'),
  setFullScreen: (on) => ipcRenderer.send('full-screen', on === true),
  quit: () => ipcRenderer.send('quit'),
});
