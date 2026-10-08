// 资料管家 MediaHub — 桌面壳
// 职责：拉起内置后端服务（PyInstaller MediaHubServer.exe），用无边框窗口加载界面，
//       mac 红绿灯通过 IPC 控制窗口（关闭/最小化/最大化）。
const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require("electron");
const { spawn } = require("child_process");
const net = require("net");
const http = require("http");
const path = require("path");
const fs = require("fs");

// ---------------- 内存优化（不可失去功能） ----------------
// 渲染进程 V8 堆上限（默认可达 4GB 预留，压到 256MB 足够 UI 使用）
app.commandLine.appendSwitch("js-flags", "--max-old-space-size=256 --max-semi-space-size=16");
// 禁用后台节流相关以外的多余服务，降低常驻
app.commandLine.appendSwitch("disable-features",
  "MediaRouter,OptimizationHints,Translate");
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("disable-component-update");
app.commandLine.appendSwitch("disable-domain-reliability");
app.commandLine.appendSwitch("no-pings");
// 内存优化（实测有效）：禁用不需要的独立进程，合并到主进程
app.commandLine.appendSwitch("in-process-gpu");            // GPU 进程合并进主进程（省 ~50-90MB）
app.commandLine.appendSwitch("disable-gpu-compositing");   // 减少 GPU 合成缓存
app.commandLine.appendSwitch("disable-dev-shm-usage");     // 不占共享内存段

// ---- 调试端口：内置自动分配，不用任何人指定 ----
// --remote-debugging-port=0 让 Chromium **自己挑一个空闲端口**（写进 userData/DevToolsActivePort），
// 所以永远不会和别人抢 9222/9223；实际端口由下面 readDebugPort() 读出并写进 ports.json。
// 想关掉：设环境变量 MEDIAHUB_NO_DEBUG=1。
if (process.env.MEDIAHUB_NO_DEBUG !== "1" &&
    !app.commandLine.getSwitchValue("remote-debugging-port")) {
  app.commandLine.appendSwitch("remote-debugging-port", "0");
}

// ---- 端口自动分配：用户不需要指定任何端口 ----
// 后端端口优先 8765（保持习惯）；若已被别的程序占用，自动换一个空闲端口。
// 结果写到 %APPDATA%\MediaHub\ports.json，外部工具（含 AI 排障）直接读它，不必猜。
const PORTS_FILE = path.join(app.getPath("appData"), "MediaHub", "ports.json");
let PORT = 8765;
let URL_ = "http://127.0.0.1:" + PORT;

function portFree(p) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(p, "127.0.0.1");
  });
}

function pickFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
  });
}

async function choosePort() {
  if (await probeAt("http://127.0.0.1:8765/api/status")) return 8765;  // 8765 上就是我们的后端
  if (await portFree(8765)) return 8765;                             // 空着 → 照旧用 8765
  const p = await pickFreePort();                                    // 被别人占了 → 自己挑一个
  console.log("[mediahub] 8765 被占用，后端改用端口 " + p);
  return p;
}

// Chromium 把"实际用的调试端口"写在 userData/DevToolsActivePort（第一行就是端口号）
function readDebugPort() {
  try {
    const f = path.join(app.getPath("userData"), "DevToolsActivePort");
    const first = String(require("fs").readFileSync(f, "utf8")).split(/\r?\n/)[0].trim();
    if (/^\d+$/.test(first) && first !== "0") return first;
  } catch (e) {}
  const sw = app.commandLine.getSwitchValue("remote-debugging-port") || "";
  return sw === "0" ? "" : sw;
}

