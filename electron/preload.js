const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  win: (cmd) => ipcRenderer.send("win-control", cmd),
  // 手动拖拽：最大化窗口也能拖动（app-region: drag 在最大化时失效的替代方案）
  dragStart: (screenX, screenY) => ipcRenderer.send("drag-start", { screenX, screenY }),
  dragMove: (screenX, screenY) => ipcRenderer.send("drag-move", { screenX, screenY }),
  dragEnd: () => ipcRenderer.send("drag-end"),

  // 把文件拖到系统里：由主进程发起真正的系统拖拽（网页拖拽出不了应用窗口）
  startDragFile: (paths) => ipcRenderer.send("drag-file", paths),
  // 取拖进来的 File 的真实磁盘路径。Electron 32 起 File.path 被移除，改用 webUtils；
  // 这里做成可选能力，前端拿不到就回退到页面内的 mh-ids（见 static/app.js 的 droppedPaths）
  pathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file) || "";
    } catch (err) {
      return "";
    }
  },
});
