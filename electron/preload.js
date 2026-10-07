const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  win: (cmd) => ipcRenderer.send("win-control", cmd),
  // 手动拖拽：最大化窗口也能拖动（app-region: drag 在最大化时失效的替代方案）
  dragStart: (screenX, screenY) => ipcRenderer.send("drag-start", { screenX, screenY }),
  dragMove: (screenX, screenY) => ipcRenderer.send("drag-move", { screenX, screenY }),
  dragEnd: () => ipcRenderer.send("drag-end"),
});
