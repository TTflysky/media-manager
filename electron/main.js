// 资料管家 MediaHub — 桌面壳
// 职责：拉起内置后端服务（PyInstaller MediaHubServer.exe），用无边框窗口加载界面，
//       mac 红绿灯通过 IPC 控制窗口（关闭/最小化/最大化）。
const { app, BrowserWindow, ipcMain } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const PORT = 8765;
const URL_ = "http://127.0.0.1:" + PORT;
let win = null;
let serverProc = null;
let quitting = false;

function serverExe() {
  // 打包后：resources/server/MediaHubServer.exe；开发：electron/server-bin/
  const packed = path.join(process.resourcesPath || "", "server", "MediaHubServer.exe");
  const dev = path.join(__dirname, "server-bin", "MediaHubServer.exe");
  try {
    if (require("fs").existsSync(packed)) return packed;
  } catch (e) {}
  return dev;
}

function startServer() {
  const exe = serverExe();
  if (!require("fs").existsSync(exe)) return;
  serverProc = spawn(exe, [], {
    windowsHide: true,
    env: Object.assign({}, process.env, {
      MEDIAHUB_SERVER_ONLY: "1",
      MEDIAHUB_NO_BROWSER: "1",
    }),
  });
  serverProc.on("exit", () => { serverProc = null; });
}

function waitServer(tries) {
  return new Promise((resolve) => {
    const tick = (n) => {
      http.get(URL_ + "/api/status", (r) => resolve(true)).on("error", () => {
        if (n <= 0) return resolve(false);
        setTimeout(() => tick(n - 1), 400);
      });
    };
    tick(tries);
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1560,
    height: 980,
    minWidth: 1080,
    minHeight: 680,
    frame: false,                       // 无边框：mac 红绿灯就是唯一的窗口控制
    backgroundColor: "#f5f5f7",
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setMenuBarVisibility(false);
  win.loadURL(URL_);
  win.on("closed", () => { win = null; });
}

ipcMain.on("win-control", (e, cmd) => {
  if (!win) return;
  if (cmd === "close") win.close();
  else if (cmd === "min") win.minimize();
  else if (cmd === "max") win.isMaximized() ? win.unmaximize() : win.maximize();
});

app.whenReady().then(async () => {
  startServer();
  await waitServer(75);                 // 最多等 30 秒后端起来
  createWindow();
});

app.on("before-quit", () => {
  quitting = true;
  if (serverProc) {
    try { serverProc.kill(); } catch (e) {}
  }
});

app.on("window-all-closed", () => {
  quitting = true;
  if (serverProc) {
    try { serverProc.kill(); } catch (e) {}
  }
  app.quit();
});
