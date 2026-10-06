// electron-builder afterPack：对体积大头做 UPX 压缩，使安装包 < 100MB（Gitee 附件上限）
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

module.exports = async function (context) {
  const dir = context.appOutDir;
  const upx = path.join(__dirname, "..", "bin", "upx", "upx-4.2.4-win64", "upx.exe");
  if (!fs.existsSync(upx)) {
    console.warn("afterPack: UPX 不存在，跳过压缩");
    return;
  }
  const targets = [
    path.join(dir, "资料管家.exe"),
    path.join(dir, "resources", "server", "bin", "ffmpeg.exe"),
    path.join(dir, "resources", "server", "bin", "ffprobe.exe"),
    path.join(dir, "resources", "server", "MediaHubServer.exe"),
  ];
  for (const t of targets) {
    if (!fs.existsSync(t)) continue;
    try {
      execSync(`"${upx}" -q --force --best "${t}"`, { stdio: "inherit" });
    } catch (e) {
      console.warn("afterPack: 压缩失败(跳过):", path.basename(t));
    }
  }
  console.log("afterPack: UPX 压缩完成");
};
