#!/usr/bin/env node
/**
 * 打包前自检：确保 electron/server-bin 里该带的运行时都在，而且后端跟当前 app.py 是同步的。
 *
 * 为什么需要它：
 *   server-bin/ 是 .gitignore 的（二进制不入库，见 README 的获取方式），
 *   完全靠本机手动摆放，electron-builder 只是整包拷进安装包，不会替你重新编译。
 *   已经踩过两次坑：
 *     1) v1.3.7 那次发布漏掉 server-bin/bin/ —— 安装包从 158 MB 掉到 98 MB、
 *        视频缩略图直接不可用，而构建过程不报任何错；
 *     2) 后端比 app.py 旧一版 —— 客户端装上去后 APP_VERSION 还是上一版，
 *        应用内永远提示"发现新版本"，新版才有的功能（如 1.3.6 的来源分层）整个缺失。
 *   这里把两类问题都变成"构建前硬失败"。
 *
 * 用法：npm run dist（见 package.json 的 scripts）
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const electronDir = path.join(__dirname, "..");
const repoRoot = path.join(electronDir, "..");
const serverBin = path.join(electronDir, "server-bin");

const required = [
  ["MediaHubServer.exe", "后端服务（PyInstaller 产物，由 npm run build:server 生成）"],
  ["bin/ffmpeg.exe", "视频缩略图依赖"],
  ["bin/ffprobe.exe", "视频信息读取依赖"],
];

const missing = [];
for (const [rel, why] of required) {
  const p = path.join(serverBin, rel);
  if (!fs.existsSync(p)) {
    missing.push({ rel, why, p });
  }
}

if (missing.length) {
  console.error("\n[打包自检] server-bin 缺少必要文件，已中止打包：\n");
  for (const m of missing) {
    console.error(`  ✗ ${m.rel}  (${m.why})`);
    console.error(`      期望路径：${m.p}`);
  }
  console.error(
    "\n后端请用 `npm run build:server` 从当前 app.py 重新生成；" +
      "\nffmpeg/ffprobe 可从 https://registry.npmmirror.com/-/binary/ffmpeg-static/ 取（win32-x64），" +
      "\n解压后放进 " +
      path.join(serverBin, "bin") +
      "（安装后对应 resources/server/bin/，见 app.py 的 _bin()）。\n"
  );
  process.exit(1);
}

// 后端必须与当前 app.py 同步，否则装出来的客户端行为是旧版的
const appPy = path.join(repoRoot, "app.py");
const stampPath = path.join(serverBin, ".build-stamp.json");
let stampedOk = false;
let stampInfo = "";

if (!fs.existsSync(appPy)) {
  console.error(`[打包自检] 找不到 ${appPy}`);
  process.exit(1);
}
const appPySha256 = crypto.createHash("sha256").update(fs.readFileSync(appPy)).digest("hex");
const versionMatch = fs.readFileSync(appPy, "utf8").match(/APP_VERSION\s*=\s*"([^"]+)"/);
const appVersion = versionMatch ? versionMatch[1] : "?";

if (fs.existsSync(stampPath)) {
  const stamp = JSON.parse(fs.readFileSync(stampPath, "utf8"));
  stampedOk = stamp.appPySha256 === appPySha256;
  stampInfo = `stamp: appVersion=${stamp.appVersion || "?"} builtAt=${stamp.builtAt || "?"}`;
}

if (!stampedOk) {
  console.error("\n[打包自检] server-bin 里的后端不是由当前 app.py 构建的，已中止打包：\n");
  console.error(`  app.py 当前 SHA256 : ${appPySha256}`);
  console.error(`  app.py 当前版本    : ${appVersion}`);
  if (!fs.existsSync(stampPath)) {
    console.error("  .build-stamp.json  : 不存在（说明这份后端不是用 npm run build:server 生成的）");
  } else {
    const stamp = JSON.parse(fs.readFileSync(stampPath, "utf8"));
    console.error(`  .build-stamp.json  : appPySha256=${stamp.appPySha256} appVersion=${stamp.appVersion}`);
  }
  console.error(
    "\n  不重新打包直接发布的话，客户端的行为会是旧版的：" +
      "\n  应用内会一直提示有新版本、新版才有的功能会整个缺失。" +
      "\n  请先执行： npm run build:server\n"
  );
  process.exit(1);
}

console.log("[打包自检] server-bin 齐全且与 app.py 同步：");
console.log(`  ✓ app.py 版本 ${appVersion}`);
for (const [rel] of required) {
  const p = path.join(serverBin, rel);
  console.log(`  ✓ ${rel}  ${(fs.statSync(p).size / 1024 / 1024).toFixed(1)} MB`);
}
console.log(`  ✓ ${stampInfo}`);
