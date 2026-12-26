const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pitchNative', {
  words: {
    prepare(onProgress) {
      const h = (_e, p) => onProgress(p);
      ipcRenderer.on('words:progress', h);
      return ipcRenderer.invoke('words:prepare').finally(() => ipcRenderer.removeListener('words:progress', h));
    },
    run: x => ipcRenderer.invoke('words:run', x)
  }
});
