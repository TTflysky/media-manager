const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  win: (cmd) => ipcRenderer.send("win-control", cmd),
});