function writePortsFile() {
  const dbg = readDebugPort();
  try {
    require("fs").mkdirSync(path.dirname(PORTS_FILE), { recursive: true });
    require("fs").writeFileSync(PORTS_FILE, JSON.stringify({
      backend: PORT,
      debug: dbg,
      ui: URL_,
      pid: process.pid,
      version: app.getVersion(),
      at: new Date().toISOString(),
    }, null, 2), "utf8");
  } catch (e) {}
  // DevToolsActivePort 有时晚一两秒才落盘 → 短轮询补齐（最多 ~15 秒）
  writePortsFile._n = (writePortsFile._n || 0) + 1;
  if (!dbg && writePortsFile._n < 12) {
    clearTimeout(writePortsFile._t);
    writePortsFile._t = setTimeout(writePortsFile, 1200);
  }
}
let win = null;
let tray = null;
let serverProc = null;
let quitting = false;      // 用户主动退出（红绿灯关闭 = 退出；点 X 也退，托盘提供"隐藏到托盘"）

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
      MEDIAHUB_PORT: String(PORT),        // 告诉后端用哪个端口（8765 被占时会变）
    }),
  });
  serverProc.on("exit", (code) => {
    serverProc = null;
    // 看门狗自杀（exit 9）= 服务挂死自动重启；窗口还开着就拉起新服务并刷新
    if (code === 9 && win && !win.isDestroyed() && !quitting) {
      ensureServer().then(() => {
        if (win && !win.isDestroyed()) win.reload();
      });
    }
  });
}

