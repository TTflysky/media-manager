#!/usr/bin/env node
/**
 * 从当前 app.py 重新打包后端，并放进 electron/server-bin/。
 *
 * 为什么必须有这一步：
 *   electron/server-bin/ 是 .gitignore 的（二进制不入库，靠手工摆放），
 *   而 electron-builder 只是把它整包拷进安装包 —— 不会替你重新编译 app.py。
 *   于是"server-bin 里的 MediaHubServer.exe 比 app.py 旧"成了一个静默坑：
 *   客户端装上去之后行为是旧版的（例如 APP_VERSION 还是上一版，
 *   导致应用内永远提示"发现新版本"；1.3.6 才有的"来源分层"也整个缺失）。
 *
 * 用法：npm run build:server   （会自动记录 app.py 的 SHA256 到 .build-stamp.json）
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const electronDir = path.join(__dirname, "..");
const repoRoot = path.join(electronDir, "..");
const serverBin = path.join(electronDir, "server-bin");
const distExe = path.join(repoRoot, "dist", "MediaHubServer.exe");
const targetExe = path.join(serverBin, "MediaHubServer.exe");
const specFile = "MediaHubServer.spec";

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

if (!fs.existsSync(path.join(repoRoot, specFile))) {
  console.error(`[build:server] 找不到 ${specFile}（应在仓库根目录）`);
  process.exit(1);
}

console.log(`[build:server] PyInstaller 打包中：${specFile}`);
const r = spawnSync(
  process.platform === "win32" ? "python" : "python3",
  ["-m", "PyInstaller", "--noconfirm", "--clean", specFile],
  { cwd: repoRoot, stdio: "inherit" }
);
if (r.status !== 0) {
  console.error(`[build:server] PyInstaller 失败（exit ${r.status}）`);
  process.exit(r.status || 1);
}
if (!fs.existsSync(distExe)) {
  console.error(`[build:server] 打包结束但没找到 ${distExe}`);
  process.exit(1);
}

fs.mkdirSync(serverBin, { recursive: true });
fs.copyFileSync(distExe, targetExe);

const appPy = path.join(repoRoot, "app.py");
const appPySha256 = sha256(appPy);
const versionMatch = fs.readFileSync(appPy, "utf8").match(/APP_VERSION\s*=\s*"([^"]+)"/);
fs.writeFileSync(
  path.join(serverBin, ".build-stamp.json"),
  JSON.stringify(
    {
      appPySha256,
      appVersion: versionMatch ? versionMatch[1] : null,
      builtAt: new Date().toISOString(),
      sourceExe: path.relative(electronDir, targetExe),
    },
    null,
    2
  ) + "\n"
);

console.log(
  `[build:server] 完成：${path.relative(repoRoot, targetExe)}  ` +
    `${(fs.statSync(targetExe).size / 1024 / 1024).toFixed(1)} MB  ` +
    `app.py 版本=${versionMatch ? versionMatch[1] : "?"}`
);
