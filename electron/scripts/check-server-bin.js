#!/usr/bin/env node
/**
 * 打包前自检：确保 electron/server-bin 里该带的运行时都在。
 *
 * 为什么需要它：
 *   server-bin/ 是 .gitignore 的（二进制不入库，见 README 的获取方式），
 *   完全靠本机手动摆放。v1.3.7 那次发布就是漏掉了 server-bin/bin/，
 *   结果安装包从 158 MB 掉到 98 MB、视频缩略图直接不可用 —— 而且构建
 *   过程不会报任何错。这里把它变成"构建前硬失败"。
 *
 * 用法：npm run dist（见 package.json 的 scripts）
 */
const fs = require("fs");
const path = require("path");

const serverBin = path.join(__dirname, "..", "server-bin");

const required = [
  ["MediaHubServer.exe", "后端服务（PyInstaller 产物）"],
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
    "\nffmpeg/ffprobe 可从 https://registry.npmmirror.com/-/binary/ffmpeg-static/ " +
      "取（win32-x64），解压后放进 " +
      path.join(serverBin, "bin") +
      "\n打包路径应为 server-bin/bin/ffmpeg.exe 与 server-bin/bin/ffprobe.exe" +
      "（安装后对应 resources/server/bin/，见 app.py 的 _bin()）。\n"
  );
  process.exit(1);
}

console.log("[打包自检] server-bin 齐全：");
for (const [rel] of required) {
  const p = path.join(serverBin, rel);
  console.log(`  ✓ ${rel}  ${(fs.statSync(p).size / 1024 / 1024).toFixed(1)} MB`);
}