// 检查某个地址上的服务是否为"我们的后端"（而不是来历不明的占用）
function probeAt(url) {
  return new Promise((resolve) => {
    const req = http.get(url + "/api/status", (r) => {
      let d = "";
      r.on("data", (c) => (d += c));
      r.on("end", () => resolve(r.statusCode === 200 && d.includes("scanning")));
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1200, () => { req.destroy(); resolve(false); });
  });
}

function probe() {
  return probeAt(URL_);
}

async function ensureServer() {
  if (!(await probe())) {               // 当前地址上没有我们的后端 → 挑端口
    PORT = await choosePort();
    URL_ = "http://127.0.0.1:" + PORT;
  }
  if (await probe()) { writePortsFile(); return; }   // 已有健康实例（例如用户单独开着后端）
  startServer();
  for (let i = 0; i < 75; i++) {
    if (await probe()) { writePortsFile(); return; }
    await new Promise((r) => setTimeout(r, 400));
  }
  // 服务起不来：杀掉可能在的半死实例，换个端口再试最后一轮
  try {
    spawn("taskkill", ["/F", "/IM", "MediaHubServer.exe"], { windowsHide: true, stdio: "ignore" });
  } catch (e) {}
  PORT = await choosePort();
  URL_ = "http://127.0.0.1:" + PORT;
  startServer();
  for (let i = 0; i < 50; i++) {
    if (await probe()) { writePortsFile(); return; }
    await new Promise((r) => setTimeout(r, 400));
  }
  writePortsFile();                     // 起不来也写一次，方便排障时看到端口
}

function createTray() {
  if (tray) return;
  const iconPath = path.join(__dirname, "tray.png");
  let img = nativeImage.createFromPath(iconPath);
  if (img.isEmpty()) img = nativeImage.createFromPath(path.join(__dirname, "icon.ico"));
  tray = new Tray(img.resize({ width: 16, height: 16 }));
  const menu = Menu.buildFromTemplate([
    { label: "打开资料管家", click: () => showWin() },
    { type: "separator" },
    { label: "重新扫描所有磁盘", click: () => {
        try { http.get(URL_ + "/api/scan"); } catch (e) {}
        showWin();
      } },
    { label: "清空数据缓存（缩略图）", click: () => {
        showWin();
      } },
    { type: "separator" },
    { label: "退出资料管家", click: () => { quitting = true; killServer(); app.quit(); } },
  ]);
  tray.setToolTip("资料管家 MediaHub — 在后台运行，双击打开");
  tray.setContextMenu(menu);
  tray.on("double-click", () => showWin());
  tray.on("click", () => showWin());
}

function showWin() {
  if (!win || win.isDestroyed()) { createWindow(); return; }
  if (win.isMinimized()) win.restore();
  // 关窗时会导航到 about:blank 释放页面资源再隐藏 → 恢复时必须重新加载界面。
  // ⚠ webContents.getURL() 是**同步返回字符串**、没有 .then()。早先按 Promise 写，
  //   这里会直接抛异常，下面的 win.show() 永远执行不到 —— 表现就是"关窗后点托盘/图标
  //   都拉不起来，只能整个退出重开"。别再改回 Promise 写法。
  try {
    const u = win.webContents.getURL();
    if (!u || u === "about:blank") win.loadURL(URL_);
  } catch (err) {
    try { win.loadURL(URL_); } catch (err2) {}
  }
  win.show();
  win.focus();
}

function killServer() {
  if (serverProc) {
    try { serverProc.kill(); } catch (e) {}
    serverProc = null;
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1560,
    height: 980,
    minWidth: 1080,
    minHeight: 680,
    frame: false,                       // 无边框：mac 红绿灯就是唯一的窗口控制
    roundedCorners: false,              // 关闭圆角（新版本 Electron 生效）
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
  win.once("ready-to-show", () => {
    win.show();                          // 立即可见：绝不出现"看不见关不掉"的窗口
    // AppUserModelID 已在 app 级注册；再通过窗口属性补一次（部分 Win11 构建需要）
    try { win.setAppDetails && win.setAppDetails({ appId: "com.mediahub.app" }); } catch (e) {}
    hardenWindowChrome();
    setTimeout(hardenWindowChrome, 1500);   // 窗口句柄就绪后再补一次
  });
  win.on("close", (e) => {
    if (quitting) return;                 // 真退出流程，不拦截
    // 低内存模式（MEDIAHUB_LOW_MEM=1）：关闭窗口 = 整个应用退出（Electron 占用归零，
    // 后台不保留任何进程；重开应用约 2-3 秒）。默认模式：隐藏到托盘（热启动 <1 秒）。
    if (process.env.MEDIAHUB_LOW_MEM === "1") {
      quitting = true;
      killServer();
      app.quit();
      return;
    }
    e.preventDefault();
    // 默认模式：导航到空白页释放页面资源后隐藏，托盘常驻（热启动）
    const w = win;
    try {
      w.webContents.loadURL("about:blank");
      w.hide();
      setTimeout(() => {
        try { w.webContents.session.clearCache(); } catch (err) {}
      }, 800);
    } catch (err) {
      try { w.hide(); } catch (e2) {}
    }
  });
  win.on("closed", () => { win = null; });
}

// Win11 直接通过 DWM 关掉圆角与彩色描边：窗口边缘 = 纯白直角
function hardenWindowChrome() {
  if (process.platform !== "win32") return;
  try {
    const fs = require("fs");
    const os = require("os");
    const ps1 = path.join(os.tmpdir(), "mediahub-chrome.ps1");
    fs.writeFileSync(ps1, [
      "Add-Type -TypeDefinition @'",
      "using System;",
      "using System.Runtime.InteropServices;",
      "public class MhDwm {",
      "  [DllImport(\"dwmapi.dll\")]",
      "  public static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int s);",
      "}",
      "'@",
      "$procs = Get-Process -Name '资料管家' -ErrorAction SilentlyContinue",
      "foreach ($p in $procs) {",
      "  if ($p.MainWindowHandle -eq 0) { continue }",
      "  $corner = 1; $border = -2",          // 1=DONOTROUND, -2=DWMWA_COLOR_NONE
      "  [MhDwm]::DwmSetWindowAttribute($p.MainWindowHandle, 33, [ref]$corner, 4) | Out-Null",
      "  [MhDwm]::DwmSetWindowAttribute($p.MainWindowHandle, 34, [ref]$border, 4) | Out-Null",
      "}",
    ].join("\r\n"), "utf8");
    spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1],
      { windowsHide: true, stdio: "ignore" });
  } catch (e) {}
}

ipcMain.on("win-control", (e, cmd) => {
  if (!win) return;
  if (cmd === "close") win.close();
  else if (cmd === "min") win.minimize();
  else if (cmd === "max") win.isMaximized() ? win.unmaximize() : win.maximize();
});

