# -*- coding: utf-8 -*-
"""资料管家 MediaHub —— 发布分卷合并 / 一键安装（Python 版，仅用标准库）

为什么需要这个脚本？
  Gitee 单个 Release 附件上限 100MB，所以发布包被切成 part1 / part2 两个分卷。
  这两个 *.partN.rar **不是真正的 RAR 压缩包**，而是项目自定义的 MHPART 分卷格式，
  用 WinRAR / 7-Zip 双击打开会报错 —— 必须用本脚本合并还原。

分卷格式（MHPART v1）：
  "MHPART" + 01 00 00 00        6+4  字节魔数与格式版本
  uint32  分卷总数                    小端
  uint32  文件名长度                  小端（UTF-8 字节数）
  bytes   文件名                      UTF-8，例如 资料管家-Setup-1.3.8.exe
  bytes   保留 8 字节
  bytes   负载                       各分卷负载按顺序拼接即为完整文件

用法示例：
  python MediaHub-Setup-merge.py                                  # 下载最新分卷并合并
  python MediaHub-Setup-merge.py --tag v1.3.8                     # 指定版本
  python MediaHub-Setup-merge.py --parts a.part1.rar b.part2.rar  # 合并本地分卷
  python MediaHub-Setup-merge.py --install-dir "D:\\资料管家"        # 指定安装目录
  python MediaHub-Setup-merge.py --no-run                         # 只合并

可选：设 GITEE_TOKEN 环境变量可提高 Gitee API 调用额度（匿名也可用）。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request

REPO = "tang-changxu/media-manager"
API_ROOT = "https://gitee.com/api/v5/repos/%s" % REPO
MAGIC = b"MHPART" + bytes([1, 0, 0, 0])
MAGIC_LEN = 10
NAME_RESERVE = 8
USER_AGENT = "Mozilla/5.0 (MediaHub-Setup-merge)"


def log(msg):
    print("[资料管家] %s" % msg, flush=True)


def warn(msg):
    print("[资料管家] 警告：%s" % msg, flush=True)


# ---------------------------------------------------------------- 网络

def _open(url, timeout=60, no_proxy=False):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    if no_proxy:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        return opener.open(req, timeout=timeout)
    return urllib.request.urlopen(req, timeout=timeout)


def fetch_json(url, no_proxy=False):
    """取 JSON：先用系统代理，失败则自动绕过代理重试一次。"""
    try:
        with _open(url, 30, no_proxy) as r:
            return json.loads(r.read().decode("utf-8", "ignore"))
    except Exception as ex:
        if no_proxy:
            raise
        warn("连接失败（%s），改用直连重试…" % ex)
        with _open(url, 30, True) as r:
            return json.loads(r.read().decode("utf-8", "ignore"))


def download(url, dst, no_proxy=False, tries=3):
    name = os.path.basename(dst)
    for attempt in range(1, tries + 1):
        try:
            direct = no_proxy or attempt >= 2   # 第 2 次起绕过代理
            with _open(url, 60, direct) as r:
                total = int(r.headers.get("Content-Length") or 0)
                tmp = dst + ".part"
                got = 0
                t0 = time.time()
                with open(tmp, "wb") as f:
                    while True:
                        chunk = r.read(256 * 1024)
                        if not chunk:
                            break
                        f.write(chunk)
                        got += len(chunk)
                        if total:
                            pct = int(100 * got / total)
                            sys.stdout.write(
                                "\r[资料管家] 下载 %s  %3d%%  (%.1f / %.1f MB)"
                                % (name, pct, got / 1e6, total / 1e6))
                            sys.stdout.flush()
                sys.stdout.write("\n")
            if total and got != total:
                raise IOError("下载不完整：%d / %d 字节" % (got, total))
            os.replace(tmp, dst)
            log("下载完成：%s  %.1f MB" % (name, got / 1e6))
            return
        except Exception as ex:
            sys.stdout.write("\n")
            if attempt >= tries:
                raise SystemExit("下载 %s 失败：%s" % (name, ex))
            warn("第 %d 次下载失败（%s），重试…" % (attempt, ex))
            time.sleep(2 * attempt)


def resolve_release(tag, no_proxy=False):
    suffix = ""
    token = os.environ.get("GITEE_TOKEN", "").strip()
    if token:
        suffix = "?access_token=" + token

    if tag and tag != "latest":
        try:
            return fetch_json("%s/releases/tags/%s%s" % (API_ROOT, tag, suffix), no_proxy)
        except Exception:
            warn("按标签 %s 直查失败，回退到附件清单里筛选…" % tag)
        lst = fetch_json(API_ROOT + "/releases" + suffix, no_proxy)
        for rel in lst or []:
            if rel.get("tag_name") == tag:
                return rel
        raise SystemExit("远端找不到版本标签 %s" % tag)

    try:
        return fetch_json(API_ROOT + "/releases/latest" + suffix, no_proxy)
    except Exception as ex:
        warn("取最新 Release 失败（%s），回退到清单第一条…" % ex)
        lst = fetch_json(API_ROOT + "/releases" + suffix, no_proxy)
        if not lst:
            raise SystemExit("远端没有任何 Release")
        return lst[0]


# ---------------------------------------------------------------- 分卷

def find_magic(data):
    off = data.find(MAGIC)
    return off


def read_part(path):
    with open(path, "rb") as f:
        data = f.read()
    off = find_magic(data)
    if off < 0:
        raise SystemExit(
            "「%s」不是 MHPART 分卷（找不到 MHPART 头）。\n"
            "        注意：*.partN.rar 不是真正的 RAR 压缩包，用 WinRAR / 7-Zip 打不开是正常的，"
            "请用本脚本合并。" % os.path.basename(path))
    count, nlen = struct.unpack("<II", data[off + MAGIC_LEN: off + MAGIC_LEN + 8])
    name_off = off + MAGIC_LEN + 8
    start = name_off + nlen + NAME_RESERVE
    if nlen == 0 or nlen > 4096 or start >= len(data):
        raise SystemExit("「%s」的 MHPART 头损坏（文件名长度 %d）" % (os.path.basename(path), nlen))
    name = data[name_off: name_off + nlen].decode("utf-8")
    return {"path": path, "leaf": os.path.basename(path), "data": data,
            "name": name, "count": count, "start": start, "length": len(data) - start}


# ---------------------------------------------------------------- 主流程

def main(argv=None):
    ap = argparse.ArgumentParser(
        description="资料管家 MediaHub 发布分卷合并 / 一键安装",
        formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tag", default="latest", help="版本标签，如 v1.3.8；默认最新 Release")
    ap.add_argument("--dir", default="", help="分卷下载 / 合并输出目录，默认脚本所在目录")
    ap.add_argument("--parts", nargs="+", default=[], help="本地已有的分卷路径；给了就不再联网下载")
    ap.add_argument("--sha256", default="", help="期望的 SHA256，用于校验合并结果")
    ap.add_argument("--install-dir", default="", help="传给安装器的 /D= 安装目录")
    ap.add_argument("--no-run", action="store_true", help="只合并，不运行安装器")
    ap.add_argument("--no-proxy", action="store_true", help="强制直连（不走系统代理）")
    ap.add_argument("--force", action="store_true", help="已存在的分卷也重新下载")
    ap.add_argument("--keep-parts", action="store_true", help="合并后保留分卷")
    args = ap.parse_args(argv)

    # 也允许 "--parts a.rar,b.rar" 这种逗号写法（和 PowerShell 版保持一致）
    flat = []
    for p in args.parts:
        flat.extend([x.strip().strip('"') for x in p.split(",") if x.strip()])
    args.parts = flat

    out_dir = args.dir or os.path.dirname(os.path.abspath(__file__))
    os.makedirs(out_dir, exist_ok=True)

    part_paths = []
    if args.parts:
        for p in args.parts:
            if not os.path.isfile(p):
                raise SystemExit("找不到分卷文件：%s" % p)
            part_paths.append(os.path.abspath(p))
        log("使用本地分卷 %d 份" % len(part_paths))
    else:
        rel = resolve_release(args.tag, args.no_proxy)
        tag_name = rel.get("tag_name") or ""
        assets = [a for a in (rel.get("assets") or [])
                  if re.search(r"\.part\d+\.rar$", a.get("name") or "")]
        def part_no(a):
            return int(re.search(r"\.part(\d+)\.rar$", a["name"]).group(1))
        assets = sorted(assets, key=part_no)
        log("版本：%s    %s" % (tag_name, rel.get("name") or ""))
        if not assets:
            raise SystemExit("Release %s 里没有 partN.rar 分卷附件" % tag_name)
        for a in assets:
            dst = os.path.join(out_dir, a["name"])
            # 提前把分卷下到脚本同目录的人，这里会自动跳过重复下载
            if os.path.exists(dst) and not args.force:
                log("已存在，跳过下载：%s" % a["name"])
            else:
                log("下载 %s…" % a["name"])
                download(a["browser_download_url"], dst, args.no_proxy)
            part_paths.append(dst)

    infos = [read_part(p) for p in part_paths]
    out_name = infos[0]["name"]
    declared = infos[0]["count"]
    for i in infos:
        if i["name"] != out_name:
            raise SystemExit("分卷来自不同版本：\n        %s -> %s\n        %s -> %s"
                             % (infos[0]["leaf"], out_name, i["leaf"], i["name"]))
    if len(infos) != declared:
        warn("分卷数量为 %d，但头部声明应有 %d 份 —— 若合并结果无法运行，请检查是否漏下分卷"
             % (len(infos), declared))

    merged = os.path.join(out_dir, out_name)
    if os.path.exists(merged):
        os.remove(merged)
    log("开始合并…")
    with open(merged, "wb") as f:
        for i in infos:
            f.write(i["data"][i["start"]:])
            log("  + %s  %.1f MB" % (i["leaf"], i["length"] / 1e6))

    size = os.path.getsize(merged)
    h = hashlib.sha256()
    with open(merged, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    digest = h.hexdigest().upper()
    log("合并完成：%s" % merged)
    log("  大小：%d 字节" % size)
    log("  SHA256：%s" % digest)

    # 最低限度健全性检查：Windows 可执行文件必须以 MZ 开头
    with open(merged, "rb") as f:
        sig = f.read(2)
    if sig[:2] != b"MZ":
        raise SystemExit("合并结果不是有效的 Windows 可执行文件（缺少 MZ 头），"
                         "请确认分卷完整且来自同一版本")

    if args.sha256:
        if digest != args.sha256.replace(" ", "").upper():
            raise SystemExit("SHA256 不匹配：\n        期望：%s\n        实际：%s"
                             % (args.sha256.upper(), digest))
        log("SHA256 校验通过")

    if not args.keep_parts and not args.parts:
        for p in part_paths:
            try:
                os.remove(p)
            except OSError:
                pass
        log("已删除分卷（保留分卷请加 --keep-parts）")

    if args.no_run:
        log("已跳过运行安装器（--no-run）。安装程序：%s" % merged)
        return 0

    log("启动安装程序…（若被安全软件拦截，请在弹窗里允许，或参考 README 的「常见问题」）")
    cmd = [merged]
    if args.install_dir:
        log("安装目录：%s" % args.install_dir)
        cmd.append("/D=%s" % args.install_dir)
    if os.name == "nt":
        subprocess.Popen(cmd, close_fds=True)
    else:
        subprocess.Popen(cmd)
    log("已移交安装程序，按向导完成即可")
    return 0


if __name__ == "__main__":
    sys.exit(main())