// 把界面里的文件拖到系统里（资源管理器 / 其它程序 / 浏览器的上传区）。
// 网页的 HTML5 拖拽只能在页面内部生效、出不了应用窗口；必须由主进程发起一次真正的
// 系统拖拽（webContents.startDrag）。落到系统里就是标准的文件拖放，任何程序都能接。
ipcMain.on("drag-file", (e, paths) => {
  const files = (Array.isArray(paths) ? paths : [paths]).filter(
    (p) => typeof p === "string" && p
  );
  // 诊断日志：拖拽出问题时能直接在 %TEMP%\mediahub-drag.log 看到发生了什么
  const diag = (msg) => {
    try {
      require("fs").appendFileSync(
        path.join(require("os").tmpdir(), "mediahub-drag.log"),
        new Date().toISOString() + " " + msg + "\n"
      );
    } catch (err) {}
  };
  if (!files.length) return diag("空路径，忽略");
  let icon = null;
  try {
    icon = nativeImage.createFromPath(path.join(__dirname, "tray.png"));
    if (icon.isEmpty()) icon = nativeImage.createFromPath(path.join(__dirname, "icon.ico"));
    if (icon.isEmpty()) icon = null;
  } catch (err) {
    icon = null;
  }
  if (!icon) diag("警告：图标读不出来，startDrag 可能静默失败");
  try {
    // files 会覆盖 file；file 一起给是为了兼容只认它的旧版本
    e.sender.startDrag({ file: files[0], files, icon: icon || nativeImage.createEmpty() });
    diag("startDrag 已调用: files=" + files.length + " first=" + files[0]);
  } catch (err) {
    diag("startDrag 抛异常: " + (err && err.message));
  }
});

// ---------------- 手动拖拽（无边框 + 最大化都能拖） ----------------
let dragState = null;

ipcMain.on("drag-start", (e, { screenX, screenY }) => {
  if (!win) return;
  if (win.isMaximized()) {
    // 最大化时开始拖动：先还原，并把窗口按鼠标相对位置摆好，视觉无跳变
    const b = win.getBounds();
    const relX = Math.min(1, Math.max(0, screenX / Math.max(b.width, 1)));
    win.unmaximize();
    const nb = win.getBounds();
    const newX = Math.round(screenX - nb.width * relX);
    const newY = Math.round(screenY - 26);
    win.setBounds({ x: newX, y: newY, width: nb.width, height: nb.height });
    dragState = { ox: newX, oy: newY, sx: screenX, sy: screenY };
    return;
  }
  const b = win.getBounds();
  dragState = { ox: b.x, oy: b.y, sx: screenX, sy: screenY };
});

ipcMain.on("drag-move", (e, { screenX, screenY }) => {
  if (!win || !dragState) return;
  win.setBounds({
    x: Math.round(dragState.ox + (screenX - dragState.sx)),
    y: Math.round(dragState.oy + (screenY - dragState.sy)),
  });
});

ipcMain.on("drag-end", () => { dragState = null; });

// 任务栏/托盘角标挂载：显式注册 AppUserModelID（无边框窗口在 Win11 的已知问题）
app.setAppUserModelId("com.mediahub.app");

// 单实例锁：重复启动时聚焦已有窗口并退出新进程（杜绝双实例互相打架）
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    // 走 showWin()：它同时处理"最小化恢复 / about:blank 重新加载 / 显示并聚焦"。
    // 以前这里只 show+focus，窗口内容还是关窗时留下的 about:blank → 出现空白窗口。
    showWin();
  });

  app.whenReady().then(async () => {
    // 窗口先出来（用户立刻看到应用），服务在后台并行拉起；页面自带加载提示
    createWindow();
    createTray();
    await ensureServer();
    if (win && !win.isDestroyed()) win.reload();   // 服务就绪后刷新到正常界面
  });

  // 渲染/主进程崩溃不让窗口无声消失：重建窗口
  process.on("uncaughtException", (err) => {
    try { require("fs").appendFileSync(path.join(__dirname, "shell-crash.log"),
      new Date().toISOString() + " " + (err && err.stack || err) + "\n"); } catch (e) {}
    if (win && !win.isDestroyed()) return;
    try { createWindow(); } catch (e) {}
  });
}

app.on("before-quit", () => {
  quitting = true;
  killServer();
});

app.on("window-all-closed", () => {
  // 托盘常驻模式下不自动退出；只有托盘菜单"退出"或 quitting 才结束
  if (quitting) {
    killServer();
    app.quit();
  }
});

// 兜底：正常退出信号之外，确保没有残留的后端进程占用 8765（僵尸实例是卡死根源）
app.on("quit", () => {
  try {
    spawn("taskkill", ["/F", "/IM", "MediaHubServer.exe"], { windowsHide: true, stdio: "ignore" });
  } catch (e) {}
});
