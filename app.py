# -*- coding: utf-8 -*-
"""资料管家 MediaHub (Demo)

本地图片 / 视频资料管理器（macOS Finder 风格界面）：
  - 启动后自动扫描所有磁盘分区，后台建立媒体索引（带缓存，二次启动秒开）
  - 按类型 / 大小 / 日期 / 文件夹浏览，支持搜索、排序、多选
  - Quick Look 大图预览（图片直接看，视频流媒体播放）
  - 复制 / 剪切 / 粘贴 / 拖拽移动 / 回收站删除，跨盘可用
  - 文件夹视图实时列出磁盘内容

运行: python app.py   浏览器会自动打开 http://127.0.0.1:8765
"""
import atexit
import hashlib
import io
import json
import os
import re
import shutil
import string
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

from flask import Flask, abort, jsonify, request, send_file
from PIL import Image, ImageOps

try:
    import psutil
except ImportError:
    psutil = None
try:
    from send2trash import send2trash
except ImportError:
    send2trash = None
try:
    from watchdog.observers import Observer
    from watchdog.events import FileSystemEventHandler
except ImportError:
    Observer = None
    FileSystemEventHandler = None

APP_NAME = "资料管家 MediaHub"
HOST = "127.0.0.1"
PORT = int(os.environ.get("MEDIAHUB_PORT", "8765"))
# PyInstaller 打包后：ROOT = exe 所在目录（可写，放 .cache/bin），BUNDLE_DIR = 资源目录（static）
if getattr(sys, "frozen", False):
    ROOT = os.path.dirname(sys.executable)
    BUNDLE_DIR = getattr(sys, "_MEIPASS", ROOT)
else:
    ROOT = os.path.dirname(os.path.abspath(__file__))
    BUNDLE_DIR = ROOT

# 用户数据目录（索引/缩略图/设置/标签）：与程序目录分离，更新/重装永不丢失。
# 可用 MEDIAHUB_DATA 覆盖；源码运行保持在项目 .cache 下。
if os.environ.get("MEDIAHUB_DATA"):
    DATA_DIR = os.environ.get("MEDIAHUB_DATA")
elif getattr(sys, "frozen", False):
    DATA_DIR = os.path.join(os.environ.get("APPDATA") or os.path.expanduser("~"), "MediaHub")
else:
    DATA_DIR = os.path.join(ROOT, ".cache")
os.makedirs(DATA_DIR, exist_ok=True)


def _migrate_legacy_cache():
    """旧版本把数据放在程序目录 .cache/ 下；首次新版本启动自动搬到 DATA_DIR，配置不丢。"""
    if not getattr(sys, "frozen", False):
        return
    legacy = os.path.join(ROOT, ".cache")
    if not os.path.isdir(legacy) or os.path.abspath(legacy) == os.path.abspath(DATA_DIR):
        return
    moved = 0
    for name in ("settings.json", "tags.json", "index.json"):
        src, dst = os.path.join(legacy, name), os.path.join(DATA_DIR, name)
        if os.path.isfile(src) and not os.path.isfile(dst):
            try:
                shutil.copy2(src, dst)
                moved += 1
            except OSError:
                pass
    if moved:
        log("已从旧位置迁移 %d 个数据文件到 %s" % (moved, DATA_DIR))
CACHE_DIR = DATA_DIR            # 索引/缩略图/设置等用户数据全部在 DATA_DIR
THUMB_DIR = os.path.join(CACHE_DIR, "thumbs")
INDEX_FILE = os.path.join(CACHE_DIR, "index.json")
SETTINGS_FILE = os.path.join(CACHE_DIR, "settings.json")
# 「目录指纹」清单：目录 -> mtime。目录的 mtime 只在它的直接子项（文件 / 子目录）
# 增删改名时变化，所以启动时可以拿它把"没变过的目录"整棵剪掉，不必每次全盘重走
# （实测本机 3.4 万项全盘走一遍约 5 秒；走增量通常几百毫秒）。
DIRMAP_FILE = os.path.join(CACHE_DIR, "dirmap.json")
DIRMAP = {}                       # 小写目录路径 -> st_mtime
DIRMAP_LOCK = threading.Lock()
# 启动同步的埋点（只读观测用）：扫过/跳过的目录数、走目录耗时、落盘耗时
SYNC_STATS = {"visited": 0, "pruned": 0, "walk_sec": 0.0, "save_sec": 0.0}
STAGING_DIR = os.path.join(CACHE_DIR, "import_staging")
os.makedirs(THUMB_DIR, exist_ok=True)
os.makedirs(STAGING_DIR, exist_ok=True)

IMG_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp", ".heic", ".heif",
            ".tif", ".tiff", ".jfif", ".ico", ".avif", ".dng"}
VID_EXTS = {".mp4", ".mkv", ".avi", ".mov", ".wmv", ".flv", ".webm", ".m4v",
            ".mpg", ".mpeg", ".3gp", ".ts", ".m2ts", ".mts", ".rmvb", ".rm", ".vob", ".f4v"}
MEDIA_EXTS = IMG_EXTS | VID_EXTS

# 主流格式（默认视图只显示这些）；其余为"其他格式"（ICO 系统图标、RAW、老摄像机格式等）
MAINSTREAM_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp",
                   ".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".webm", ".m4v"}
# 明显的杂图（系统图标/托盘图等小文件），连"其他格式"都默认不进，只在按类型视图里可见
JUNK_EXTS = {".ico"}

def is_mainstream(item):
    return ("." + (item.get("ext") or "").lower()) in MAINSTREAM_EXTS
SKIP_DIR_NAMES = {
    "$recycle.bin", "system volume information", "windows", "program files",
    "program files (x86)", "programdata", "recovery", "msocache", "perflogs",
    "appdata", "$windows.~bt", "$windows.~ws", "config.msi", "esd",
    "intel", "amd", "nvidia", "drivers", "wutemp",
    # Windows 兼容 junction（会指向自身/父级形成无限循环）
    "application data", "local settings", "documents and settings",
    "my documents", "recent", "sendto", "start menu", "templates",
    "netHood", "prinHood", "userdata",
    # 程序资源/缓存/备份目录（不是用户媒体，收纳它们只会污染首页）
    "assets", "static", "resources", "dist", "build", "release",
    "inetcache", "cache", "cache2", "code cache", "gpucache",
    "_fix", "backup", "backups", "backup-sync-rest",
    "plugin-sources-extra", "plugin-sources", "extensions",
    "thumbs", "thumbnails", "tmp", "temp", "logs", "coverage",
}
SKIP_EXTRA = {"node_modules", "__pycache__", "site-packages", ".git", "venv", ".venv",
              ".cache", ".vscode", ".idea", "bower_components", "vendor"}


def _bin(name):
    """允许把 ffmpeg/ffprobe 放到项目 bin/ 目录下来生成视频缩略图。"""
    p = os.path.join(ROOT, "bin", name + ".exe")
    return p if os.path.exists(p) else None


FFMPEG = shutil.which("ffmpeg") or _bin("ffmpeg")
FFPROBE = shutil.which("ffprobe") or _bin("ffprobe")

app = Flask(__name__, static_folder=os.path.join(BUNDLE_DIR, "static"),
            static_url_path="/static")

# ---------------------------------------------------------------- 设置（导入资料库位置等）
_settings = {
    "library_drive": "", "backup_drive": "", "library_name": "资料库",
    "organize_by_date": True, "initialized": False,
    "ai": {"protocol": "openai", "base_url": "", "api_key": "", "model": "",
           "chat_path": "/v1/chat/completions", "models_path": "/v1/models"},
    # 收录白名单：手动覆盖来源分层（目录 -> mine/app/other）与"永不判垃圾"目录
    "source_overrides": {}, "junk_keep": [],
    "saved_views": [],                     # 智能相册：保存下来的筛选视图
}


def load_settings():
    try:
        with open(SETTINGS_FILE, encoding="utf-8") as f:
            _settings.update(json.load(f))
    except Exception:
        pass
    return _settings


def save_settings():
    try:
        with open(SETTINGS_FILE, "w", encoding="utf-8") as f:
            json.dump(_settings, f, ensure_ascii=False, indent=1)
    except OSError:
        pass


def drive_free(letter):
    try:
        return shutil.disk_usage(letter + ":\\").free
    except OSError:
        return -1


def pick_import_drive(need_bytes=0):
    """自动分配导入盘：主盘 → 次盘（空间不足时自动接手）→ 剩余空间最大的盘。"""
    order = []
    for key in ("library_drive", "backup_drive"):
        L = (_settings.get(key) or "").strip().rstrip(":\\").upper()
        if L and L not in order:
            order.append(L)
    safe = need_bytes * 1.5 + (1 << 30)      # 批次大小的 1.5 倍 + 至少留 1GB
    for L in order:
        if drive_free(L) > safe:
            return L
    drives = [d for d in list_drives() if drive_free(d["letter"]) > safe]
    if drives:
        return max(drives, key=lambda d: d["free"])["letter"]
    all_drives = list_drives()
    return all_drives[0]["letter"] if all_drives else "C"


_lib_root_cache = {"key": None, "val": ""}


def lib_root_cached():
    """给「逐条判定」用的资料库根（带缓存）。

    踩过的坑：annotate_item 会逐条调 _in_library → library_root()，而 library_root 在
    library_drive 为空时会退化成「挑剩余空间最大的盘」（要扫所有盘）。__main__ 里
    load_index() 原本跑在 load_settings() 之前，那时设置还是空的 —— 于是 9.6 万条
    × 每次全盘探测 = 启动假死十几分钟。缓存按「库名/库盘」作 key，设置一变自动失效。
    """
    key = (_settings.get("library_drive"), _settings.get("library_name"))
    if _lib_root_cache["key"] != key:
        _lib_root_cache["key"] = key
        try:
            _lib_root_cache["val"] = library_root() or ""
        except Exception:
            _lib_root_cache["val"] = ""
    return _lib_root_cache["val"]


def library_root(drive="", need_bytes=0):
    """导入资料库根目录。drive 为空 = 自动（主盘优先）；指定盘不可用时自动兜底。"""
    name = _settings.get("library_name") or "资料库"
    d = (drive or "").strip().rstrip(":\\").upper()
    if not d or drive_free(d) < 0:
        d = pick_import_drive(need_bytes)
    return "%s:\\%s" % (d, name)


# ---------------------------------------------------------------- AI 模型接入

AI_SUGGEST_SYSTEM = (
    "你是媒体资料管理助手。用户会给你一批刚导入的文件名清单，"
    "请根据文件名推断这批内容属于什么分类。"
    '只返回 JSON：{"category": "简短分类名(2-6个字，将作为文件夹名)", '
    '"note": "一句话备注说明"}，不要输出其他任何文字。'
    '分类名不能包含 \\/:*?"<>| 字符。'
    "如果用户提供了已确定的分类（category_hint），必须以该分类为准——"
    "category 原样返回该分类，只需结合文件名认真补充 note（说明这批是什么内容/来源/用途）。"
)


def _ai_cfg(overrides=None):
    cfg = dict(_settings.get("ai") or {})
    for k, v in (overrides or {}).items():
        if v:
            cfg[k] = v
    return cfg


def _ai_url_candidates(cfg, kind):
    """生成候选请求地址（按序尝试）。智能处理 base_url 以 /v1、/api 结尾与路径重复拼接的问题。"""
    base = (cfg.get("base_url") or "").strip().rstrip("/")
    proto = cfg.get("protocol") or "openai"
    default_path = {"openai": ("v1/models", "v1/chat/completions"),
                    "ollama": ("api/tags", "api/chat")}.get(proto)
    paths = []
    if proto == "custom":
        p = (cfg.get("models_path" if kind == "models" else "chat_path") or "").strip()
        if p.startswith("http"):
            return [p]
        p = p.lstrip("/")
        if p:
            first, _, rest = p.partition("/")
            # base 已经带了同样的前缀（如 base=/v1 而路径也是 /v1/...）→ 去重后的地址要排前面，
            # 否则每次都要先撞一个 404 再回退，白等一个来回
            if rest and base.lower().endswith("/" + first.lower()):
                paths.append(rest)
            paths.append(p)
            if first.lower() == "v1":
                if rest:
                    paths.append(rest)
            else:
                dp = default_path[0 if kind == "models" else 1]
                paths.append(dp)
                first2, _, rest2 = dp.partition("/")
                if base.lower().endswith("/" + first2.lower()):
                    paths.append(rest2)
    else:
        dp = default_path[0 if kind == "models" else 1]
        first, _, rest = dp.partition("/")
        if base.lower().endswith("/" + first.lower()):
            paths.append(rest)
        paths.append(dp)
    out, seen = [], set()
    for p in paths:
        u = p if p.startswith("http") else base + "/" + p
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def _ai_headers(cfg, json_body=True):
    h = {}
    if json_body:
        h["Content-Type"] = "application/json"
    if cfg.get("api_key"):
        h["Authorization"] = "Bearer " + cfg["api_key"]
    return h


def _ai_request(url, cfg, body=None, timeout=25):
    req = urllib.request.Request(url, body, _ai_headers(cfg, json_body=body is not None),
                                 method="POST" if body is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", "ignore"))


def _ai_chat(cfg, user_prompt, system_prompt=None, timeout=90):
    messages = []
    if system_prompt:
        messages.append({"role": "system", "content": system_prompt})
    messages.append({"role": "user", "content": user_prompt})
    body = json.dumps({"model": cfg.get("model"), "messages": messages,
                       "temperature": 0.3, "stream": False}).encode()
    last_err = None
    for url in _ai_url_candidates(cfg, "chat"):
        try:
            data = _ai_request(url, cfg, body=body, timeout=timeout)
            content = ""
            try:
                content = data["choices"][0]["message"]["content"]      # OpenAI 兼容
            except Exception:
                pass
            if not content:
                content = (data.get("message") or {}).get("content") or data.get("response") or ""
            if content:
                return content
            last_err = ValueError("模型返回内容为空")
        except Exception as ex:
            last_err = ex
    raise last_err or RuntimeError("无可用请求地址")


@app.route("/api/ai/models", methods=["POST"])
def api_ai_models():
    """一键获取模型列表（服务端代理，避开浏览器跨域；自动尝试多种路径组合）。"""
    data = request.get_json(silent=True) or {}
    cfg = _ai_cfg({k: data.get(k) for k in
                   ("base_url", "api_key", "protocol", "models_path")})
    if not cfg.get("base_url"):
        return jsonify(ok=False, error="请先填写接口地址 (Base URL)"), 400
    tried, last_err = [], "未知错误"
    for url in _ai_url_candidates(cfg, "models"):
        tried.append(url)
        try:
            payload = _ai_request(url, cfg)
            ids = []
            if isinstance(payload, dict) and isinstance(payload.get("data"), list):
                ids = [m.get("id") for m in payload["data"] if isinstance(m, dict) and m.get("id")]
            elif isinstance(payload, dict) and isinstance(payload.get("models"), list):
                ids = [m.get("name") or m.get("model") for m in payload["models"]
                       if isinstance(m, dict) and (m.get("name") or m.get("model"))]
            elif isinstance(payload, list):
                ids = [m.get("id") if isinstance(m, dict) else str(m) for m in payload]
            ids = sorted({str(i) for i in ids if i})
            if ids:
                return jsonify(ok=True, models=ids, url=url)
            last_err = "接口返回了空模型列表"
        except urllib.error.HTTPError as ex:
            last_err = "HTTP %d" % ex.code
        except Exception as ex:
            last_err = str(ex)
    return jsonify(ok=False,
                   error="获取失败(%s)：依次尝试了 %s" % (last_err, " 、 ".join(tried))), 502


@app.route("/api/ai/suggest", methods=["POST"])
def api_ai_suggest():
    """让模型根据文件名推断导入批次应该归到什么分类。"""
    cfg = _ai_cfg()
    if not (cfg.get("base_url") and cfg.get("model")):
        return jsonify(ok=False, error="尚未配置模型，请先在侧栏“AI 模型”里完成配置"), 400
    data = request.get_json(force=True) or {}
    names = [str(n) for n in (data.get("names") or []) if n]
    if not names:
        return jsonify(ok=False, error="没有文件名"), 400
    listing = "\n".join("- %s" % n for n in names[:60])
    hint = str(data.get("category_hint") or "").strip()
    hint_line = ("用户已确定的分类：%s（必须以此为准，category 原样返回，只补充备注）\n" % hint) if hint else ""
    user = (hint_line + "文件数量：%d 个\n总大小：%s\n文件名清单：\n%s\n\n请给出分类与备注。"
            % (len(names), data.get("size", ""), listing))
    try:
        content = _ai_chat(cfg, user, AI_SUGGEST_SYSTEM)
    except Exception as ex:
        return jsonify(ok=False, error="模型调用失败: %s" % ex), 502
    out = {}
    m = re.search(r"\{.*\}", content, re.S)
    if m:
        try:
            out = json.loads(m.group(0))
        except Exception:
            out = {}
    category = safe_name(out.get("category") or "", "")
    note = str(out.get("note") or "").strip()
    if data.get("category_hint"):       # 用户已定分类：以用户为准
        category = safe_name(data.get("category_hint"), category or "未分类")
    if not category:
        return jsonify(ok=False, error="模型未返回有效分类: " + content[:200]), 502
    return jsonify(ok=True, category=category, note=note, raw=content[:300])


BAD_NAME = re.compile(r'[\\/:*?"<>|\x00-\x1f]')


def safe_name(name, default="未命名"):
    name = BAD_NAME.sub("_", str(name or "").strip()).strip(". ")
    return name[:120] or default


# 导入归类的持久标注：目录 -> 标签/备注（索引重建后自动恢复）
TAGS_FILE = os.path.join(DATA_DIR, "tags.json")
_dir_tags = {}


def load_dir_tags():
    global _dir_tags
    try:
        with open(TAGS_FILE, encoding="utf-8") as f:
            _dir_tags = json.load(f)
    except Exception:
        _dir_tags = {}
    return _dir_tags


def save_dir_tags():
    try:
        with open(TAGS_FILE, "w", encoding="utf-8") as f:
            json.dump(_dir_tags, f, ensure_ascii=False, indent=1)
    except OSError:
        pass


def apply_dir_tag(item):
    m = _dir_tags.get(os.path.dirname(item["path"]).lower())
    if m:
        item["tag"] = m["tag"]
        item["note"] = m.get("note", "")
    return item

LOCK = threading.RLock()
state = {
    "items": {},      # id -> item dict
    "scanning": False,
    "progress": {"phase": "空闲", "current": "", "files": 0, "drives": []},
}
clipboard = {"action": None, "paths": []}
thumb_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="thumb")
thumb_futures = {}
_sorted_cache = {"sig": None, "list": [], "ts": 0}
_ov_cache = {"sig": None, "data": None, "ts": 0}


def bust_caches():
    """任何写操作（导入/移动/删除/重命名）后让查询缓存立即失效。"""
    _sorted_cache["sig"] = None
    _ov_cache["sig"] = None


# ---------------------------------------------------------------- 基础工具

def _looks_like_mpeg_ts(path):
    """真 MPEG-TS 流的每个 188 字节包都以 0x47 开头；TypeScript 源码不是。"""
    try:
        with open(path, "rb") as f:
            return f.read(1) == b"\x47"
    except OSError:
        return False


def make_item(dirpath, name, st):
    ext = os.path.splitext(name)[1].lower()
    if ext not in MEDIA_EXTS:
        return None
    path = os.path.join(dirpath, name)
    if st.st_size <= 0:                  # 0 字节文件（缓存残留）不是有效媒体
        return None
    # .ts 双义（MPEG-TS 视频 vs TypeScript 源码）：头部校验剔除假视频
    if ext == ".ts" and not _looks_like_mpeg_ts(path):
        return None
    iid = hashlib.md5(path.lower().encode("utf-8", "surrogatepass")).hexdigest()[:16]
    try:
        ctime = st.st_ctime  # Windows 上即创建时间
    except OSError:
        ctime = st.st_mtime
    item = {
        # 内存优化：id/ext/drive/tag 等高频重复字符串驻留（47K 条约省 10-15MB）
        "id": sys.intern(iid), "path": path, "name": name,
        "ext": sys.intern(ext.lstrip(".")),
        "type": "image" if ext in IMG_EXTS else "video",
        "size": st.st_size, "mtime": st.st_mtime, "ctime": ctime,
        "drive": sys.intern(path[:2].upper() if len(path) > 2 and path[1] == ":" else ""),
    }
    if _dir_tags:                       # 导入归类目录：恢复持久标注
        m = _dir_tags.get(os.path.dirname(path).lower())
        if m:
            item["tag"] = m["tag"]
            item["note"] = m.get("note", "")
    annotate_item(item)
    return item


def should_skip(name):
    low = name.lower()
    return (low in SKIP_DIR_NAMES or low in SKIP_EXTRA
            or low.startswith(("$", ".")))


def is_junction_entry(e):
    try:
        return e.is_junction()
    except Exception:
        return False


def list_drives():
    drives = []
    parts = []
    if psutil:
        try:
            parts = psutil.disk_partitions(all=False)
        except Exception:
            parts = []
    if parts:
        for p in parts:
            if not p.fstype or len(p.mountpoint) > 3:
                continue
            try:
                u = shutil.disk_usage(p.mountpoint)
            except OSError:
                continue
            drives.append({"letter": p.mountpoint[0].upper(), "path": p.mountpoint,
                           "total": u.total, "free": u.free})
    else:
        for L in string.ascii_uppercase[2:]:
            mp = L + ":\\"
            if not os.path.exists(mp):
                continue
            try:
                u = shutil.disk_usage(mp)
            except OSError:
                continue
            drives.append({"letter": L, "path": mp, "total": u.total, "free": u.free})
    return drives


SIZE_ORDER = ["s0", "s1", "s2", "s3", "s4"]


def _fmt_gb(n):
    for u, div in (("TB", 1 << 40), ("GB", 1 << 30), ("MB", 1 << 20), ("KB", 1 << 10)):
        if n >= div:
            v = n / div
            return ("%d %s" % (v, u)) if v >= 10 else ("%.1f %s" % (v, u))
    return "%d B" % n


def _range_label(a, b):
    if a == 0:
        return "小于 " + _fmt_gb(max(b - 1, 1))
    return "%s – %s" % (_fmt_gb(a), _fmt_gb(max(b - 1, 1)))


def size_buckets_for(items, max_bins=9):
    """动态大小分档：对数刻度（×4），下界贴最小文件、上界顶到探测到的最大文件。"""
    if not items:
        return [(k, l) for k, l in [
            ("s0", "小于 1 MB"), ("s1", "1 MB – 10 MB"), ("s2", "10 MB – 100 MB"),
            ("s3", "100 MB – 1 GB"), ("s4", "大于 1 GB")]], SIZE_ORDER
    sizes = sorted(i["size"] for i in items)
    hi = max(sizes[-1], 1)
    edges = [0]
    e = 64 * 1024                                  # 起始下界 64KB
    while e < hi and len(edges) < max_bins - 1:
        edges.append(e)
        e *= 4
    if edges[-1] <= hi:
        edges.append(hi + 1)                       # 末档兜住最大文件
    if len(edges) < 3:
        edges = [0, max(1, sizes[0]), hi + 1]
    buckets, order = [], []
    for i in range(len(edges) - 1):
        key = "d%d" % i
        buckets.append((key, _range_label(edges[i], edges[i + 1])))
        order.append(key)
    return buckets, order


def size_bucket(item):
    """兼容旧调用（固定 5 档）。联动筛选用 size_buckets_for 动态分档。"""
    s = item["size"]
    if s < 1 << 20:
        return "s0", "小于 1 MB"
    if s < 10 << 20:
        return "s1", "1 MB – 10 MB"
    if s < 100 << 20:
        return "s2", "10 MB – 100 MB"
    if s < 1 << 30:
        return "s3", "100 MB – 1 GB"
    return "s4", "大于 1 GB"


def size_bucket_dyn(item, buckets):
    size = item["size"]
    for key, _ in buckets:
        if size < int(key[1:]):
            return key, ""
    return buckets[-1]


def date_bucket(ts):
    try:
        dt = datetime.fromtimestamp(ts)
    except (OverflowError, OSError, ValueError):
        return "dy0", "更早"
    now = datetime.now()
    d0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if dt >= d0:
        return "d_today", "今天"
    if dt >= d0 - timedelta(days=1):
        return "d_yest", "昨天"
    if dt >= d0 - timedelta(days=7):
        return "d_week", "最近 7 天"
    if dt >= d0 - timedelta(days=30):
        return "d_month", "最近 30 天"
    if dt.year == now.year:
        return "dm%02d" % dt.month, "%d 月" % dt.month
    return "dy%d" % dt.year, "%d 年" % dt.year


def dbucket(item, tkey="ctime"):
    ts = item.get(tkey) or item.get("ctime") or 0
    if "dkey_" + tkey not in item:
        k, l = date_bucket(ts)
        item["dkey_" + tkey], item["dlabel_" + tkey] = k, l
    return item["dkey_" + tkey], item["dlabel_" + tkey]


def date_rank(key):
    """日期分组排序用：数字越小越新。"""
    now = datetime.now()
    if key == "d_today":
        return 0
    if key == "d_yest":
        return 1
    if key == "d_week":
        return 2
    if key == "d_month":
        return 3
    if key.startswith("dm"):
        try:
            return 10 + (12 - int(key[2:]))
        except ValueError:
            return 900
    if key.startswith("dy"):
        try:
            return 100 + (now.year - int(key[2:]))   # 年份越近越靠前
        except ValueError:
            return 999
    return 999


# ---------------------------------------------------------------- 扫描索引

def walk_tree(top, counter, use_cache=False, seen=None):
    """遍历一棵目录树，把媒体文件并入索引。

    use_cache=True 走增量路线：每到一个目录先跟「目录指纹」清单比 mtime，
    一样就整棵跳过（不往下走、也不重复 stat 文件）。目录的 mtime 只在直接子项
    增删改名时变化，所以新增 / 删除的文件照样能被发现，代价却从"全盘 3 万多项"
    降到"几千个目录 + 少数变动的子树"。
    """
    root_low = ROOT.lower()
    data_low = DATA_DIR.lower()
    stack = [top]
    while stack:
        d = stack.pop()
        try:
            st_dir = os.stat(d)
            with os.scandir(d) as it:
                entries = list(it)
        except OSError:
            continue
        dlow = d.lower()
        if seen is not None:
            seen[dlow] = st_dir.st_mtime
        if use_cache:
            with DIRMAP_LOCK:
                old_mtime = DIRMAP.get(dlow)
            if old_mtime is not None and abs(st_dir.st_mtime - old_mtime) < 1e-6:
                SYNC_STATS["pruned"] += 1
                continue                       # 这一级没变：整棵跳过
        SYNC_STATS["visited"] += 1
        dirs = []
        for e in entries:
            try:
                if e.is_dir(follow_symlinks=False):
                    plow = e.path.lower()
                    if (not should_skip(e.name) and not is_junction_entry(e)
                            and not plow.startswith(root_low)
                            and not plow.startswith(data_low)):
                        dirs.append(e.path)   # 跳过应用目录与用户数据目录（缓存/暂存/缩略图不是用户媒体）
                    continue
                if e.is_file(follow_symlinks=False):
                    ext = os.path.splitext(e.name)[1].lower()
                    if ext in MEDIA_EXTS:
                        item = make_item(d, e.name, e.stat())
                        if item:
                            with LOCK:
                                state["items"][item["id"]] = item
                                counter[0] += 1
                                state["progress"]["files"] = counter[0]
                                state["progress"]["current"] = e.path
            except OSError:
                continue
        stack.extend(reversed(dirs))


def save_index():
    with LOCK:
        # 落盘时剥离派生缓存字段（dkey_*/dlabel_*），索引文件更小、加载后按需重算
        data = [{k: v for k, v in it.items()
                 if not k.startswith("dkey_") and not k.startswith("dlabel_")
                 and k not in DERIVED_KEYS}
                for it in state["items"].values()]
    bust_caches()
    tmp = INDEX_FILE + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, INDEX_FILE)
    except OSError:
        pass
    save_dirmap()


def save_dirmap():
    """把「目录指纹」清单和索引一起落盘，供下次启动做增量补扫。"""
    with DIRMAP_LOCK:
        data = dict(DIRMAP)
    tmp = DIRMAP_FILE + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, DIRMAP_FILE)
    except OSError:
        pass


def load_dirmap():
    """载入「目录指纹」清单；没有或损坏就返回 0，调用方会退化成一次全盘扫描。"""
    with DIRMAP_LOCK:
        DIRMAP.clear()
        try:
            if not os.path.exists(DIRMAP_FILE):
                return 0
            with open(DIRMAP_FILE, encoding="utf-8") as f:
                data = json.load(f)
            for k, v in data.items():
                try:
                    DIRMAP[k] = float(v)
                except (TypeError, ValueError):
                    continue
            return len(DIRMAP)
        except Exception:
            return 0


def load_index():
    # 启动清理：残留的导入暂存文件（上次未完成导入就退出的）——移到系统回收站或直接删
    try:
        if os.path.isdir(STAGING_DIR):
            for b in os.listdir(STAGING_DIR):
                bd = os.path.join(STAGING_DIR, b)
                if os.path.isdir(bd):
                    shutil.rmtree(bd, ignore_errors=True)
    except OSError:
        pass
    if not os.path.exists(INDEX_FILE):
        return 0
    try:
        with open(INDEX_FILE, encoding="utf-8") as f:
            data = json.load(f)
        staging_low = STAGING_DIR.lower()
        with LOCK:
            kept = 0
            for it in data:
                # 清洗历史误判：.ts 源码不是视频
                if it.get("ext") == "ts" and it.get("type") == "video" \
                        and not _looks_like_mpeg_ts(it.get("path", "")):
                    continue
                # 清洗：导入暂存区的文件不属于用户媒体库
                if it.get("path", "").lower().startswith(staging_low):
                    continue
                # 清洗：0 字节文件（缓存垃圾）
                if (it.get("size") or 0) <= 0:
                    continue
                # 清洗：路径含程序资源/缓存目录段（assets/INetCache/_fix 等）
                parts = it.get("path", "").lower().replace("/", "\\").split("\\")
                if any(p in SKIP_DIR_NAMES or p in SKIP_EXTRA for p in parts[:-1]):
                    continue
                state["items"][it["id"]] = it
                kept += 1
        # 来源/垃圾分是派生字段（不入盘），加载后统一重算 —— 规则改了也能立刻生效
        for it in state["items"].values():
            annotate_item(it)
        return kept
    except Exception:
        return 0


def scan_drives(letters, use_cache=False):
    """扫盘。use_cache=True 是增量补扫（跳过没变过的目录）；全量扫描会重建指纹清单。"""
    with LOCK:
        if state["scanning"]:
            return
        state["scanning"] = True
        state["progress"] = {"phase": "增量补扫" if use_cache else "扫描中",
                             "current": "", "files": 0, "drives": letters}
    counter = [0]
    threads = []
    seen = {}          # 无论全量还是增量都收集目录指纹：全量扫描负责重建清单
    SYNC_STATS.update(visited=0, pruned=0, walk_sec=0.0, save_sec=0.0)
    t_walk = time.time()
    try:
        for L in letters:
            t = threading.Thread(target=walk_tree,
                                 args=(L + ":\\", counter, use_cache, seen),
                                 daemon=True)
            t.start()
            threads.append(t)
        last = time.time()
        while any(t.is_alive() for t in threads):
            time.sleep(0.2)      # 原来 1 秒一个节拍：启动时的增量补扫什么也没干也要等满 1 秒
            if time.time() - last > 30:
                save_index()
                last = time.time()
    finally:
        SYNC_STATS["walk_sec"] = time.time() - t_walk
        # 增量补扫没发现任何新文件时，内存和磁盘本来就一致，没必要再重写 9.5MB 索引
        # （那一次落盘要一秒上下，是启动同步尾部"卡一下"的主要来源）。
        need_save = (not use_cache) or counter[0] > 0 or SYNC_STATS["pruned"] == 0
        if seen and need_save:
            with DIRMAP_LOCK:
                if not use_cache:
                    # 全量扫描覆盖这些盘：旧指纹整体重建（目录被删掉也就自然忘掉）
                    for L in letters:
                        pfx = (L + ":\\").lower()
                        for k in [k for k in DIRMAP if k.startswith(pfx)]:
                            DIRMAP.pop(k, None)
                # 增量时只能"补充"本次走到的目录，绝不能删掉没走到的旧指纹：
                # 删了下次就无从判断"这个目录没变"，增量会退化成全盘。这个坑踩过一次。
                DIRMAP.update(seen)
        if need_save:
            t_save = time.time()
            save_index()
            SYNC_STATS["save_sec"] = time.time() - t_save
        else:
            log("增量补扫: 扫过 %d 个目录、跳过 %d 个（无变化，省掉一次索引重写）"
                % (SYNC_STATS["visited"], SYNC_STATS["pruned"]))
        with LOCK:
            state["scanning"] = False
            state["progress"]["phase"] = "完成"
            state["progress"]["visited"] = SYNC_STATS["visited"]
            state["progress"]["pruned"] = SYNC_STATS["pruned"]
            state["progress"]["walk_sec"] = round(SYNC_STATS["walk_sec"], 3)
            state["progress"]["save_sec"] = round(SYNC_STATS["save_sec"], 3)


# ---------------------------------------------------------------- 目录监听（实时索引）

_watch_pending = {}          # path -> "up" / "del"
_watch_lock = threading.Lock()
_observers = []


if Observer:
    DEBUG_WATCH = os.environ.get("MEDIAHUB_DEBUG_WATCH") == "1"

    class _WatchHandler(FileSystemEventHandler):
        def _up(self, path):
            if DEBUG_WATCH:
                print("[watch] up:", path, flush=True)
            with _watch_lock:
                _watch_pending[path] = "up"

        def _del(self, path):
            with _watch_lock:
                _watch_pending[path] = "del"

        def on_created(self, e):
            self._up(e.src_path)

        def on_modified(self, e):
            self._up(e.src_path)

        def on_moved(self, e):
            self._del(e.src_path)
            self._up(e.dest_path)

        def on_deleted(self, e):
            self._del(e.src_path)


def _watch_loop():
    while True:
        time.sleep(2.5)
        with _watch_lock:
            batch = dict(_watch_pending)
            _watch_pending.clear()
        if not batch:
            continue
        if DEBUG_WATCH:
            print("[watch] 处理 %d 个事件" % len(batch), flush=True)
        changed = False
        for path, kind in batch.items():
            try:
                plow = path.lower()
                if plow.startswith(ROOT.lower()) or plow.startswith(DATA_DIR.lower()):
                    continue          # 忽略应用自身目录与用户数据目录（含导入暂存区）
                if os.path.splitext(path)[1].lower() not in MEDIA_EXTS:
                    continue
                iid = item_id(path)
                if kind == "del" or not os.path.isfile(path):
                    with LOCK:
                        if state["items"].pop(iid, None):
                            changed = True
                    continue
                st = os.stat(path)
                new = make_item(os.path.dirname(path), os.path.basename(path), st)
                if new:
                    with LOCK:
                        state["items"][new["id"]] = new
                    changed = True
            except OSError:
                continue
        if changed:
            save_index()


def start_watchers():
    if not Observer:
        return False
    handler = _WatchHandler()
    for d in list_drives():
        try:
            obs = Observer(timeout=3)
            obs.schedule(handler, d["path"], recursive=True)
            obs.daemon = True
            obs.start()
            _observers.append(obs)
        except Exception:
            continue
    threading.Thread(target=_watch_loop, daemon=True).start()
    return True


# ---------------------------------------------------------------- 来源分层与垃圾评分
# 目的：把「我拍的素材」和「某个 App 的数据/缓存」分开，别让整库被 App 数据淹没。
# 全部是路径 / 文件名的规则判断 —— 不读文件内容、不用模型，扫描时顺手完成。
#
# tier: mine=我的素材   app=应用数据/缓存/工程   other=待定（下载、桌面等）
# junk: 0-100 的垃圾置信分；jm 是命中原因的位掩码，前端映射成文字，逐条可解释

JUNK_CODES = ["聊天软件缓存命名", "缩略图/预览残留", "图标/资源文件", "表情包/贴图",
              "重复下载副本", "应用数据目录", "游戏目录", "安装包/插件附带",
              "下载/网盘目录", "极小图片", "无拍摄信息"]
JB = {c: i for i, c in enumerate(JUNK_CODES)}
JUNK_HIGH = 55        # 高置信垃圾
JUNK_MID = 30         # 疑似

# 顺序有意义：先判「肯定是别人的 App 数据」，再判「肯定是我拍的」，最后兜底
_SRC_RULES = [
    ("app", "微信", r"\\xwechat_files\\|\\wechat files\\|\\weixin\\|\\wechat\\|\\com\.tencent\.mm\\|\\micromsg\\|\\emoji\\"),
    ("app", "QQ", r"\\tencent files\\|\\qqpcmgr\\|\\qmdownload\\|\\file_recv\\|\\qqfile\\|\\nt_qq\\"),
    ("app", "游戏", r"\\wegame|\\steam\\|\\hearthstone\\|\\英雄联盟\\|\\rail_apps\\|\\tencent games\\|\\controller_base|\\tenfoot|\\steamui"),
    ("app", "应用数据", r"\\android\\|\\data\\data\\|\\obb\\|\\shared_prefs\\|\\databases\\|\\huawei\\|\\com\.[a-z0-9_.]+\\"),
    ("app", "剪辑工程", r"\\jianyingpro|\\resolve projects\\|\\davinci resolve\\|\\premiere pro\\|草稿|\\draft"),
    ("app", "安装包", r"\\ae插件|插件|安装包|\\program files|\\programdata|\\wps office|\\驱动|\\setup\\|\\installer\\|\\ui_resource|\\locale|\\skin|\\theme|\\cpl\\"),
    ("app", "网盘", r"\\adrive\\|\\quark-cloud-drive\\|\\wpsdrive\\|\\onedrive\\|\\baidunetdisk|\\quark\\|\\youku files"),
    ("app", "缓存工具", r"\\cacheclip|\\ifontsclientfilecache|\\iconengines|\\qt[qmq]|\\flfile|\\offile|\\thunder|\\迅雷|\\qmdl"),
    ("mine", "备份", r"\\电脑备份|\\相册备份|\\照片备份|\\phone backup"),
    ("mine", "相机手机", r"\\dcim\\|\\m4root\\|\\gopro|\\insta360|\\pictures\\|\\camera|手机相册|手机照片|手机视频|我的照片|我的视频|相册|航拍|相机|照片"),
    ("other", "素材包", r"\\剪辑模板|\\模板|\\素材|\\预设|\\lut|\\调色|\\礼包|\\训练营|\\课程|\\教程"),
    ("other", "下载桌面", r"\\downloads\\|\\download\\|\\下载\\|\\desktop\\|\\桌面\\|\\documents\\|\\文档\\|\\接收|\\新建文件夹"),
]
_SRC_RES = [(t, l, re.compile(p, re.I)) for t, l, p in _SRC_RULES]

# 目录没命中时再看文件名：这些是相机/手机自己的命名，基本可断定是自己拍的
_MINE_NAME_RE = re.compile(r"^(dji|img|vid|gopr|mvi|dsc|dscn|p10\d{6}|c0\d{3}|gh0\d{3})[_\-.]", re.I)

_JUNK_NAME_RULES = [
    ("聊天软件缓存命名", 40, re.compile(r"^[0-9a-f]{32}([_\-][0-9a-z]+)?\.[a-z0-9]{2,5}$", re.I)),
    ("缩略图/预览残留", 30, re.compile(r"thumb|thumbnail|_thumb|preview|缩略图", re.I)),
    ("图标/资源文件", 25, re.compile(r"^(icon|logo|sprite|favicon|bg|btn)[\-_.\d]|@[23]x\.", re.I)),
    ("表情包/贴图", 20, re.compile(r"表情|emoji|sticker|贴图", re.I)),
    ("重复下载副本", 15, re.compile(r"\(\d+\)\.[a-z0-9]{2,5}$", re.I)),
]

_SRC_DIR_CACHE = {}
_MISS = object()
DERIVED_KEYS = {"tier", "src", "junk", "jm"}


def _norm_prefix(p):
    return (p or "").replace("/", "\\").lower().rstrip("\\") + "\\"


def _in_library(path):
    root = lib_root_cached()
    if not root:
        return False
    return _norm_prefix(path).startswith(_norm_prefix(root))


def _is_kept(path):
    """用户点过「永不判垃圾」的目录。"""
    p = _norm_prefix(path)
    for pref in (_settings.get("junk_keep") or []):
        if isinstance(pref, str) and pref and p.startswith(_norm_prefix(pref)):
            return True
    return False


def _override_of(d):
    """收录白名单：用户手动标记优先，最长前缀胜出。"""
    ov = _settings.get("source_overrides") or {}
    best = None
    for pref, tier in ov.items():
        if not isinstance(pref, str) or tier not in ("mine", "app", "other"):
            continue
        if _norm_prefix(d).startswith(_norm_prefix(pref)):
            if best is None or len(pref) > len(best[0]):
                best = (pref, tier)
    return best[1] if best else None


def _src_of_dir(d):
    """目录级判定，带缓存 —— 9 万条索引其实只有两万多个目录，缓存后重算很快。"""
    hit = _SRC_DIR_CACHE.get(d, _MISS)
    if hit is not _MISS:
        return hit
    tier = _override_of(d)
    if tier:
        hit = (tier, "手动标记")
    else:
        hit = ("", "")
        probe = d + "\\"
        for t, label, rx in _SRC_RES:
            if rx.search(probe):
                hit = (t, label)
                break
    if len(_SRC_DIR_CACHE) < 300000:
        _SRC_DIR_CACHE[d] = hit
    return hit


def classify_source(path):
    """返回 (tier, 来源标签)。库内的东西优先算「我的素材」——那是用户自己整理进去的。"""
    if _in_library(path):
        return "mine", "资料库"
    p = path.replace("/", "\\").lower()
    d, _, name = p.rpartition("\\")
    tier, label = _src_of_dir(d or p)
    if not tier:
        if _MINE_NAME_RE.match(name):
            return "mine", "相机手机"
        return "other", ""
    return tier, label


def annotate_item(it):
    """给一条索引补上来源分层与垃圾评分（幂等；派生字段不入盘，加载后重算）。"""
    tier, src = classify_source(it["path"])
    score, bits = 0, 0
    if not _feats_loaded:
        load_features()
    f = _feats.get(it["id"])
    # 扫到拍摄信息（相机/手机机型）就一律保护 —— 真照片不可能靠路径规则判垃圾
    if not (f and f.get("cam")) and tier != "mine" and not _is_kept(it["path"]):
        if src in ("微信", "QQ"):
            score += 55
            bits |= 1 << JB["应用数据目录"]
        elif src == "应用数据":
            score += 45
            bits |= 1 << JB["应用数据目录"]
        elif src == "游戏":
            score += 45
            bits |= 1 << JB["游戏目录"]
        elif src in ("安装包", "缓存工具"):
            score += 40
            bits |= 1 << JB["安装包/插件附带"]
        elif src == "下载桌面":
            score += 30
            bits |= 1 << JB["下载/网盘目录"]
        for code, weight, rx in _JUNK_NAME_RULES:
            if rx.search(it.get("name") or ""):
                score += weight
                bits |= 1 << JB[code]
        if it.get("type") == "image" and (it.get("size") or 0) < 60 * 1024:
            score += 10
            bits |= 1 << JB["极小图片"]
        if f and it.get("type") == "image":
            score += 10                      # 扫过且没有拍摄信息 → 更像缓存/截图
            bits |= 1 << JB["无拍摄信息"]
        score = min(100, score)
    it["tier"] = sys.intern(tier)
    it["src"] = sys.intern(src or "")
    it["junk"] = score
    it["jm"] = bits
    return it


def reannotate(prefix=""):
    """标记变更后重算（prefix 为空＝全量）。"""
    key = _norm_prefix(prefix) if prefix else ""
    with LOCK:
        targets = [it for it in state["items"].values()
                   if not key or _norm_prefix(it["path"]).startswith(key)]
    for it in targets:
        annotate_item(it)
    bust_caches()
    return len(targets)


# ---------------------------------------------------------------- 查询

def get_sorted(view, key, q, sort, order):
    """按条件过滤 + 排序，5 秒缓存（扫描期间也保持流畅）。"""
    with LOCK:
        n = len(state["items"])
        items = list(state["items"].values())
    sig = (view, key or "", q or "", sort or "date", order or "desc", n // 500)
    if _sorted_cache["sig"] == sig and time.time() - _sorted_cache["ts"] < 5:
        return _sorted_cache["list"]
    ql = (q or "").lower()
    out = []
    for it in items:
        if view == "image" and it["type"] != "image":
            continue
        if view == "video" and it["type"] != "video":
            continue
        if view == "type" and key and it["ext"].upper() != key.upper():
            continue
        if view == "size" and key and size_bucket(it)[0] != key:
            continue
        if view == "date" and key and dbucket(it)[0] != key:
            continue
        if view == "tag" and key and it.get("tag") != key:
            continue
        if ql and ql not in it["name"].lower():
            continue
        out.append(it)
    keyfn = {"size": lambda x: x["size"],
             "name": lambda x: x["name"].lower(),
             "ctime": lambda x: x.get("ctime") or 0,
             "mtime": lambda x: x.get("mtime") or 0}.get(sort)
    if keyfn is None:
        keyfn = lambda x: x.get("mtime") or x.get("ctime") or 0   # 默认按修改时间（内容产生的真实时刻）
    out.sort(key=keyfn, reverse=(order == "desc"))
    _sorted_cache.update(sig=sig, list=out, ts=time.time())
    return out


# ---------------------------------------------------------------- API

@app.route("/")
def index_page():
    return send_file(os.path.join(BUNDLE_DIR, "static", "index.html"))


@app.route("/api/drives")
def api_drives():
    return jsonify(list_drives())


@app.route("/api/ping")
def api_ping():
    return jsonify(ok=True, t=time.time())


@app.route("/api/status")
def api_status():
    with LOCK:
        return jsonify(scanning=state["scanning"],
                       progress=dict(state["progress"]),
                       count=len(state["items"]),
                       watching=bool(_observers),
                       ffmpeg=bool(FFMPEG))


@app.route("/api/scan", methods=["POST"])
def api_scan():
    data = request.get_json(silent=True) or {}
    letters = data.get("drives")
    all_letters = [d["letter"] for d in list_drives()]
    if not letters:
        letters = all_letters
    else:
        letters = [L for L in letters if L in all_letters] or all_letters
    threading.Thread(target=scan_drives, args=(letters,), daemon=True).start()
    return jsonify(ok=True, drives=letters)


@app.route("/api/overview")
def api_overview():
    with LOCK:
        n = len(state["items"])
        items = list(state["items"].values())
    sig = ("ov", n // 500)
    if _ov_cache["sig"] == sig and time.time() - _ov_cache["ts"] < 5:
        return jsonify(_ov_cache["data"])
    by_ext, by_size, by_date, by_tag = {}, {}, {}, {}
    n_img = n_vid = 0
    n_main = n_other = 0
    other_size = 0
    total_size = 0
    by_tier, by_src = {}, {}
    j_high = j_mid = j_high_size = j_mid_size = 0
    for it in items:
        total_size += it["size"]
        tk = it.get("tier") or "other"
        gt = by_tier.setdefault(tk, {"key": tk, "count": 0, "size": 0})
        gt["count"] += 1
        gt["size"] += it["size"]
        sk = it.get("src") or ""
        if sk:
            gs = by_src.setdefault(sk, {"key": sk, "count": 0, "size": 0})
            gs["count"] += 1
            gs["size"] += it["size"]
        jk = it.get("junk") or 0
        if jk >= JUNK_HIGH:
            j_high += 1
            j_high_size += it["size"]
        elif jk >= JUNK_MID:
            j_mid += 1
            j_mid_size += it["size"]
        if is_mainstream(it):
            n_main += 1
        else:
            n_other += 1
            other_size += it["size"]
        e = (it["ext"] or "?").upper()
        g = by_ext.setdefault(e, {"key": e, "count": 0, "size": 0, "type": it["type"]})
        g["count"] += 1
        g["size"] += it["size"]
        bk, bl = size_bucket(it)
        g = by_size.setdefault(bk, {"key": bk, "label": bl, "count": 0, "size": 0})
        g["count"] += 1
        g["size"] += it["size"]
        bk, _ = dbucket(it)
        g = by_date.setdefault(bk, {"key": bk, "label": "", "count": 0})
        g["count"] += 1
        if it["type"] == "image":
            n_img += 1
        else:
            n_vid += 1
    for g in by_date.values():
        g["label"] = DATE_LABELS.get(g["key"]) or _label_for(g["key"])
    by_tag = {}
    for it in items:
        t = it.get("tag")
        if not t:
            continue
        g = by_tag.setdefault(t, {"key": t, "label": t, "count": 0, "size": 0})
        g["count"] += 1
        g["size"] += it["size"]
    by_tag = {}
    by_drive = {}
    for it in items:
        d = it.get("drive") or "?"
        g = by_drive.setdefault(d, {"drive": d, "img": 0, "vid": 0,
                                    "img_size": 0, "vid_size": 0, "count": 0, "size": 0})
        g["count"] += 1
        g["size"] += it["size"]
        if it["type"] == "image":
            g["img"] += 1
            g["img_size"] += it["size"]
        else:
            g["vid"] += 1
            g["vid_size"] += it["size"]
    data = {
        "drives": list_drives(),
        "drive_mix": sorted(by_drive.values(), key=lambda g: g["drive"]),
        "total": n,
        "total_size": total_size,
        "img": n_img,
        "vid": n_vid,
        "types": sorted(by_ext.values(), key=lambda g: (-g["count"], g["key"])),
        "sizes": sorted(by_size.values(), key=lambda g: SIZE_ORDER.index(g["key"])),
        "dates": sorted(by_date.values(), key=lambda g: date_rank(g["key"])),
        "tags": sorted(by_tag.values(), key=lambda g: -g["count"]),
        "main": n_main,
        "other_count": n_other,
        "other_size": other_size,
        "sources": [by_tier[k] for k in ("mine", "app", "other") if k in by_tier],
        "srcs": sorted(by_src.values(), key=lambda g: -g["count"]),
        "junk": {"high": j_high, "mid": j_mid,
                 "high_size": j_high_size, "mid_size": j_mid_size},
    }
    _ov_cache.update(sig=sig, data=data, ts=time.time())
    return jsonify(data)


DATE_LABELS = {"d_today": "今天", "d_yest": "昨天", "d_week": "最近 7 天",
               "d_month": "最近 30 天", "dy0": "更早"}


def _label_for(key):
    if key in DATE_LABELS:
        return DATE_LABELS[key]
    if key.startswith("dm"):
        try:
            return "%d 月" % int(key[2:])
        except ValueError:
            pass
    if key.startswith("dy"):
        try:
            return "%d 年" % int(key[2:])
        except ValueError:
            pass
    return key


@app.route("/api/filter-counts")
def api_filter_counts():
    """联动筛选计数：给定已选的前置条件，返回下一个维度的分布。
    大小分档动态生成：对数刻度、上界顶到当前范围内探测到的最大文件。"""
    typ = request.args.get("type", "")        # photos / videos / 空=全部
    tier = request.args.get("tier", "").strip().lower()
    src = request.args.get("src", "").strip().lower()
    jmin = min(max(int(request.args.get("jmin", "0") or 0), 0), 100)
    fext = request.args.get("fext", "").upper()
    fsize = request.args.get("fsize", "")
    fdate = request.args.get("fdate", "")
    ftime = request.args.get("ftime", "mtime")
    tkey = "mtime" if ftime == "mtime" else "ctime"

    with LOCK:
        items = [i for i in state["items"].values() if is_mainstream(i)]
    # 来源/垃圾概览：用未过滤前的全集算，这样切了分层也仍能看到各层数量
    src_agg, j_high, j_mid = {}, 0, 0
    for i in items:
        k = i.get("tier") or "other"
        g = src_agg.setdefault(k, {"key": k, "count": 0, "size": 0})
        g["count"] += 1
        g["size"] += i["size"]
        jk = i.get("junk") or 0
        if jk >= JUNK_HIGH:
            j_high += 1
        elif jk >= JUNK_MID:
            j_mid += 1
    if tier == "clean":
        items = [i for i in items if i.get("tier") != "app"]
    elif tier in ("mine", "app", "other"):
        items = [i for i in items if (i.get("tier") or "other") == tier]
    if src:
        items = [i for i in items if (i.get("src") or "").lower() == src]
    if jmin > 0:
        items = [i for i in items if (i.get("junk") or 0) >= jmin]
    if typ == "photos":
        items = [i for i in items if i["type"] == "image"]
    elif typ == "videos":
        items = [i for i in items if i["type"] == "video"]
    if fdate:
        items = [i for i in items if dbucket(i, tkey)[0] == fdate]
    # 格式维度的联动计数（受其它条件影响）
    by_ext = {}
    for i in items:
        by_ext[i["ext"].upper()] = by_ext.get(i["ext"].upper(), 0) + 1
    if fext:
        items = [i for i in items if i["ext"].upper() == fext]

    buckets, order = size_buckets_for(items)
    if fsize:
        items = [i for i in items if size_bucket_dyn(i, buckets)[0] == fsize]

    by_size, by_date = {}, {}
    for it in items:
        bk, _ = size_bucket_dyn(it, buckets)
        g = by_size.setdefault(bk, {"key": bk, "label": "", "count": 0})
        g["count"] += 1
        dk, _ = dbucket(it, tkey)
        by_date[dk] = by_date.get(dk, 0) + 1
    labels = dict(buckets)
    sizes = [dict(g, label=labels.get(g["key"], g["key"])) for g in
             sorted(by_size.values(), key=lambda g: order.index(g["key"]))]
    dates = sorted(by_date.items(), key=lambda kv: date_rank(kv[0]))
    return jsonify(total=len(items),
                   sources=[src_agg[k] for k in ("mine", "app", "other") if k in src_agg],
                   junk={"high": j_high, "mid": j_mid},
                   buckets=buckets,                   # 全量档位（含空档）供下拉显示
                   exts=sorted(({"key": k, "count": v} for k, v in by_ext.items()),
                               key=lambda g: -g["count"]),
                   sizes=sizes,
                   dates=[{"key": k, "label": DATE_LABELS.get(k) or _label_for(k),
                           "count": c} for k, c in dates])


@app.route("/api/home")
def api_home():
    # 主页展示常见格式（用户指定）：视频条 MP4/MOV 交替混排，照片条 JPG/PNG 交替混排，
    # 保证两种格式都能露面（否则数量多的格式会把少的挤掉）
    PHOTO_PREF = ("jpg", "jpeg", "png")
    VIDEO_PREF = ("mp4", "mov")

    def interleave(pool, prefer, limit=24):
        buckets = {p: [] for p in prefer}
        rest = []
        for i in pool:
            e = i["ext"].lower()
            if e in buckets:
                buckets[e].append(i)
            else:
                rest.append(i)
        out = []
        # 轮转取各偏好格式，直到取满 limit
        while len(out) < limit:
            added = False
            for p in prefer:
                if buckets[p]:
                    out.append(buckets[p].pop(0))
                    added = True
                    if len(out) >= limit:
                        break
            if not added:
                break
        # 不足则用其他主流格式补齐
        out.extend(rest[:limit - len(out)])
        return out

    inc_app = request.args.get("include_app", "") == "1"   # 首页默认不堆 App 数据

    def _keep(i):
        return is_mainstream(i) and (inc_app or i.get("tier") != "app")

    recent = [i for i in get_sorted("all", "", "", "date", "desc") if _keep(i)][:240]
    big = [i for i in get_sorted("all", "", "", "size", "desc") if _keep(i)][:240]
    vids_all = [i for i in get_sorted("video", "", "", "date", "desc") if _keep(i)]
    imgs_all = [i for i in get_sorted("image", "", "", "date", "desc") if _keep(i)]
    vids = interleave(vids_all, VIDEO_PREF)
    imgs = interleave(imgs_all, PHOTO_PREF)
    with LOCK:
        total, total_size = len(state["items"]), 0
        mine = mine_size = app = 0
        for it in state["items"].values():
            total_size += it["size"]
            if it.get("tier") == "app":
                app += 1
            else:
                mine += 1
                mine_size += it["size"]
    return jsonify(strips=[
        {"title": "最近添加", "key": "recent", "items": recent},
        {"title": "占用空间最大", "key": "big", "items": big},
        {"title": "最新视频", "key": "videos", "items": vids},
        {"title": "最新照片", "key": "photos", "items": imgs},
    ], total=total, total_size=total_size,
        mine=mine, mine_size=mine_size, app=app)


@app.route("/api/items")
def api_items():
    view = request.args.get("view", "all")
    key = request.args.get("key", "")
    q = request.args.get("q", "").strip()
    sort = request.args.get("sort", "mtime")
    order = request.args.get("order", "desc")
    # 其他格式（ico/dng/mts…）默认下沉：仅当显式查看该类型、搜索或"其他格式"视图时出现
    others = request.args.get("others", "")           # ""=默认下沉, "1"=只看其他格式
    ftype = request.args.get("ftype", "")
    fext = request.args.get("fext", "").strip()
    fsize = request.args.get("fsize", "")
    fdate = request.args.get("fdate", "")
    ftime = request.args.get("ftime", "mtime")       # 时间依据：mtime=修改（默认）, ctime=创建
    scope = request.args.get("scope", "")            # 联动筛选链第一环：photos / videos
    tier = request.args.get("tier", "").strip().lower()   # clean=不含应用数据；mine/app/other
    src = request.args.get("src", "").strip().lower()     # 来源标签（微信/游戏/下载桌面…）
    jmin = min(max(int(request.args.get("jmin", "0") or 0), 0), 100)   # 最低垃圾分
    limit = min(int(request.args.get("limit", 400) or 400), 1000)
    offset = max(int(request.args.get("offset", 0) or 0), 0)
    out = get_sorted(view, key, q, sort, order)
    # 来源分层 / 垃圾分过滤（放最前，后面的 total、size_sum 都跟着变）
    if tier == "clean":
        out = [i for i in out if i.get("tier") != "app"]
    elif tier in ("mine", "app", "other"):
        out = [i for i in out if (i.get("tier") or "other") == tier]
    if src:
        out = [i for i in out if (i.get("src") or "").lower() == src]
    if jmin > 0:
        out = [i for i in out if (i.get("junk") or 0) >= jmin]
    if view == "all":
        if others == "1":
            out = [i for i in out if not is_mainstream(i)]
        elif not q:
            out = [i for i in out if is_mainstream(i)]
    # 组合筛选（AND）：范围（照片/视频）+ 大小 + 日期
    if scope == "photos":
        out = [i for i in out if i["type"] == "image"]
    elif scope == "videos":
        out = [i for i in out if i["type"] == "video"]
    if fext:
        out = [i for i in out if i["ext"].upper() == fext.upper()]
    if fsize:
        if fsize.startswith("d"):                     # 动态档 key（与 filter-counts 同一套分档）
            scope_items = out
            buckets, _order = size_buckets_for(scope_items)
            out = [i for i in out if size_bucket_dyn(i, buckets)[0] == fsize]
        else:
            out = [i for i in out if size_bucket(i)[0] == fsize]
    if fdate:
        tkey = "mtime" if ftime == "mtime" else "ctime"
        out = [i for i in out if dbucket(i, tkey)[0] == fdate]
    # 供「全选」用：一次拿回整个结果集的精简清单（去掉冗余字段）。
    # 上限 20000 条，避免超大结果把浏览器和一次删除请求撑爆。
    if request.args.get("ids_only") == "1":
        cap = 20000
        return jsonify(total=len(out), truncated=len(out) > cap,
                       size_sum=sum(x["size"] for x in out),
                       items=[{"id": i["id"], "name": i["name"], "path": i["path"],
                               "size": i["size"], "type": i["type"],
                               "mtime": i.get("mtime"), "ctime": i.get("ctime"),
                               "tier": i.get("tier") or "other", "src": i.get("src") or "",
                               "junk": i.get("junk") or 0}
                              for i in out[:cap]])
    page = out[offset:offset + limit]
    return jsonify(total=len(out), size_sum=sum(x["size"] for x in out),
                   items=page)


def crumbs_for(path):
    path = os.path.normpath(path)
    drive, rest = os.path.splitdrive(path)
    if not drive:
        return [{"name": path, "path": path}]
    crumbs = [{"name": drive + "\\", "path": drive + "\\"}]
    cur = drive + "\\"
    for part in [p for p in rest.replace("/", "\\").split("\\") if p]:
        cur = os.path.join(cur, part)
        crumbs.append({"name": part, "path": cur})
    return crumbs


@app.route("/api/browse")
def api_browse():
    """文件夹视图：实时读取磁盘目录（不等扫描）。"""
    path = request.args.get("path", "").strip()
    q = request.args.get("q", "").strip().lower()
    sort = request.args.get("sort", "mtime")
    order = request.args.get("order", "desc")
    drives = list_drives()
    if not path:
        path = drives[0]["path"] if drives else os.path.expanduser("~")
    path = os.path.normpath(os.path.abspath(path))
    if not os.path.isdir(path):
        abort(400)
    dirs, files = [], []
    try:
        with os.scandir(path) as it:
            for e in it:
                try:
                    if e.is_dir(follow_symlinks=False):
                        if not should_skip(e.name):
                            dirs.append({"name": e.name, "path": e.path})
                    elif e.is_file():
                        ext = os.path.splitext(e.name)[1].lower()
                        if ext in MEDIA_EXTS:
                            item = make_item(path, e.name, e.stat())
                            if item and (not q or q in item["name"].lower()):
                                files.append(item)
                except OSError:
                    continue
    except OSError:
        pass
    # 每个子文件夹里的媒体数量（来自索引）
    counts = {}
    with LOCK:
        for it in state["items"].values():
            d = os.path.dirname(it["path"]).lower()
            counts[d] = counts.get(d, 0) + 1
    for d in dirs:
        d["count"] = counts.get(d["path"].lower(), 0)
    dirs.sort(key=lambda d: d["name"].lower())
    keyfn = {"size": lambda x: x["size"],
             "name": lambda x: x["name"].lower(),
             "mtime": lambda x: x["mtime"]}.get(sort)
    if keyfn is None:
        keyfn = lambda x: x.get("ctime") or 0
    files.sort(key=keyfn, reverse=(order == "desc"))
    drive, rest = os.path.splitdrive(path)
    parent = None
    if rest.strip("\\/"):
        parent = os.path.dirname(path)
    return jsonify(path=path, parent=parent, crumbs=crumbs_for(path),
                   dirs=dirs, files=files,
                   drives=[d["letter"] for d in drives])


# ---------------------------------------------------------------- 媒体服务

def thumb_path_for(item):
    key = hashlib.md5(("%s|%s|%s" % (item["path"].lower(), item["mtime"],
                                     item["size"])).encode("utf-8", "surrogatepass")).hexdigest()
    return os.path.join(THUMB_DIR, key + ".jpg")


def ffmpeg_thumb(path):
    if not FFMPEG:
        return None
    for ss in ("1", "0"):
        try:
            r = subprocess.run(
                [FFMPEG, "-y", "-ss", ss, "-i", path, "-vframes", "1",
                 "-vf", "scale='min(400,iw)':-2", "-f", "image2pipe",
                 "-vcodec", "png", "pipe:1"],
                capture_output=True, timeout=20,
                creationflags=subprocess.CREATE_NO_WINDOW)
            if r.returncode == 0 and len(r.stdout) > 500:
                im = Image.open(io.BytesIO(r.stdout)).convert("RGB")
                buf = io.BytesIO()
                im.save(buf, "JPEG", quality=82)
                return buf.getvalue()
        except Exception:
            continue
    return None


def generate_thumb(item):
    data = None
    if item["type"] == "image":
        try:
            with Image.open(item["path"]) as im:
                # 内存优化：JPEG 按 1/2~1/8 降档解码（峰值内存降 5-20 倍）
                try:
                    im.draft("RGB", (400, 400))
                except Exception:
                    pass
                im = ImageOps.exif_transpose(im)
                if im.mode not in ("RGB", "L"):
                    im = im.convert("RGB")
                im.thumbnail((400, 400))
                buf = io.BytesIO()
                im.save(buf, "JPEG", quality=82)
                data = buf.getvalue()
        except Exception:
            data = None
    else:
        data = ffmpeg_thumb(item["path"])
    if not data:
        return None
    tp = thumb_path_for(item)
    try:
        with open(tp, "wb") as f:
            f.write(data)
    except OSError:
        return None
    return tp


def _live_item_by_path(path):
    """按路径现场构造 item（文件夹视图里尚未进索引的文件）。"""
    try:
        if os.path.isfile(path):
            return make_item(os.path.dirname(path), os.path.basename(path),
                             os.stat(path))
    except OSError:
        pass
    return None


# ---------------------------------------------------------------- 文件夹预览图
# 像资源管理器那样：取目录里有代表性的几张图拼成一张方图（1 张铺满 / 2-4 张 2×2）。
FOLDER_THUMB_DIR = os.path.join(CACHE_DIR, "folderthumbs")
FOLDER_THUMB_PX = 256


def _square(im, size):
    """居中裁剪成正方形再缩放（不拉伸变形）。"""
    w, h = im.size
    if w <= 0 or h <= 0:
        raise ValueError("bad image size")
    s = min(w, h)
    left = (w - s) // 2
    top = (h - s) // 2
    return im.crop((left, top, left + s, top + s)).resize((size, size), Image.LANCZOS)


def _load_small(path, px):
    """读一张图（视频取一帧）并转成 RGB。"""
    ext = os.path.splitext(path)[1].lower()
    if ext in VID_EXTS:
        raw = ffmpeg_thumb(path)
        if not raw:
            return None
        im = Image.open(io.BytesIO(raw))
    else:
        im = Image.open(path)
    with im:
        if ext not in VID_EXTS:
            try:
                im.draft("RGB", (px * 2, px * 2))     # JPEG 降档解码，省内存
            except Exception:
                pass
        im = ImageOps.exif_transpose(im)
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        return im.copy()


def folder_pick(d, limit=4):
    """挑目录里有代表性的图：先直接子文件（图片优先），不够再下钻一层，最后才用视频帧。"""
    try:
        names = sorted(os.listdir(d))
    except OSError:
        return []
    imgs, vids = [], []
    for n in names:
        p = os.path.join(d, n)
        if os.path.isdir(p):
            continue
        ext = os.path.splitext(n)[1].lower()
        if ext in IMG_EXTS:
            imgs.append(p)
        elif ext in VID_EXTS:
            vids.append(p)
    out = imgs[:limit]
    if len(out) < limit:                     # 该目录自己图不够 → 看一层子目录
        for n in names:
            sub = os.path.join(d, n)
            if not os.path.isdir(sub):
                continue
            try:
                for m in sorted(os.listdir(sub)):
                    q = os.path.join(sub, m)
                    if os.path.isfile(q) and os.path.splitext(m)[1].lower() in IMG_EXTS:
                        out.append(q)
                        if len(out) >= limit:
                            break
            except OSError:
                continue
            if len(out) >= limit:
                break
    if not out:
        out = vids[:1]
    return out[:limit]


def build_folder_thumb(d):
    picks = folder_pick(d)
    if not picks:
        return None
    tiles = []
    for p in picks:
        try:
            t = _load_small(p, FOLDER_THUMB_PX)
            if t is not None:
                tiles.append(t)
        except Exception:
            continue
    if not tiles:
        return None
    try:
        if len(tiles) == 1:
            canvas = _square(tiles[0], FOLDER_THUMB_PX)
        else:
            canvas = Image.new("RGB", (FOLDER_THUMB_PX, FOLDER_THUMB_PX), (244, 244, 247))
            half = FOLDER_THUMB_PX // 2
            for i, t in enumerate(tiles[:4]):
                canvas.paste(_square(t, half), ((i % 2) * half, (i // 2) * half))
        buf = io.BytesIO()
        canvas.save(buf, "JPEG", quality=82)
        return buf.getvalue()
    except Exception:
        return None


def folder_thumb_path(d):
    try:
        mt = int(os.path.getmtime(d))
    except OSError:
        mt = 0
    key = hashlib.md5((os.path.normcase(d) + "|" + str(mt)).encode("utf-8", "surrogatepass")).hexdigest()
    return os.path.join(FOLDER_THUMB_DIR, key + ".jpg")


@app.route("/api/folder-thumb")
def api_folder_thumb():
    """文件夹预览：拿目录里几张图拼一张方图；取不到就 404（前端会回退成文件夹图标）。"""
    d = (request.args.get("path") or "").strip()
    if not d or not os.path.isdir(d):
        abort(404)
    out = folder_thumb_path(d)
    if os.path.exists(out):
        return send_file(out, mimetype="image/jpeg", conditional=True, max_age=600)
    data = build_folder_thumb(d)
    if not data:
        abort(404)
    try:
        os.makedirs(FOLDER_THUMB_DIR, exist_ok=True)
        with open(out, "wb") as f:
            f.write(data)
        return send_file(out, mimetype="image/jpeg", conditional=True, max_age=600)
    except OSError:
        return send_file(io.BytesIO(data), mimetype="image/jpeg")


@app.route("/api/thumb")
def api_thumb():
    item = state["items"].get(request.args.get("id", ""))
    if not item:
        item = _live_item_by_path(request.args.get("path", ""))
    if not item or not os.path.isfile(item["path"]):
        abort(404)
    tp = thumb_path_for(item)
    if not os.path.exists(tp):
        fut = thumb_futures.get(item["id"])
        if fut is None:
            fut = thumb_pool.submit(generate_thumb, item)
            thumb_futures[item["id"]] = fut
            fut.add_done_callback(lambda _f, k=item["id"]: thumb_futures.pop(k, None))
        try:
            tp = fut.result(timeout=25)
        except Exception:
            tp = None
    if tp and os.path.exists(tp):
        return send_file(tp, mimetype="image/jpeg", conditional=True, max_age=3600)
    abort(404)


def _live_item(iid):
    """已废弃：缩略图/信息接口改为支持 path 参数直接定位。"""
    return None


@app.route("/api/file")
def api_file():
    path = request.args.get("path", "")
    if not path:
        item = state["items"].get(request.args.get("id", ""))
        path = item["path"] if item else ""
    if not path or not os.path.isfile(path):
        abort(404)
    if os.path.splitext(path)[1].lower() not in MEDIA_EXTS:
        abort(403)   # 只允许读取媒体文件
    return send_file(path, conditional=True)   # 支持 Range，视频可拖动播放

# ---------------------------------------------------------------- 视频预览代理
# 为什么需要：大疆原片基本是 HEVC/H.265 10-bit（yuv420p10le）4K，单个十几 GB。
# Chromium 解不了这个编码；就算能解，硬播 16GB 原片也无法流畅拖动。
# 做法：用应用自带的 ffmpeg 转一小段 720p H.264 存成缓存，播放它。
PROXY_DIR = os.path.join(CACHE_DIR, "proxies")
PROXY_SECONDS = 20                 # 默认只转前 20 秒（够看清是哪条素材）
PROXY_MAX_BYTES = 2 * 1024 * 1024 * 1024      # 缓存上限 2GB，超出删最旧的
PROXY_JOBS = {}                    # key -> {status, progress, error}
PROXY_LOCK = threading.Lock()
proxy_pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="proxy")


def proxy_key_for(path, seconds):
    """缓存键：路径 + 大小 + 修改时间 + 片段长度（源文件变了会自动重做）。"""
    try:
        st = os.stat(path)
        raw = "%s|%d|%d|%d" % (os.path.normcase(path), st.st_size, int(st.st_mtime), seconds)
    except OSError:
        raw = "%s|%d" % (os.path.normcase(path), seconds)
    return hashlib.md5(raw.encode("utf-8", "surrogatepass")).hexdigest()


def proxy_out_for(path, seconds):
    return os.path.join(PROXY_DIR, proxy_key_for(path, seconds) + ".mp4")


def _proxy_trim_cache():
    """缓存超上限时删最旧的一些（避免无限增长）。"""
    try:
        files = []
        total = 0
        for n in os.listdir(PROXY_DIR):
            if not n.endswith(".mp4"):
                continue
            p = os.path.join(PROXY_DIR, n)
            try:
                st = os.stat(p)
            except OSError:
                continue
            files.append((st.st_mtime, st.st_size, p))
            total += st.st_size
        if total <= PROXY_MAX_BYTES:
            return
        files.sort()
        for _, size, p in files:
            try:
                os.remove(p)
            except OSError:
                pass
            total -= size
            if total <= PROXY_MAX_BYTES * 0.8:
                break
    except OSError:
        pass


def build_proxy(key, path, seconds):
    """在后台把源片前 seconds 秒转成 720p H.264（浏览器可播）。"""
    out = os.path.join(PROXY_DIR, key + ".mp4")
    tmp = out + ".part"
    with PROXY_LOCK:
        PROXY_JOBS.setdefault(key, {}).update(status="building", progress=0, error="")
    try:
        os.makedirs(PROXY_DIR, exist_ok=True)
        _proxy_trim_cache()
        if not FFMPEG:
            raise RuntimeError("缺少 ffmpeg")
        for p in (tmp, out + ".part.mp4"):
            if os.path.exists(p):
                try:
                    os.remove(p)
                except OSError:
                    pass
        cmd = [
            FFMPEG, "-y", "-nostdin", "-loglevel", "error",
            "-progress", "pipe:1",
            "-i", path,
            "-t", str(seconds),
            "-vf", "scale=-2:720",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
            "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.1",
            "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart",
            "-f", "mp4", tmp,
        ]
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                creationflags=subprocess.CREATE_NO_WINDOW)
        total_us = max(1, seconds * 1000000)
        try:
            for line in proc.stdout:
                s = line.decode("utf-8", "ignore").strip()
                if s.startswith("out_time_us="):
                    v = s.split("=", 1)[1]
                    if v.isdigit():
                        with PROXY_LOCK:
                            PROXY_JOBS.setdefault(key, {})["progress"] = min(99, int(int(v) * 100 / total_us))
                elif s == "progress=end":
                    break
        except Exception:
            pass
        try:
            code = proc.wait(timeout=900)
        except Exception:
            proc.kill()
            code = -1
        err = b""
        try:
            err = proc.stderr.read() or b""
        except Exception:
            err = b""
        ok = code == 0 and os.path.exists(tmp) and os.path.getsize(tmp) > 1024
        if ok:
            os.replace(tmp, out)
            with PROXY_LOCK:
                PROXY_JOBS.setdefault(key, {}).update(status="ready", progress=100, error="")
            log("视频预览已生成: %s (%.1f MB)" % (os.path.basename(out), os.path.getsize(out) / 1048576.0))
        else:
            msg = (err.decode("utf-8", "ignore") or "").strip().splitlines()
            msg = msg[-1][:200] if msg else ("ffmpeg 退出码 %s" % code)
            with PROXY_LOCK:
                PROXY_JOBS.setdefault(key, {}).update(status="error", progress=0, error=msg)
            log("视频预览生成失败: %s -> %s" % (os.path.basename(path), msg))
    except Exception as e:
        with PROXY_LOCK:
            PROXY_JOBS.setdefault(key, {}).update(status="error", progress=0, error=str(e)[:200])
        log("视频预览生成异常: %s" % e)
    finally:
        try:
            if os.path.exists(tmp):
                os.remove(tmp)
        except OSError:
            pass


@app.route("/api/proxy", methods=["GET", "POST"])
def api_proxy():
    """生成 / 查询「可播放预览」：720p H.264，默认前 20 秒，缓存复用。"""
    data = (request.get_json(silent=True) or {}) if request.method == "POST" else {}
    path = data.get("path") or request.args.get("path", "")
    if not path:
        iid = data.get("id") or request.args.get("id", "")
        item = state["items"].get(iid) if iid else None
        path = item["path"] if item else ""
    if not path or not os.path.isfile(path):
        abort(404)
    if os.path.splitext(path)[1].lower() not in VID_EXTS:
        abort(403)
    try:
        seconds = int(data.get("seconds") or request.args.get("seconds") or PROXY_SECONDS)
    except (TypeError, ValueError):
        seconds = PROXY_SECONDS
    seconds = max(3, min(600, seconds))
    if not FFMPEG:
        return jsonify(ok=False, status="error", error="缺少 ffmpeg，无法生成预览")
    key = proxy_key_for(path, seconds)
    out = os.path.join(PROXY_DIR, key + ".mp4")
    url = "/api/proxy/file?key=" + key
    if os.path.exists(out) and os.path.getsize(out) > 1024:
        return jsonify(ok=True, status="ready", progress=100, url=url, cached=True, seconds=seconds)
    want_start = (request.method == "POST") or (request.args.get("start") == "1")
    with PROXY_LOCK:
        j = PROXY_JOBS.get(key)
        if j is None and want_start:
            j = {"status": "queued", "progress": 0, "error": ""}
            PROXY_JOBS[key] = j
            proxy_pool.submit(build_proxy, key, path, seconds)
        if j is None:
            j = {"status": "missing", "progress": 0, "error": ""}
        status = j.get("status", "queued")
        progress = j.get("progress", 0)
        errmsg = j.get("error", "")
    return jsonify(ok=(status != "error"), status=status, progress=progress, error=errmsg,
                   url=(url if status == "ready" else None), cached=False, seconds=seconds)


@app.route("/api/proxy/file")
def api_proxy_file():
    key = request.args.get("key", "")
    if not re.match(r"^[0-9a-f]{32}$", key):
        abort(400)                              # 只允许我们自己生成的键，杜绝路径穿越
    p = os.path.join(PROXY_DIR, key + ".mp4")
    if not os.path.isfile(p):
        abort(404)
    return send_file(p, mimetype="video/mp4", conditional=True)


def _exif_str(v):
    if isinstance(v, bytes):
        v = v.decode("utf-8", "ignore")
    return str(v or "").strip()[:60]


def _exif_ts(v):
    """EXIF 时间字符串 -> 时间戳（失败返回 0）。"""
    if not v:
        return 0
    s = str(v).strip().replace(":", "-", 2)
    try:
        import datetime as _dt
        return _dt.datetime.strptime(s[:19], "%Y-%m-%d %H:%M:%S").timestamp()
    except Exception:
        return 0


def _exif_gps(v):
    try:
        return float(v[0]) + float(v[1]) / 60.0 + float(v[2]) / 3600.0
    except Exception:
        return None


def _read_exif(im):
    """读拍摄信息：机型/镜头/拍摄时间/GPS/方向。读不到就返回空，绝不抛错。"""
    out = {}
    try:
        ex = im.getexif()
    except Exception:
        return out
    if not ex:
        return out
    make = _exif_str(ex.get(271))
    model = _exif_str(ex.get(272))
    cam = ""
    if make and model:
        cam = model if make.lower() in model.lower() else "%s %s" % (make, model)
    else:
        cam = model or make
    if cam:
        out["camera"] = cam
    if ex.get(42036):
        out["lens"] = _exif_str(ex.get(42036))
    ts = _exif_ts(ex.get(36867) or ex.get(36868) or ex.get(306))
    if ts:
        out["shot_at"] = int(ts)
    try:
        g = ex.get_ifd(0x8825)
        lat = _exif_gps(g.get(2))
        lng = _exif_gps(g.get(4))
        if lat is not None and lng is not None:
            if str(g.get(1, "N")).upper().startswith("S"):
                lat = -lat
            if str(g.get(3, "E")).upper().startswith("W"):
                lng = -lng
            out["gps"] = [round(lat, 6), round(lng, 6)]
    except Exception:
        pass
    if ex.get(274):
        try:
            out["orientation"] = int(ex.get(274))
        except Exception:
            pass
    return out


def probe_image(path):
    try:
        with Image.open(path) as im:
            out = {"width": im.width, "height": im.height}
            out.update(_read_exif(im))
            return out
    except Exception:
        return {}


def probe_video(path):
    if not FFPROBE:
        return {}
    try:
        r = subprocess.run(
            [FFPROBE, "-v", "quiet", "-print_format", "json",
             "-show_format", "-show_streams", path],
            capture_output=True, timeout=15,
            creationflags=subprocess.CREATE_NO_WINDOW)
        meta = json.loads(r.stdout.decode("utf-8", "ignore") or "{}")
        vs = next((s for s in meta.get("streams", [])
                   if s.get("codec_type") == "video"), {})
        out = {}
        if vs.get("width"):
            out["width"], out["height"] = vs["width"], vs["height"]
        if vs.get("codec_name"):
            out["codec"] = vs["codec_name"]
        dur = vs.get("duration") or meta.get("format", {}).get("duration")
        if dur:
            out["duration"] = round(float(dur), 1)
        return out
    except Exception:
        return {}


@app.route("/api/info")
def api_info():
    item = state["items"].get(request.args.get("id", ""))
    if not item:
        item = _live_item_by_path(request.args.get("path", ""))
    if not item:
        abort(404)
    info = dict(item)
    if item["type"] == "image":
        info.update(probe_image(item["path"]))
    else:
        info.update(probe_video(item["path"]))
    return jsonify(info)


# ---------------------------------------------------------------- 文件操作

def unique_path(p):
    if not os.path.exists(p):
        return p
    base, ext = os.path.splitext(p)
    i = 1
    while True:
        np = "%s (%d)%s" % (base, i, ext)
        if not os.path.exists(np):
            return np
        i += 1


def item_id(path):
    return hashlib.md5(path.lower().encode("utf-8", "surrogatepass")).hexdigest()[:16]


@app.route("/api/clipboard", methods=["POST"])
def api_clipboard():
    data = request.get_json(force=True)
    action = data.get("action")
    if action not in ("copy", "cut"):
        abort(400)
    paths = [p for p in (data.get("paths") or []) if os.path.isfile(p)]
    clipboard["action"] = action
    clipboard["paths"] = paths
    return jsonify(ok=True, count=len(paths), action=action)


@app.route("/api/transfer", methods=["POST"])
def api_transfer():
    """复制或移动。paths 显式给出（拖拽/多选），否则用剪贴板（粘贴）。"""
    data = request.get_json(force=True)
    action = data.get("action") or clipboard["action"]
    if action == "cut":            # 剪贴板语义 -> 传输语义
        action = "move"
    paths = data.get("paths")
    if not paths:
        paths = clipboard["paths"]
    target = data.get("target") or ""
    if action not in ("copy", "move"):
        return jsonify(ok=False, error="无效操作"), 400
    if not target or not os.path.isdir(target):
        return jsonify(ok=False, error="目标文件夹不存在"), 400
    done, errors = 0, []
    pairs = []                      # 供撤销使用：[[原路径, 新路径], ...]
    for p in paths:
        if not os.path.isfile(p):
            errors.append("文件不存在或已被移动")
            continue
        name = os.path.basename(p)
        try:
            dst = unique_path(os.path.join(target, name))
            if action == "move":
                shutil.move(p, dst)
                with LOCK:
                    state["items"].pop(item_id(p), None)
                new = make_item(target, os.path.basename(dst), os.stat(dst))
                if new:
                    with LOCK:
                        state["items"][new["id"]] = new
            else:
                shutil.copy2(p, dst)
            pairs.append([p, dst])
            done += 1
        except Exception as ex:
            errors.append("%s: %s" % (name, ex))
    if action == "move" and not data.get("paths"):
        # 剪切是"一次性"的：粘贴成功后清空；复制可继续多次粘贴
        clipboard["action"] = None
        clipboard["paths"] = []
    save_index()
    log_op(action, pairs, label=("移动到 " if action == "move" else "复制到 ") + target)
    return jsonify(ok=True, done=done, errors=errors)


@app.route("/api/delete", methods=["POST"])
def api_delete():
    if not send2trash:
        return jsonify(ok=False, error="缺少 send2trash 库，请运行: pip install send2trash"), 400
    data = request.get_json(force=True)
    paths = data.get("paths") or []
    done, errors = 0, []
    for p in paths:
        if not os.path.isfile(p):
            continue
        try:
            send2trash(p)
            with LOCK:
                state["items"].pop(item_id(p), None)
            done += 1
        except Exception as ex:
            errors.append("%s: %s" % (os.path.basename(p), ex))
    save_index()
    return jsonify(ok=True, done=done, errors=errors)


@app.route("/api/stat")
def api_stat():
    """报告一个路径在磁盘上的真实类型 —— 供"点路径链接正确定位"用。

    为什么需要：前端光看字符串猜不出目录还是文件（"6款"没有点、"9.11.12.13" 有点，
    纯靠扩展名会把带点的文件夹当成文件），猜错就会多跳/少跳一层。
    """
    p = (request.args.get("path") or "").strip()
    if not p:
        abort(400)
    p = os.path.normpath(p)
    is_dir = os.path.isdir(p)
    out = {
        "path": p,
        "exists": os.path.exists(p),
        "is_dir": is_dir,
        "is_file": os.path.isfile(p),
        "name": os.path.basename(p) or p,
    }
    if not is_dir:
        try:
            out["size"] = os.path.getsize(p)
        except OSError:
            out["exists"] = False
    return jsonify(out)


@app.route("/api/reveal", methods=["POST"])
def api_reveal():
    data = request.get_json(force=True)
    p = data.get("path") or ""
    item = state["items"].get(data.get("id", ""))
    if item:
        p = item["path"]
    if not p or not os.path.isfile(p):
        abort(404)
    subprocess.Popen(["explorer", "/select,", os.path.normpath(p)])
    return jsonify(ok=True)


@app.route("/api/open_default", methods=["POST"])
def api_open_default():
    """用系统默认播放器/看图程序打开（HEVC 等浏览器不支持编码的兜底方案）。"""
    data = request.get_json(force=True)
    p = data.get("path") or ""
    item = state["items"].get(data.get("id", ""))
    if item:
        p = item["path"]
    if not p or not os.path.isfile(p):
        abort(404)
    os.startfile(os.path.normpath(p))        # noqa: 系统默认关联程序
    return jsonify(ok=True)


@app.route("/api/reveal_path", methods=["POST"])
def api_reveal_path():
    """在系统文件管理器中打开：文件 → 定位选中；目录 → 打开该目录。"""
    data = request.get_json(force=True)
    p = (data.get("path") or "").strip().strip('"')
    if not p:
        abort(400)
    p = os.path.normpath(p)
    if os.path.isfile(p):
        subprocess.Popen(["explorer", "/select,", p])
    elif os.path.isdir(p):
        subprocess.Popen(["explorer", p])
    else:
        return jsonify(ok=False, error="路径不存在: " + p), 404
    return jsonify(ok=True)


# ---------------------------------------------------------------- 热更新（Gitee Release 检查 + 下载合并 + 升级）

APP_VERSION = "1.3.16"
RELEASE_BASE = "https://gitee.com/api/v5/repos/tang-changxu/media-manager"
# 可选令牌：私有仓库/限流时使用（环境变量 GITEE_TOKEN 或此处留空走匿名）
GITEE_TOKEN = os.environ.get("GITEE_TOKEN", "")


def _gitee_token():
    return (os.environ.get("GITEE_TOKEN")
            or (_settings.get("gitee_token") or "")).strip()


def _gitee_release_latest():
    tk = _gitee_token()
    url = RELEASE_BASE + "/releases/latest"
    if tk:
        url += "?access_token=" + tk
    try:
        with urllib.request.urlopen(urllib.request.Request(url), timeout=15) as r:
            return json.loads(r.read().decode("utf-8", "ignore"))
    except urllib.error.HTTPError:
        # 回退：取列表第一个（Gitee 列表按创建时间倒序）
        url = RELEASE_BASE + "/releases"
        if tk:
            url += "?access_token=" + tk
        with urllib.request.urlopen(urllib.request.Request(url), timeout=15) as r:
            lst = json.loads(r.read().decode("utf-8", "ignore"))
        return lst[0] if lst else {}
_update_lock = threading.Lock()
_UPDATE_UA = "Mozilla/5.0 (MediaHub-Updater)"
# 进度状态：老版本只有 phase/pct/file，用户看得到的只有按钮上那个几乎不动的百分比。
# 现在把「已下/总量/速度/当前分卷/落盘目录」都暴露出来，界面才能画真进度条并给出路径。
_update_state = {"phase": "idle", "pct": 0, "file": "", "error": "", "dir": "",
                 "done": 0, "total": 0, "speed": 0.0, "part": 0, "parts": 0,
                 "started": 0.0, "cancel": False}


def _upd(**kw):
    with _update_lock:
        _update_state.update(kw)


def _upd_get():
    with _update_lock:
        return dict(_update_state)


def _upd_head_len(url):
    """先探分卷大小：进度条从一开始就有总数，而不是只有个跳来跳去的百分比。"""
    try:
        req = urllib.request.Request(url, method="HEAD",
                                     headers={"User-Agent": _UPDATE_UA})
        with urllib.request.urlopen(req, timeout=20) as r:
            return int(r.headers.get("Content-Length") or 0)
    except Exception:
        return 0


def _upd_fetch(url, dst, base_done, grand, want=0, tries=3):
    """流式下载一份分卷：实时进度 + 超时 + 重试 + 已下完跳过。

    老实现用 urllib.request.urlretrieve()：整份下载期间进度恒为 0%，且没有超时 ——
    一旦连接卡住（代理/杀软/慢速网络）就永远停在「下载中 0%」，既不报错也不提示，
    用户只能干等。这里改成流式读 + 每 0.4 秒回写进度 + 30 秒超时 + 3 次重试。
    """
    for attempt in range(1, tries + 1):
        if _upd_get().get("cancel"):
            raise RuntimeError("已取消下载")
        try:
            if want and os.path.isfile(dst) and os.path.getsize(dst) == want:
                _upd(done=base_done + want, speed=0.0)      # 已下完的份不重下
                return want
            req = urllib.request.Request(url, headers={"User-Agent": _UPDATE_UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                total = int(r.headers.get("Content-Length") or want or 0)
                tmp = dst + ".part"
                got, t0, last = 0, time.time(), 0.0
                with open(tmp, "wb") as f:
                    while True:
                        chunk = r.read(256 * 1024)
                        if not chunk:
                            break
                        f.write(chunk)
                        got += len(chunk)
                        if _upd_get().get("cancel"):
                            raise RuntimeError("已取消下载")
                        now = time.time()
                        if now - last > 0.4:
                            _upd(done=base_done + got,
                                 speed=round(got / max(now - t0, 0.001) / 1e6, 2),
                                 pct=int(100.0 * (base_done + got) / grand) if grand else 0)
                            last = now
                if total and got != total:
                    raise IOError("下载不完整：%d/%d 字节" % (got, total))
                os.replace(tmp, dst)
                _upd(done=base_done + got, speed=0.0,
                     pct=int(100.0 * (base_done + got) / grand) if grand else 0)
                return got
        except Exception as ex:
            if _upd_get().get("cancel"):
                raise RuntimeError("已取消下载")
            if attempt >= tries:
                raise RuntimeError("下载失败（已重试 %d 次）：%s" % (tries, ex))
            _upd(error="第 %d 次下载失败，正在重试：%s" % (attempt, ex))
            time.sleep(2 * attempt)


@app.route("/api/update/check")
def api_update_check():
    """查询 Gitee 最新 Release，与当前版本比较。"""
    try:
        rel = _gitee_release_latest()
    except Exception as ex:
        return jsonify(ok=False, error="检查更新失败: %s" % ex), 502
    tag = (rel.get("tag_name") or "").lstrip("v")
    latest = tag or "0"
    has_new = latest > APP_VERSION
    assets = [{"name": a.get("name"), "url": a.get("browser_download_url")}
              for a in (rel.get("assets") or [])]
    return jsonify(ok=True, current=APP_VERSION, latest=latest, has_new=has_new,
                   notes=(rel.get("body") or "")[:800], assets=assets)


@app.route("/api/update/progress")
def api_update_progress():
    return jsonify(_upd_get())


def _update_worker(assets):
    """后台下载分卷并合并成完整安装程序（Gitee 单附件 100MB 限制 -> 分卷方案）。"""
    try:
        _upd(phase="downloading", pct=0, file="", error="", done=0, total=0,
             speed=0.0, part=0, parts=0, started=time.time(), cancel=False)
        p1 = next((a for a in assets if "part1" in (a.get("name") or "")), None)
        if not p1:
            raise RuntimeError("最新 Release 未找到分卷附件")
        base = p1["name"].replace(".part1.rar", "")
        urls = [p1["url"]]
        u2 = next((a["url"] for a in assets
                   if a.get("name") == base + ".part2.rar"), None)
        if u2:
            urls.append(u2)
        tmp = os.path.join(DATA_DIR, "update")
        os.makedirs(tmp, exist_ok=True)
        _upd(dir=tmp, parts=len(urls))
        import struct
        wants = [_upd_head_len(u) for u in urls]
        grand = sum(wants)
        _upd(total=grand)
        chunks, fname, base_done = [], "", 0
        for i, (url, want) in enumerate(zip(urls, wants), 1):
            dst = os.path.join(tmp, "%s.part%d.rar" % (base, i))
            _upd(part=i, file=dst)          # 停在当前分卷文件上，界面能"打开所在文件夹"
            got = _upd_fetch(url, dst, base_done, grand, want)
            data = open(dst, "rb").read()
            magic = b"MHPART" + bytes([1, 0, 0, 0])
            off = data.find(magic)
            if off < 0:
                raise RuntimeError("分卷损坏：part%d（可重试，或到 Gitee 发布页手动下载）" % i)
            n, nl = struct.unpack("<II", data[off + len(magic): off + len(magic) + 8])
            nm = data[off + len(magic) + 8: off + len(magic) + 8 + nl].decode("utf-8")
            chunks.append(data[off + len(magic) + 8 + nl + 8:])
            fname = nm or fname
            base_done += got
        merged = os.path.join(tmp, fname)
        with open(merged, "wb") as f:
            for c in chunks:
                f.write(c)
        if os.path.getsize(merged) != sum(len(c) for c in chunks):
            raise RuntimeError("合并结果大小异常")
        _upd(phase="ready", pct=100, file=merged, speed=0.0)
    except Exception as ex:
        _upd(phase="error", error=str(ex), speed=0.0)


@app.route("/api/update/cancel", methods=["POST"])
def api_update_cancel():
    """取消下载（已下完的分卷保留，重试时不会重下）。"""
    _upd(cancel=True)
    return jsonify(ok=True)


@app.route("/api/update/download", methods=["POST"])
def api_update_download():
    data = request.get_json(force=True) or {}
    assets = data.get("assets") or []
    if not assets:
        return jsonify(ok=False, error="没有附件清单"), 400
    if _upd_get().get("phase") == "downloading":
        return jsonify(ok=True, already=True)
    threading.Thread(target=_update_worker, args=(assets,), daemon=True).start()
    return jsonify(ok=True)


@app.route("/api/update/install", methods=["POST"])
def api_update_install():
    """运行下载合并好的安装程序（静默升级），随后退出当前应用。"""
    data = request.get_json(force=True) or {}
    exe = data.get("exe") or _upd_get().get("file") or ""
    if not exe or not os.path.isfile(exe):
        return jsonify(ok=False, error="安装包不存在"), 404
    subprocess.Popen([exe], close_fds=True)
    def _quit():
        time.sleep(2)
        os._exit(0)
    threading.Thread(target=_quit, daemon=True).start()
    return jsonify(ok=True, restarting=True)

# ---------------------------------------------------------------- 热更新 END


# ---------------------------------------------------------------- 重命名

@app.route("/api/rename", methods=["POST"])
def api_rename():
    data = request.get_json(force=True)
    p = data.get("path") or ""
    new_name = safe_name(data.get("new_name") or "", "")
    if not new_name:
        return jsonify(ok=False, error="名称不能为空"), 400
    if not os.path.isfile(p):
        return jsonify(ok=False, error="文件不存在"), 404
    dst = os.path.join(os.path.dirname(p), new_name)
    if os.path.exists(dst) and dst.lower() != p.lower():
        return jsonify(ok=False, error="同名文件已存在"), 400
    try:
        os.rename(p, dst)
        log_op("rename", [[p, dst]], label="重命名 " + new_name)
    except OSError as ex:
        return jsonify(ok=False, error=str(ex)), 400
    with LOCK:
        old = state["items"].pop(item_id(p), None)
    item = make_item(os.path.dirname(dst), new_name, os.stat(dst))
    if item:
        if old:                       # 保留导入时的归类标注
            for k in ("tag", "note", "imported"):
                if k in old:
                    item[k] = old[k]
        with LOCK:
            state["items"][item["id"]] = item
    save_index()
    return jsonify(ok=True, item=item)


# ---------------------------------------------------------------- 导入归类

_imports = {}      # batch -> {"files": [...], "bytes": int}


def fmt_dur_s(s):
    s = int(round(s))
    h, m = s // 3600, s % 3600 // 60
    return "%d:%02d:%02d" % (h, m, s % 60) if h else "%d:%02d" % (m, s % 60)


@app.route("/api/import/upload", methods=["POST"])
def api_import_upload():
    """浏览器把拖进来的文件流式传到暂存区（不占内存）。"""
    batch = safe_name(request.args.get("batch", "batch"), "batch")
    name = safe_name(request.args.get("name", ""), "file")
    # 原文件路径（前端用 Electron 的 pathForFile 拿到）——"剪切"要靠它，别用文件名去猜：
    # 暂存名经过 safe_name/unique_path（重名会加后缀），跟原名不一定一样。
    src_path = str(request.args.get("src", "") or "").strip()
    bdir = os.path.join(STAGING_DIR, batch)
    os.makedirs(bdir, exist_ok=True)
    dst = unique_path(os.path.join(bdir, name))
    size = 0
    try:
        with open(dst, "wb") as f:
            while True:
                chunk = request.stream.read(1 << 20)
                if not chunk:
                    break
                f.write(chunk)
                size += len(chunk)
    except OSError as ex:
        return jsonify(ok=False, error=str(ex)), 500
    rec = _imports.setdefault(batch, {"files": [], "bytes": 0})
    rec["files"].append(dst)
    rec["bytes"] += size
    if src_path and os.path.isfile(src_path):
        rec.setdefault("origin", {})[dst] = src_path
    return jsonify(ok=True, staged=len(rec["files"]), bytes=rec["bytes"])


@app.route("/api/import/url", methods=["POST"])
def api_import_url():
    """接收从网页拖图进来时的图片链接，服务端下载到暂存区。"""
    data = request.get_json(force=True)
    batch = safe_name(data.get("batch", "batch"), "batch")
    url = (data.get("url") or "").strip()
    if not url.lower().startswith(("http://", "https://")):
        return jsonify(ok=False, error="仅支持 http(s) 图片链接"), 400
    bdir = os.path.join(STAGING_DIR, batch)
    os.makedirs(bdir, exist_ok=True)
    name = os.path.basename(urllib.parse.urlparse(url).path) or "image"
    name = safe_name(name, "image")
    dst = unique_path(os.path.join(bdir, name))
    ctype = ""
    try:
        rq = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(rq, timeout=60) as resp, open(dst, "wb") as f:
            shutil.copyfileobj(resp, f, 1 << 20)
            ctype = resp.headers.get_content_type()
    except Exception as ex:
        try:
            os.remove(dst)
        except OSError:
            pass
        return jsonify(ok=False, error=str(ex)), 500
    # 链接没有扩展名时按 content-type 补
    if os.path.splitext(dst)[1].lower() not in MEDIA_EXTS:
        ct_ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif",
                  "image/webp": ".webp", "image/bmp": ".bmp",
                  "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov"}
        want = ct_ext.get(ctype)
        if not want:
            try:
                os.remove(dst)
            except OSError:
                pass
            return jsonify(ok=False, error="链接不是可识别的媒体文件"), 400
        new = unique_path(os.path.join(bdir, os.path.splitext(os.path.basename(dst))[0] + want))
        os.replace(dst, new)
        dst = new
    rec = _imports.setdefault(batch, {"files": [], "bytes": 0})
    rec["files"].append(dst)
    rec["bytes"] += os.path.getsize(dst)
    return jsonify(ok=True, staged=len(rec["files"]), name=os.path.basename(dst))


@app.route("/api/import/targets")
def api_import_targets():
    """导入时可选的「已有文件夹」：资料库根 + 其下两级子目录（DFS 顺序，便于按层级缩进展示）。"""
    root = library_root()
    out = []
    if os.path.isdir(root):
        out.append({"path": root, "name": os.path.basename(root), "depth": 0})

        def walk(d, depth):
            if depth > 2 or len(out) > 400:
                return
            try:
                subs = sorted([n for n in os.listdir(d)
                               if not n.startswith(".") and os.path.isdir(os.path.join(d, n))])
            except OSError:
                return
            for n in subs:
                if len(out) > 400:
                    return
                p = os.path.join(d, n)
                out.append({"path": p, "name": n, "depth": depth})
                walk(p, depth + 1)

        walk(root, 1)
    return jsonify(ok=True, library=root, targets=out)


@app.route("/api/import/commit", methods=["POST"])
def api_import_commit():
    """把暂存区文件归类入库：自动选盘、建目录、写资料清单、打标签。"""
    data = request.get_json(force=True)
    batch = data.get("batch", "")
    rec = _imports.pop(batch, None)
    # 本地文件走「直接移动」：同盘是瞬时重命名，跨盘也只复制一次（比"上传暂存再入库"少一份拷贝）
    local_paths = [p for p in (data.get("local_paths") or [])
                   if isinstance(p, str) and p and os.path.isfile(p)]
    if not rec and not local_paths:
        return jsonify(ok=False, error="批次不存在或已导入"), 404
    if not rec:
        rec = {"files": [], "bytes": 0}
    files = [f for f in rec["files"] if os.path.isfile(f)]
    ok_staged = set()        # 只有"确实入库成功"的暂存文件，其对应的原文件才允许删
    category = safe_name(data.get("category") or "", "未分类")
    note = str(data.get("note") or "").strip()
    by_date = bool(data.get("by_date"))
    target = str(data.get("target") or "").strip()
    if target and os.path.isdir(target):
        # 在下拉里选了「已有文件夹」→ 直接放进去，不再自动新建分类目录
        folder = os.path.abspath(target)
        if not str(data.get("category") or "").strip():
            category = safe_name(os.path.basename(folder), "未分类")
    else:
        folder = library_root(data.get("drive"), need_bytes=rec["bytes"])
        # 命名规则：资料库/2026-10-7 航拍 —— 永远单层（日期+分类，同日同类自动合并）
        day_tag = "%d-%d-%d" % (time.localtime().tm_year, time.localtime().tm_mon, time.localtime().tm_mday)
        folder = os.path.join(folder, (day_tag + " " if by_date else "") + category)
    os.makedirs(folder, exist_ok=True)

    entries, total = [], 0
    # 统一成"待搬运清单"：(要搬的文件, 它的原始路径/None, 是否本来就是本地直搬)
    moves = [(f, (rec.get("origin") or {}).get(f) or f, False) for f in files]
    moves += [(p, p, True) for p in local_paths]
    moved_direct, failed_direct = 0, []
    for f, orig, is_local in moves:
        name = os.path.basename(f)
        dst = unique_path(os.path.join(folder, name))
        try:
            shutil.move(f, dst)
        except OSError as ex:
            entries.append({"名称": name, "错误": str(ex)})
            if is_local:
                failed_direct.append(name)
            continue
        ok_staged.add(f)     # 到这里才算落地，原文件才允许删
        if is_local:
            moved_direct += 1     # 本地直搬：原文件就是它自己，已经"搬"过去了
        st = os.stat(dst)
        item = make_item(folder, os.path.basename(dst), st)
        if item:
            item["tag"] = category
            item["note"] = note
            item["imported"] = time.time()
            with LOCK:
                state["items"][item["id"]] = item
        _dir_tags[folder.lower()] = {"tag": category, "note": note}
        ext = os.path.splitext(dst)[1].lower()
        entry = {"名称": os.path.basename(dst), "类型": "图片" if ext in IMG_EXTS else "视频",
                 "大小": st.st_size,
                 "文件创建日期": time.strftime("%Y-%m-%d %H:%M", time.localtime(st.st_ctime)),
                 "导入日期": time.strftime("%Y-%m-%d %H:%M")}
        info = probe_image(dst) if ext in IMG_EXTS else probe_video(dst)
        if info.get("width"):
            entry["分辨率"] = "%d×%d" % (info["width"], info["height"])
        if info.get("duration"):
            entry["时长"] = fmt_dur_s(info["duration"])
        if note:
            entry["备注"] = note
        entries.append(entry)
        total += st.st_size

    manifest = os.path.join(folder, "_资料清单.json")
    doc = {"分类": category, "备注": note, "目标位置": folder,
           "更新时间": time.strftime("%Y-%m-%d %H:%M:%S"), "文件": []}
    if os.path.exists(manifest):           # 同一分类多次导入时合并清单
        try:
            with open(manifest, encoding="utf-8") as fh:
                doc["文件"] = json.load(fh).get("文件", [])
        except Exception:
            pass
    doc["文件"].extend(entries)
    doc["文件数"] = len(doc["文件"])
    try:
        with open(manifest, "w", encoding="utf-8") as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=1)
    except OSError:
        pass
    save_index()
    save_dir_tags()
    shutil.rmtree(os.path.join(STAGING_DIR, batch), ignore_errors=True)

    # ---- 剪切语义：导入成功后删掉原文件（桌面/下载夹不再留副本）----
    # 安全线：①只有明确 move_sources 才动手；②只有"确实入库成功"的暂存文件才对应删原文件；
    #         ③原文件本来就在资料库里的一律不删。原文件路径取"上传时记录"的（准确），
    #         没有记录时才退回前端传来的 sources。
    moved_src, kept_src, report = 0, 0, []
    if data.get("move_sources"):
        root_low = os.path.normcase(os.path.abspath(library_root()))
        cands = []
        for staged, orig in (rec.get("origin") or {}).items():
            if staged in ok_staged and orig:
                cands.append((orig, "上传记录"))
        for src in (data.get("sources") or []):
            if isinstance(src, str) and src and not any(c[0] == src for c in cands):
                cands.append((src, "前端列表"))
        for src, how in cands:
            sp = os.path.abspath(src)
            if not os.path.isfile(sp):
                report.append({"file": src, "action": "跳过-不存在"})
                continue
            low = os.path.normcase(sp)
            if low == root_low or low.startswith(root_low + os.sep):
                kept_src += 1
                report.append({"file": os.path.basename(sp), "action": "保留-在资料库内"})
                continue
            try:
                os.remove(sp)
                moved_src += 1
                report.append({"file": os.path.basename(sp), "action": "已删除(" + how + ")"})
            except OSError as ex:
                kept_src += 1
                report.append({"file": os.path.basename(sp), "action": "删除失败:" + str(ex)})
        log("导入剪切: 删除 %d 个，保留 %d 个" % (moved_src, kept_src))

    return jsonify(ok=True, folder=folder, count=len(entries),
                   total=total, manifest=manifest,
                   moved_sources=moved_src, kept_sources=kept_src, move_report=report,
                   moved_direct=moved_direct, failed_direct=failed_direct)


@app.route("/api/import/cancel", methods=["POST"])
def api_import_cancel():
    data = request.get_json(force=True)
    batch = data.get("batch", "")
    rec = _imports.pop(batch, None)
    shutil.rmtree(os.path.join(STAGING_DIR, batch), ignore_errors=True)
    return jsonify(ok=True, removed=len(rec["files"]) if rec else 0)


@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    if request.method == "POST":
        data = request.get_json(force=True)
        if "library_name" in data:
            _v = str(data.get("library_name") or "").strip()
            if _v:                            # 空值不覆盖（保护用户自定义的库名）
                _settings["library_name"] = safe_name(_v, "资料库")
        if "library_drive" in data:
            v = str(data.get("library_drive") or "").strip().rstrip(":\\").upper()[:2]
            # 保险：主盘留空时自动补"剩余空间最大的盘"，避免空主盘导致导入落到意料外的盘
            if not v:
                drives = [d for d in list_drives() if d["free"] > (1 << 30)]
                v = max(drives, key=lambda d: d["free"])["letter"] if drives else ""
            _settings["library_drive"] = v
        if "backup_drive" in data:
            _settings["backup_drive"] = str(data.get("backup_drive") or "").strip().rstrip(":\\").upper()[:2]
        if "organize_by_date" in data:
            _settings["organize_by_date"] = bool(data.get("organize_by_date"))
        if "initialized" in data:
            _settings["initialized"] = bool(data.get("initialized"))
        if "gitee_token" in data:                  # Gitee 私人令牌（热更新用）
            _settings["gitee_token"] = str(data.get("gitee_token") or "").strip()
        if isinstance(data.get("ai"), dict):       # AI 模型配置
            ai = _settings.setdefault("ai", {})
            for k in ("protocol", "base_url", "api_key", "model",
                      "chat_path", "models_path"):
                if k in data["ai"]:
                    ai[k] = str(data["ai"][k] or "").strip()
            if "available_models" in data["ai"]:   # 一键获取到的列表持久化
                lst = data["ai"]["available_models"]
                if isinstance(lst, list):
                    ai["available_models"] = [str(x)[:120] for x in lst if x][:300]
        save_settings()
    return jsonify(ok=True, settings=_settings, library_root=library_root())


# ---------------------------------------------------------------- 收录白名单

@app.route("/api/source/mark", methods=["POST"])
def api_source_mark():
    """把某个目录强制标记为「我的素材 / 应用数据 / 下载桌面」，或加入永不判垃圾名单。"""
    data = request.get_json(force=True) or {}
    raw = str(data.get("path") or "").strip()
    action = str(data.get("action") or "").strip().lower()
    if not raw:
        return jsonify(ok=False, error="缺少 path"), 400
    p = os.path.abspath(raw)
    if data.get("isFile") or os.path.isfile(p):
        p = os.path.dirname(p)
    key = _norm_prefix(p)
    ov = _settings.setdefault("source_overrides", {})
    keeps = _settings.setdefault("junk_keep", [])
    if action in ("mine", "app", "other"):
        ov[key] = action
    elif action == "auto":
        for k in [k for k in ov if _norm_prefix(k) == key]:
            ov.pop(k, None)
    elif action == "keep":
        if not any(_norm_prefix(k) == key for k in keeps):
            keeps.append(key)
    elif action == "unkeep":
        _settings["junk_keep"] = [k for k in keeps if _norm_prefix(k) != key]
    else:
        return jsonify(ok=False, error="未知操作: %s" % action), 400
    _SRC_DIR_CACHE.clear()
    changed = reannotate(key)
    save_settings()
    save_index()
    return jsonify(ok=True, changed=changed, overrides=_settings.get("source_overrides"),
                   keep=_settings.get("junk_keep"))


# ---------------------------------------------------------------- 本机特征扫描（拍摄信息 + 感知哈希）
# 零模型费用：只读图片头与降采样像素。增量：大小/修改时间没变的直接跳过；
# 随时可停，下次接着跑。产物落在用户数据目录的 features.json，重装不丢。

FEATURES_FILE = os.path.join(DATA_DIR, "features.json")
_feats = {}
_feats_loaded = False
_feat_lock = threading.Lock()
_feat_state = {"running": False, "stop": False, "done": 0, "total": 0,
               "phase": "", "errors": 0, "started": 0, "finished": 0}


def load_features():
    """读特征库（懒加载，只读一次）。"""
    global _feats, _feats_loaded
    if _feats_loaded:
        return _feats
    try:
        with open(FEATURES_FILE, encoding="utf-8") as f:
            data = json.load(f)
        _feats = data if isinstance(data, dict) else {}
    except Exception:
        _feats = {}
    _feats_loaded = True
    return _feats


def save_features():
    tmp = FEATURES_FILE + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(_feats, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, FEATURES_FILE)
    except OSError:
        pass


def feat_of(iid):
    return _feats.get(iid) if _feats_loaded else None


def _perceptual_hashes(im):
    """aHash + dHash（各 64 位）。纯 PIL 实现，不引入 numpy，安装包不会变大。"""
    g = im.convert("L")
    a = g.resize((8, 8), Image.BILINEAR)
    px = a.tobytes()
    avg = sum(px) / 64.0
    ha = 0
    for i, v in enumerate(px):
        if v > avg:
            ha |= 1 << i
    d = g.resize((9, 8), Image.BILINEAR)
    dp = d.tobytes()
    hd = 0
    for r in range(8):
        base = r * 9
        for c in range(8):
            if dp[base + c] > dp[base + c + 1]:
                hd |= 1 << (r * 8 + c)
    return ha, hd


def extract_features(path):
    """读一张图的拍摄信息 + 感知哈希。draft() 让 JPEG 走降采样解码，快很多。"""
    with Image.open(path) as im:
        try:
            im.draft("L", (64, 64))
        except Exception:
            pass
        exif = _read_exif(im)
        ha, hd = 0, 0
        try:
            ha, hd = _perceptual_hashes(im)
        except Exception:
            pass
    out = {}
    if ha or hd:
        out["a"] = "%016x" % ha
        out["d"] = "%016x" % hd
    if exif.get("camera"):
        out["cam"] = exif["camera"]
    if exif.get("shot_at"):
        out["dt"] = int(exif["shot_at"])
    if exif.get("gps"):
        out["g"] = exif["gps"]
    return out


def _reannotate_ids(ids):
    """只重算这批（扫描过程中滚动静默更新，避免每批都全量重算）。"""
    with LOCK:
        targets = [state["items"][i] for i in ids if i in state["items"]]
    for it in targets:
        annotate_item(it)
    bust_caches()


def features_worker(threads=4, limit=0):
    """可续跑的特征扫描：只处理没算过（或大小/时间变了）的图片。"""
    load_features()
    with LOCK:
        images = [(it["id"], it["path"], it.get("size") or 0, it.get("mtime") or 0)
                  for it in state["items"].values() if it.get("type") == "image"]
    todo = [j for j in images
            if not (lambda f: f and f.get("s") == j[2] and abs((f.get("t") or 0) - j[3]) < 1)(_feats.get(j[0]))]
    if limit:
        todo = todo[:limit]
    with _feat_lock:
        _feat_state.update(running=True, stop=False, done=0, total=len(todo),
                           phase="扫描拍摄信息与相似特征", errors=0,
                           started=time.time(), finished=0)
    if not todo:
        with _feat_lock:
            _feat_state.update(running=False, phase="已是最新", finished=time.time())
        return
    batch = []

    def one(job):
        if _feat_state.get("stop"):
            return None
        iid, path, size, mt = job
        rec = {"s": size, "t": mt}
        try:
            rec.update(extract_features(path))
        except Exception:
            rec["bad"] = 1                 # 记下来，读不了的文件不必每次重试
            with _feat_lock:
                _feat_state["errors"] = _feat_state.get("errors", 0) + 1
        with _feat_lock:
            _feats[iid] = rec
            _feat_state["done"] = _feat_state.get("done", 0) + 1
            batch.append(iid)
            if len(batch) >= 400:
                ids, batch[:] = batch[:], []
                save_features()
                _reannotate_ids(ids)
        return iid

    try:
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=max(1, int(threads or 4))) as pool:
            list(pool.map(one, todo))
    finally:
        save_features()
        if batch:
            _reannotate_ids(batch[:])
        reannotate()                       # 收尾全量对齐（保证保护规则无遗漏）
        with _feat_lock:
            _feat_state["running"] = False
            _feat_state["finished"] = time.time()
            _feat_state["phase"] = "已停止" if _feat_state.get("stop") else "完成"
        _pending_cache["ts"] = 0.0        # 扫描一结束就让「待补数量」立刻刷新（别再吃 3 秒缓存）


_pending_cache = {"n": 0, "ts": 0.0}


def features_pending():
    """还有多少张图没算（或已失效）。3 秒缓存，够界面轮询用。"""
    now = time.time()
    if now - _pending_cache["ts"] < 3:
        return _pending_cache["n"]
    load_features()
    with LOCK:
        items = [(it["id"], it.get("size") or 0, it.get("mtime") or 0)
                 for it in state["items"].values() if it.get("type") == "image"]
    n = 0
    for iid, size, mt in items:
        f = _feats.get(iid)
        if not (f and f.get("s") == size and abs((f.get("t") or 0) - mt) < 1):
            n += 1
    _pending_cache.update(n=n, ts=now)
    return n


@app.route("/api/features/progress")
def api_features_progress():
    load_features()
    with _feat_lock:
        st = dict(_feat_state)
        busy = st.get("running")
    st["stored"] = len(_feats)
    if not busy:
        st["pending"] = features_pending()
    return jsonify(st)


@app.route("/api/features/scan", methods=["POST"])
def api_features_scan():
    data = request.get_json(silent=True) or {}
    if data.get("stop"):
        _feat_state["stop"] = True
        return jsonify(ok=True, stopping=True)
    if _feat_state.get("running"):
        return jsonify(ok=True, running=True)
    threads = min(max(int(data.get("threads") or 4), 1), 8)
    limit = min(max(int(data.get("limit") or 0), 0), 200000)
    threading.Thread(target=features_worker, args=(threads, limit), daemon=True).start()
    return jsonify(ok=True, started=True)


@app.route("/api/features/similar")
def api_features_similar():
    """找相似图：128 位（aHash+dHash）汉明距离 ≤ 阈值的都算，跨目录。"""
    load_features()
    iid = request.args.get("id", "")
    dist = min(max(int(request.args.get("dist") or 10), 0), 40)
    ref = state["items"].get(iid)
    f = _feats.get(iid)
    if not ref or not f or not f.get("a"):
        return jsonify(ok=False, error="这张图还没算特征，先跑一次特征扫描", items=[], total=0)
    xa, xd = int(f["a"], 16), int(f["d"], 16)
    hits = []
    for oid, g in _feats.items():
        if oid == iid or not g.get("a"):
            continue
        try:
            d = (int(g["a"], 16) ^ xa).bit_count() + (int(g["d"], 16) ^ xd).bit_count()
        except Exception:
            continue
        if d <= dist:
            hits.append((d, oid))
    hits.sort()
    out = [dict(ref, dist=0)]
    for d, oid in hits[:299]:
        o = state["items"].get(oid)
        if o:
            out.append(dict(o, dist=d))
    return jsonify(ok=True, total=len(hits) + 1, dist=dist, items=out)


# ---------------------------------------------------------------- 智能相册 & 操作撤销

# 智能相册：把「当前筛选」整套存下来（来源分层/来源标签/垃圾分/格式/大小/日期/搜索/排序），
# 存进 settings.json，侧栏常驻。这才是"我的库"，而不是软件写死的菜单。
SAVED_VIEWS_KEY = "saved_views"

# 操作日志：所有可逆的文件操作都记一笔（移动/复制/重命名），支持撤销上一步。
# 删除不在其中 —— 删除进的是系统回收站，由用户在回收站里还原。
OPS_FILE = os.path.join(DATA_DIR, "ops.json")
_ops = []
_ops_loaded = False
MAX_OPS = 50


def load_ops():
    global _ops, _ops_loaded
    if _ops_loaded:
        return _ops
    try:
        with open(OPS_FILE, encoding="utf-8") as f:
            d = json.load(f)
        _ops = d if isinstance(d, list) else []
    except Exception:
        _ops = []
    _ops_loaded = True
    return _ops


def save_ops():
    tmp = OPS_FILE + ".tmp"
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(_ops[:MAX_OPS], f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, OPS_FILE)
    except OSError:
        pass


def log_op(kind, pairs, label=""):
    """记一次可撤销的操作。pairs = [[原路径, 新路径], ...]"""
    pairs = [[a, b] for a, b in (pairs or []) if a and b]
    if not pairs:
        return
    load_ops()
    _ops.insert(0, {"ts": time.time(), "kind": kind, "label": label or kind,
                    "count": len(pairs), "pairs": pairs, "undone": False})
    del _ops[MAX_OPS:]
    save_ops()


def _move_back(pairs):
    """按 [[原, 新]] 反向搬回去（撤销移动/重命名共用）。"""
    done, errs = 0, []
    for src, dst in pairs:
        if not os.path.exists(dst):
            errs.append("%s 已不在原位" % os.path.basename(dst))
            continue
        if os.path.exists(src):
            # 原位置被别的文件占了：换个不冲突的名字放回去，别覆盖
            src = unique_path(src)
        try:
            os.makedirs(os.path.dirname(src), exist_ok=True)
            shutil.move(dst, src)
            with LOCK:
                state["items"].pop(item_id(dst), None)
            it = make_item(os.path.dirname(src), os.path.basename(src), os.stat(src))
            if it:
                with LOCK:
                    state["items"][it["id"]] = it
            done += 1
        except OSError as ex:
            errs.append("%s: %s" % (os.path.basename(dst), ex))
    save_index()
    return done, errs


@app.route("/api/views", methods=["GET", "POST"])
def api_views():
    """智能相册：GET 列表；POST 保存/删除。"""
    if request.method == "POST":
        data = request.get_json(force=True) or {}
        action = str(data.get("action") or "save").strip().lower()
        name = safe_name(data.get("name") or "", "").strip()
        views = list(_settings.get(SAVED_VIEWS_KEY) or [])
        if action == "delete":
            if not name:
                return jsonify(ok=False, error="缺少相册名"), 400
            _settings[SAVED_VIEWS_KEY] = [v for v in views if v.get("name") != name]
            save_settings()
            return jsonify(ok=True, views=_settings[SAVED_VIEWS_KEY])
        view = data.get("view")
        if not name:
            return jsonify(ok=False, error="请给这个相册起个名字"), 400
        if not isinstance(view, dict):
            return jsonify(ok=False, error="view 内容不对"), 400
        rec = {"name": name[:40], "view": view, "ts": time.time()}
        views = [v for v in views if v.get("name") != rec["name"]]
        views.insert(0, rec)
        _settings[SAVED_VIEWS_KEY] = views[:60]
        save_settings()
        return jsonify(ok=True, views=_settings[SAVED_VIEWS_KEY])
    return jsonify(views=_settings.get(SAVED_VIEWS_KEY) or [])


@app.route("/api/ops")
def api_ops():
    load_ops()
    last = _ops[0] if _ops else None
    return jsonify(
        can_undo=bool(last and not last.get("undone")),
        last=({"kind": last["kind"], "label": last.get("label", ""),
               "count": last.get("count", 0), "ts": last.get("ts", 0),
               "undone": bool(last.get("undone"))} if last else None),
        ops=[{"ts": o.get("ts", 0), "kind": o.get("kind"), "label": o.get("label", ""),
              "count": o.get("count", 0), "undone": bool(o.get("undone"))}
             for o in _ops[:20]])


@app.route("/api/ops/undo", methods=["POST"])
def api_ops_undo():
    """撤销上一步：移动/重命名搬回原位；复制把副本送进回收站。"""
    load_ops()
    if not _ops:
        return jsonify(ok=False, error="没有可撤销的操作"), 400
    op = _ops[0]
    if op.get("undone"):
        return jsonify(ok=False, error="上一步已经撤销过了"), 400
    kind = op.get("kind") or "move"
    pairs = op.get("pairs") or []
    if kind in ("move", "rename"):
        done, errs = _move_back(pairs)
    elif kind == "copy":
        if not send2trash:
            return jsonify(ok=False, error="缺少 send2trash，无法撤销复制"), 400
        done, errs = 0, []
        for _src, dst in pairs:
            try:
                if os.path.exists(dst):
                    send2trash(dst)
                    with LOCK:
                        state["items"].pop(item_id(dst), None)
                    done += 1
            except Exception as ex:
                errs.append("%s: %s" % (os.path.basename(dst), ex))
        save_index()
    else:
        return jsonify(ok=False, error="这类操作不支持撤销：%s" % kind), 400
    op["undone"] = True
    save_ops()
    bust_caches()
    return jsonify(ok=True, undone=kind, done=done, errors=errs[:20])


# ---------------------------------------------------------------- 重复文件清理

dup_state = {"running": False, "done": 0, "total": 0, "phase": "",
             "groups": [], "finished": 0}


def _md5_file(path, quick=False):
    """quick: 头部 256KB 粗筛指纹；否则三段指纹（头/中/尾各 1MB，小文件全量）。"""
    h = hashlib.md5()
    with open(path, "rb") as f:
        if quick:
            h.update(f.read(1 << 18))
        else:
            size = os.path.getsize(path)
            h.update(f.read(1 << 20))
            if size > (1 << 21):
                f.seek(size >> 1)
                h.update(f.read(1 << 20))
                f.seek(-(1 << 20), 2)
                h.update(f.read(1 << 20))
            else:
                for chunk in iter(lambda: f.read(1 << 20), b""):
                    h.update(chunk)
    return h.hexdigest()


def dups_worker():
    """两阶段比对：先按文件大小分组 → 首块指纹粗筛 → 全量 MD5 确认。"""
    try:
        with LOCK:
            items = [i for i in state["items"].values() if i["size"] > 0]
        by_size = {}
        for it in items:
            by_size.setdefault(it["size"], []).append(it)
        cand = [v for v in by_size.values() if len(v) > 1]
        dup_state.update(running=True, done=0, groups=[],
                         total=sum(len(v) for v in cand), phase="指纹比对中")
        buckets, n = {}, 0
        for group in cand:
            for it in group:
                try:
                    key = _md5_file(it["path"], quick=True)
                except OSError:
                    key = None
                if key:
                    buckets.setdefault((it["size"], key), []).append(it)
                n += 1
                dup_state["done"] = n
        groups_map = {}
        m = 0
        dup_state["phase"] = "全量校验中"
        for group in buckets.values():
            if len(group) < 2:
                continue
            for it in group:
                try:
                    key = _md5_file(it["path"])
                except OSError:
                    continue
                groups_map.setdefault(key, []).append(it)
                m += 1
                dup_state["done"] = dup_state["total"] + m
        groups = []
        for group in groups_map.values():
            if len(group) < 2:
                continue
            group.sort(key=lambda x: x.get("ctime") or 0)
            groups.append({"key": group[0]["id"], "size": group[0]["size"],
                           "items": group})
        groups.sort(key=lambda g: -g["size"] * (len(g["items"]) - 1))
        dup_state.update(groups=groups, running=False, finished=time.time(),
                         phase="完成")
    except Exception:
        dup_state.update(running=False, phase="分析出错")


@app.route("/api/dups/scan", methods=["POST"])
def api_dups_scan():
    if dup_state["running"]:
        return jsonify(ok=True, running=True)
    threading.Thread(target=dups_worker, daemon=True).start()
    return jsonify(ok=True)


@app.route("/api/dups")
def api_dups():
    groups = dup_state["groups"]
    wasted = sum(g["size"] * (len(g["items"]) - 1) for g in groups)
    dupcnt = sum(len(g["items"]) - 1 for g in groups)
    return jsonify(running=dup_state["running"], done=dup_state["done"],
                   total=dup_state["total"], phase=dup_state["phase"],
                   groups=groups[:400], wasted=wasted, dup_count=dupcnt)


@app.route("/api/dups/delete", methods=["POST"])
def api_dups_delete():
    if not send2trash:
        return jsonify(ok=False, error="缺少 send2trash 库"), 400
    data = request.get_json(force=True)
    paths = data.get("paths") or []
    done, errors = 0, []
    delset = set()
    for p in paths:
        if os.path.isfile(p):
            try:
                send2trash(p)
                with LOCK:
                    state["items"].pop(item_id(p), None)
                delset.add(p.lower())
                done += 1
            except Exception as ex:
                errors.append(str(ex))
    for g in dup_state["groups"]:
        g["items"] = [i for i in g["items"] if i["path"].lower() not in delset]
    dup_state["groups"] = [g for g in dup_state["groups"] if len(g["items"]) > 1]
    save_index()
    return jsonify(ok=True, done=done, errors=errors)


# ---------------------------------------------------------------- AI 助手（对话 + 电脑操作）

AI_ASSISTANT_SYSTEM = (
    "你是「资料管家」内置的媒体管理助手，运行在用户的本机图片/视频管理应用里，"
    "帮用户查找、整理、回答关于本机媒体文件的问题。"
    "\n\n可用电脑操作工具（需要执行操作时，只回复一行 JSON，不要附加其他文字）：\n"
    '{"tool":"search_files","args":{"q":"文件名关键词(可空)","type":"all/image/video","limit":20,'
    '"since_days":1,"min_size_mb":50,"in_path":"限定目录前缀(可空)"}}  搜索。'
    "since_days=只看最近N天内修改的；min_size_mb=只看大于N MB的；in_path=只看该目录下的；"
    "默认自动排除缓存/临时目录\n"
    '{"tool":"list_dirs","args":{"path":"目录"}}  列出某目录下的子文件夹及各自的媒体数量，用于探索目录结构\n'
    '{"tool":"edit_drafts","args":{}}  探测剪映/达芬奇的草稿（哪些视频被剪辑过）\n'
    '{"tool":"file_stats","args":{}}  媒体库总体统计\n'
    '{"tool":"recent_files","args":{"limit":10}}  最近添加\n'
    '{"tool":"largest_files","args":{"limit":10}}  占用空间最大\n'
    '{"tool":"open_reveal","args":{"path":"完整路径"}}  在资源管理器中定位文件\n'
    '{"tool":"move_files","args":{"paths":["路径"],"target":"目标文件夹"}}  移动文件\n'
    '{"tool":"delete_files","args":{"paths":["路径"]}}  移入回收站（每次最多20个）\n'
    "\n搜索策略（重要）：\n"
    "1. 用户提到时间（今天/最近/上周）→ 必须带 since_days（今天=1、最近7天=7）；\n"
    "2. 用户提到素材/视频类型 → 设置 type；素材类文件通常很大 → 配合 min_size_mb（航拍/相机素材建议 50 以上）；\n"
    "3. 不要凭空猜测文件名关键词去硬搜；先按时间/大小/类型缩小范围，结果为空就放宽条件；\n"
    "4. 找文件优先用 search_files（可加 in_path 限定目录范围）；list_dirs 只在需要确认某个目录内容时用，最多 1-2 次，不要一层层翻目录；\n"
    "5. 拿到结果后用简洁中文总结（数量、大小、位置），引用文件时给出完整路径；\n"
    "6. 用户问\"剪过的视频\"、\"剪辑过的素材\"、\"剪映/达芬奇项目\" → 先调 edit_drafts 拿草稿列表，"
    "再按草稿名和时间匹配媒体库文件；剪映草稿内容已加密，不要尝试读取草稿内部，只用草稿名和时间。"
    "\n关于「我的素材 / 应用数据」：库里会把文件分成「我的素材」（自己拍/整理的）和"
    "「应用数据」（微信、QQ、游戏、安装包等 App 数据）。search_files 默认只搜「我的素材」，"
    "要连 App 数据一起找需显式加 include_app=1；被问「有多少照片视频」这类总量时，"
    "请把两类的数字都说清楚。\n"
    "\n规则：需要数据时先调用工具；一次只调用一个工具；不需要工具时正常对话。"
    "路径必须使用工具结果中出现的完整路径，不要自己拼。"
)


def _tool_lines(items):
    return "\n".join("- %s | %s | %s" % (i["name"], human_size_cn(i["size"]), i["path"])
                     for i in items)


def human_size_cn(n):
    u = ["B", "KB", "MB", "GB", "TB"]
    i = 0
    while n >= 1024 and i < len(u) - 1:
        n /= 1024
        i += 1
    return ("%.0f" % n if i == 0 or n >= 100 else "%.1f" % n) + " " + u[i]


CACHE_HINTS = ("\\cache\\", "/cache/", "\\temp\\", "/temp/", "thumbnail",
               "缩略图", "\\tmp\\", "/tmp/")


def _exec_tool(name, args):
    """执行 AI 请求的电脑操作，返回文本结果。"""
    args = args or {}
    with LOCK:
        snapshot = list(state["items"].values())
    if name == "search_files":
        q = str(args.get("q") or "").strip().lower()
        typ = args.get("type") or "all"
        limit = min(int(args.get("limit") or 20), 50)
        in_path = str(args.get("in_path") or "").strip().lower()   # 限定目录范围
        since_days = args.get("since_days")
        min_mb = args.get("min_size_mb")
        inc_cache = bool(args.get("include_cache"))
        inc_app = bool(args.get("include_app"))          # 默认不搜 App 数据
        want_tier = str(args.get("tier") or "").strip().lower()
        now = time.time()
        try:
            since_cut = now - float(since_days) * 86400 if since_days is not None else None
        except (TypeError, ValueError):
            since_cut = None
        try:
            min_bytes = float(min_mb) * (1 << 20) if min_mb is not None else None
        except (TypeError, ValueError):
            min_bytes = None
        hits = []
        for i in snapshot:
            if typ != "all" and i["type"] != typ:
                continue
            if q and q not in i["name"].lower():
                continue
            if since_cut is not None and (i.get("mtime") or 0) < since_cut:
                continue
            if min_bytes is not None and i["size"] < min_bytes:
                continue
            if not inc_cache:
                pl = i["path"].lower()
                if any(k in pl for k in CACHE_HINTS):
                    continue
            if in_path and in_path not in i["path"].lower():
                continue
            t = i.get("tier") or "other"
            if want_tier in ("mine", "app", "other"):
                if t != want_tier:
                    continue
            elif not inc_app and t == "app":
                continue
            hits.append(i)
        if not hits:
            return "没有找到匹配的文件（可尝试放宽 since_days / min_size_mb / q 条件，或用 list_dirs 探索目录）"
        if q:
            hits.sort(key=lambda x: (x["name"].lower().find(q), -(x.get("mtime") or 0)))
        else:
            hits.sort(key=lambda x: -(x.get("mtime") or 0))
        scope_note = "" if (inc_app or want_tier) else "（已排除 App 数据，要一起看请加 include_app=1）"
        return "找到 %d 个%s（显示前 %d 个，格式：名称 | 大小 | 修改时间 | 路径）：\n%s" % (
            len(hits), scope_note, min(limit, len(hits)), _tool_lines(hits[:limit]))
    if name == "list_dirs":
        p = args.get("path") or ""
        if not p or not os.path.isdir(p):
            return "目录不存在: " + str(p)
        counts = {}
        for i in snapshot:
            d = os.path.dirname(i["path"]).lower()
            counts[d] = counts.get(d, 0) + 1
        try:
            subdirs = [e for e in os.scandir(p)
                       if e.is_dir(follow_symlinks=False) and not should_skip(e.name)]
        except OSError as ex:
            return "读取失败: %s" % ex
        lines = ["- %s%s" % (e.name, ("（%d 个媒体）" % counts.get(e.path.lower(), 0))
                             if counts.get(e.path.lower()) else "")
                 for e in sorted(subdirs, key=lambda x: x.name.lower())[:60]]
        return "目录 %s 下共 %d 个子文件夹：\n%s" % (p, len(subdirs), "\n".join(lines))
    if name == "file_stats":
        mine = [i for i in snapshot if (i.get("tier") or "other") != "app"]
        appn = [i for i in snapshot if (i.get("tier") or "other") == "app"]
        jnk = [i for i in snapshot if (i.get("junk") or 0) >= JUNK_HIGH]
        total = sum(i["size"] for i in snapshot)
        img = sum(1 for i in snapshot if i["type"] == "image")
        return ("媒体库共 %d 个项目（图片 %d、视频 %d），总大小 %s；其中「我的素材」%d 个、"
                "应用数据 %d 个；高置信垃圾候选 %d 个。查文件默认只查「我的素材」，"
                "要看 App 数据请加 include_app=1。" % (
                    len(snapshot), img, len(snapshot) - img, human_size_cn(total),
                    len(mine), len(appn), len(jnk)))
    if name == "recent_files":
        hits = sorted(snapshot, key=lambda x: -(x.get("ctime") or 0))[:min(int(args.get("limit") or 10), 30)]
        return "最近添加：\n" + _tool_lines(hits)
    if name == "largest_files":
        hits = sorted(snapshot, key=lambda x: -x["size"])[:min(int(args.get("limit") or 10), 30)]
        return "占用空间最大：\n" + _tool_lines(hits)
    if name == "open_reveal":
        p = args.get("path") or ""
        if not os.path.isfile(p):
            return "文件不存在: " + p
        subprocess.Popen(["explorer", "/select,", os.path.normpath(p)])
        return "已在资源管理器中定位: " + p
    if name == "move_files":
        paths = [p for p in (args.get("paths") or [])][:20]
        target = args.get("target") or ""
        if not paths:
            return "没有给出要移动的文件"
        if not target or not os.path.isdir(target):
            return "目标文件夹不存在: " + target
        done, errs = [], []
        ai_pairs = []
        for p in paths:
            if not os.path.isfile(p):
                errs.append(p)
                continue
            dst = unique_path(os.path.join(target, os.path.basename(p)))
            try:
                shutil.move(p, dst)
                with LOCK:
                    state["items"].pop(item_id(p), None)
                item = make_item(target, os.path.basename(dst), os.stat(dst))
                if item:
                    with LOCK:
                        state["items"][item["id"]] = item
                done.append(os.path.basename(dst))
                ai_pairs.append([p, dst])
            except OSError as ex:
                errs.append("%s(%s)" % (p, ex))
        log_op("move", ai_pairs, label="AI 移动到 " + target)
        save_index()
        return "已移动 %d 个到 %s%s" % (len(done), target,
                                        ("；失败: " + "; ".join(errs)) if errs else "")
    if name == "delete_files":
        if not send2trash:
            return "本机缺少 send2trash 库，无法删除"
        paths = [p for p in (args.get("paths") or []) if os.path.isfile(p)][:20]
        done = 0
        for p in paths:
            try:
                send2trash(p)
                with LOCK:
                    state["items"].pop(item_id(p), None)
                done += 1
            except OSError:
                pass
        save_index()
        return "已把 %d 个文件移入回收站" % done
    if name == "edit_drafts":
        rows = _scan_edit_drafts()
        if not rows:
            return "没有探测到剪映/达芬奇的草稿位置"
        lines = ["探测到 %d 个草稿（格式：软件 | 草稿名 | 修改时间 | 内部媒体数 | 路径）：" % len(rows)]
        lines += ["- %s | %s | %s | %s | %s" % (r["软件"], r["草稿名"], r["修改时间"], r["内部媒体数"], r["路径"])
                  for r in rows[:30]]
        return "\n".join(lines)
    return "未知工具: " + str(name)


def _scan_edit_drafts():
    """探测剪映/达芬奇的草稿与缓存位置（草稿内容多已加密，取草稿名/时间/内部媒体数）。"""
    roots = []
    appdata = os.environ.get("APPDATA", "")
    for L in "CDEF":
        roots.append("%s:\\JianyingPro Drafts" % L)
        roots.append("%s:\\JianyingPro\\Drafts" % L)
    roots.append(os.path.join(appdata, "JianyingPro", "User Data", "Projects", "com.lveditor.draft"))
    davinci = []
    for base in (appdata, os.environ.get("LOCALAPPDATA", "")):
        davinci.append(os.path.join(base, "Blackmagic Design", "DaVinci Resolve", "Resolve Projects"))
    found = []
    for root in roots:
        if not os.path.isdir(root):
            continue
        for name in sorted(os.listdir(root)):
            dp = os.path.join(root, name)
            if not os.path.isdir(dp) or name.startswith("."):
                continue
            mt = os.path.getmtime(dp)
            for hint in ("draft_content.json", ".backup"):
                hp = os.path.join(dp, hint)
                if os.path.exists(hp):
                    mt = max(mt, os.path.getmtime(hp))
            comb = os.path.join(dp, "Resources", "combination")
            nmedia = 0
            if os.path.isdir(comb):
                nmedia = sum(1 for f in os.listdir(comb)
                             if f.lower().endswith((".mp4", ".mov", ".avi", ".mkv", ".aac", ".mp3", ".wav")))
            found.append({"软件": "剪映", "草稿名": name, "修改时间": time.strftime("%Y-%m-%d %H:%M", time.localtime(mt)),
                          "内部媒体数": nmedia, "路径": dp})
    for root in davinci:
        if not os.path.isdir(root):
            continue
        found.append({"软件": "达芬奇", "草稿名": "(项目库)", "修改时间": "",
                      "内部媒体数": 0, "路径": root})
    return found


def _fix_lone_backslashes(s):
    """把非法的单反斜杠修成 JSON 合法写法（\\\\），已经是 \\\\ 或 \\" 的原样保留。

    模型写 Windows 路径常用单反斜杠（"K:\\素材\\2026\\a.mp4"），这在 JSON 里非法。
    旧实现那句正则少写了一个反斜杠（r'\\(?!...' 而不是 r'\\\\(?!...'），修复形同虚设，
    于是劣化到 ast.literal_eval —— 而 Python 会把 "\\2026" 当八进制转义、把 "\\t" 当制表符，
    路径被改成乱字符后工具只能报「文件不存在」，表现出来就是「让 AI 办事它办不到」。
    这里的取舍：工具参数以路径为主，单反斜杠一律按字面量处理。
    """
    out = []
    i, n = 0, len(s)
    while i < n:
        c = s[i]
        if c == "\\" and i + 1 < n and s[i + 1] in ("\\", '"'):
            out.append(c)                  # 已经写对的 \\ 或 \" 保持不变
            out.append(s[i + 1])
            i += 2
            continue
        out.append("\\\\" if c == "\\" else c)
        i += 1
    return "".join(out)


def _dsml_json(frag):
    """解析工具调用参数里的 JSON；Windows 单反斜杠路径等非法转义自动修复。"""
    try:
        return json.loads(frag)
    except Exception:
        pass
    fixed = _fix_lone_backslashes(frag)
    try:
        return json.loads(fixed)
    except Exception:
        pass
    try:
        import ast
        return ast.literal_eval(fixed)
    except Exception:
        return {}


def _extract_dsml(content):
    """宽松提取 DSML 工具调用（deepseek 等模型内置协议）：
    <|DSML|| invoke name="tool"> ... <|DSML|| parameter name="args">{json}</|DSML| parameter>"""
    out = []
    positions = [(m.start(), m.group(1)) for m in re.finditer(r'invoke\s+name="([\w_]+)"', content)]
    for idx, (pos, tool) in enumerate(positions):
        if tool == "calls":
            continue
        end = positions[idx + 1][0] if idx + 1 < len(positions) else len(content)
        body = content[pos:end]
        am = re.search(r'name="args"[^>]*>(\{[\s\S]*?\})\s*<', body)
        out.append({"tool": tool, "args": _dsml_json(am.group(1)) if am else {}})
    return out


def _extract_action(content):
    """从模型回复里提取第一个完整的 {"tool":...} JSON（括号平衡，容忍嵌套/字符串）。"""
    i = content.find("{")
    while i != -1:
        depth = in_str = esc = 0
        for j in range(i, len(content)):
            c = content[j]
            if in_str:
                if esc:
                    esc = False
                elif c == "\\":
                    esc = True
                elif c == '"':
                    in_str = False
            elif c == '"':
                in_str = True
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    frag = content[i:j + 1]
                    try:
                        obj = json.loads(frag)
                    except Exception:
                        # 模型常把 Windows 路径写成单反斜杠（"K:\素材\a.mp4"），严格 JSON 会解析失败。
                        # 复用 DSML 那套容错解析，否则整条动作会被静默丢掉 —— 表现就是「让它办事它没反应」
                        obj = _dsml_json(frag)
                    if isinstance(obj, dict) and "tool" in obj:
                        return obj
                    break
        i = content.find("{", i + 1)
    return None


@app.route("/api/ai/agent", methods=["POST"])
def api_ai_agent():
    cfg = _ai_cfg()
    if not (cfg.get("base_url") and cfg.get("model")):
        return jsonify(ok=False, error="尚未配置模型，请先在侧栏「AI 模型」里完成配置"), 400
    data = request.get_json(force=True) or {}
    history = [m for m in (data.get("messages") or [])
               if isinstance(m, dict) and m.get("role") in ("user", "assistant")]
    if not history:
        return jsonify(ok=False, error="消息为空"), 400
    allow_tools = bool(data.get("allow_tools"))
    system = AI_ASSISTANT_SYSTEM
    if not allow_tools:
        system += "\n\n当前用户处于「只读模式」，你不能调用工具；请只根据常识与用户描述回答，"
        system += "如需数据请告诉用户把权限切到「完全访问」。"
    think = str(data.get("thinking") or "off")
    if think == "on":
        system += "\n\n思考模式已开启：先在心里逐步推理，再输出最终答案；最终答案保持简洁。"
    elif think == "deep":
        system += ("\n\n深度思考模式已开启：请系统性推理——先拆解用户意图，规划需要哪些工具与顺序，"
                   "逐项核对信息是否充分，再输出结构化、可执行的最终答案（适当分点）。")
    ctx = str(data.get("context") or "").strip()
    if ctx:
        system += "\n\n用户当前正在浏览：" + ctx
    msgs = [{"role": "system", "content": system}] + history[-24:]
    steps, reply = [], ""
    _seen_calls = {}                       # 重复调用检测（模型绕圈时保护）
    for _round in range(50):               # 50 步纯保险丝，正常查询远用不到
        try:
            content = _ai_chat_messages(cfg, msgs)
        except Exception as ex:
            return jsonify(ok=False, error="模型调用失败: %s" % ex), 502
        actions = _extract_dsml(content)
        action = actions[0] if actions else _extract_action(content)
        if action and not allow_tools:
            reply = ("AI 想执行电脑操作（%s），但「允许电脑操作」未开启。\n"
                     "请在对话框顶部勾选该开关后重新发送。" % action.get("tool"))
            break
        if not action:
            reply = content.strip()
            break
        # 同一工具+同样的参数连续出现 3 次 → 判定绕圈，停止避免空转
        _sig = json.dumps(action, ensure_ascii=False, sort_keys=True)
        _seen_calls[_sig] = _seen_calls.get(_sig, 0) + 1
        if _seen_calls[_sig] >= 3:
            reply = "已拿到当前可查到的信息，先汇总给你（避免重复查询）：" if steps else \
                "没找到匹配结果，换个描述我再试"
            break
        result = _exec_tool(action.get("tool"), action.get("args"))
        steps.append({"tool": action.get("tool"), "args": action.get("args"),
                      "summary": result[:300]})
        msgs.append({"role": "assistant", "content": json.dumps(action, ensure_ascii=False)})
        msgs.append({"role": "user", "content": "工具执行结果：\n" + result +
                     "\n\n请继续（如已有足够信息请直接回答用户）。"})
    return jsonify(ok=True, reply=reply or "（无回复）", steps=steps)


def _ai_chat_messages(cfg, msgs):
    url = _ai_url_candidates(cfg, "chat")[0]
    body = json.dumps({"model": cfg.get("model"), "messages": msgs,
                       "temperature": 0.3, "stream": False}).encode()
    last_err = None
    for url in _ai_url_candidates(cfg, "chat"):
        try:
            data = _ai_request(url, cfg, body=body, timeout=120)
            content = ""
            try:
                content = data["choices"][0]["message"]["content"]
            except Exception:
                pass
            if not content:
                content = (data.get("message") or {}).get("content") or data.get("response") or ""
            if content:
                return content
            last_err = ValueError("模型返回内容为空")
        except Exception as ex:
            last_err = ex
    raise last_err or RuntimeError("无可用请求地址")


# ---------------------------------------------------------------- AI 对话导出

def _export_dirs():
    """候选导出目录（按优先级）。

    杀软的「受控文件夹访问」或组策略会拦未签名程序写「文档/桌面」，
    所以逐级回退，第一个真能写进去的胜出；可用 MEDIAHUB_EXPORT_DIR 直接指定。
    """
    env = (os.environ.get("MEDIAHUB_EXPORT_DIR") or "").strip()
    if env:
        return [os.path.abspath(env)]
    home = os.path.expanduser("~")
    dirs = [os.path.join(home, "Documents", "资料管家导出"),
            os.path.join(home, "Desktop", "资料管家导出")]
    drive = str(_settings.get("library_drive") or "").strip()
    libname = str(_settings.get("library_name") or "资料库").strip() or "资料库"
    if drive:
        if len(drive) == 1:
            drive += ":"
        dirs.append(os.path.join(drive + os.sep, libname, "资料管家导出"))
    dirs.append(os.path.join(DATA_DIR, "exports"))
    return dirs


@app.route("/api/chat/export", methods=["POST"])
def api_chat_export():
    """把 AI 助手的对话记录写成 Markdown 文件，返回最终落盘的完整路径。"""
    data = request.get_json(force=True) or {}
    md = data.get("markdown") or ""
    if not md.strip():
        return jsonify(ok=False, error="对话记录为空"), 400
    name = safe_name(data.get("filename") or "AI对话记录", "AI对话记录")
    if not name.lower().endswith(".md"):
        name += ".md"
    last_err = None
    for outdir in _export_dirs():
        try:
            os.makedirs(outdir, exist_ok=True)
            path = unique_path(os.path.join(outdir, name))
            with open(path, "w", encoding="utf-8") as f:
                f.write(md)
            return jsonify(ok=True, path=path, dir=outdir)
        except OSError as ex:
            last_err = ex
    return jsonify(ok=False, error="写入失败（所有候选目录都不可写）: %s" % last_err), 500


# ---------------------------------------------------------------- 启动

def log(*a):
    """打包成无控制台应用时 sys.stdout 为 None，打印需兜底。"""
    if sys.stdout:
        try:
            print(*a, flush=True)
        except Exception:
            pass


def open_browser():
    try:
        webbrowser.open("http://%s:%d" % (HOST, PORT))
    except Exception:
        pass


def _serve():
    """启动 HTTP 服务（阻塞）。带看门狗线程：接口长时间无响应则整个进程自杀，
    由桌面壳/用户重启恢复（比永久挂死好）。"""
    if os.environ.get("MEDIAHUB_NO_WATCHDOG") != "1":
        def watchdog():
            last_ok = time.time()
            while True:
                time.sleep(20)
                try:
                    urllib.request.urlopen("http://%s:%d/api/ping" % (HOST, PORT), timeout=8)
                    last_ok = time.time()               # 仅"成功"时刷新
                except Exception:
                    # 失败不刷新 last_ok（原 bug：每次失败都重置，永不触发自杀）
                    if time.time() - last_ok > 90:      # 连续 90 秒无响应
                        log("[watchdog] 服务无响应，自动重启恢复")
                        save_index()
                        os._exit(9)                     # 桌面壳会重新拉起
        threading.Thread(target=watchdog, daemon=True).start()
    app.run(host=HOST, port=PORT, threaded=True, debug=False)


def _already_running():
    """端口上已有资料管家在跑（避免双开冲突）。"""
    try:
        urllib.request.urlopen("http://%s:%d/api/status" % (HOST, PORT), timeout=1.5)
        return True
    except Exception:
        return False


class _ShellApi:
    """暴露给页面 JS 的窗口控制接口（红绿灯/拖拽）。"""

    def __init__(self):
        self.win = None
        self.maxed = False

    def close_window(self):
        if self.win:
            self.win.destroy()

    def min_window(self):
        if self.win:
            try:
                self.win.minimize()
            except Exception:
                pass

    def toggle_max_window(self):
        if not self.win:
            return
        self.maxed = not self.maxed
        try:
            if self.maxed and hasattr(self.win, "maximize"):
                self.win.maximize()
            elif not self.maxed and hasattr(self.win, "restore"):
                self.win.restore()
            else:
                self.win.toggle_fullscreen()
        except Exception:
            pass


def _run_shell():
    """原生桌面窗口壳（Edge WebView2），关闭窗口即退出应用。"""
    import webview
    api = _ShellApi()
    win = webview.create_window(
        APP_NAME, "http://%s:%d" % (HOST, PORT),
        width=1560, height=980, min_size=(1080, 680),
        frameless=True, easy_drag=False, js_api=api)
    api.win = win
    webview.start()


if __name__ == "__main__":
    log("=" * 56)
    log("  %s   http://%s:%d" % (APP_NAME, HOST, PORT))
    log("  视频缩略图: %s" % ("可用" if FFMPEG else "未安装 ffmpeg，暂用占位图"))
    log("=" * 56)
    # 顺序很重要：索引清洗、来源分层、以及"资料库根"都依赖设置，
    # 所以必须先 load_settings 再 load_index（否则 library_root 会退化去扫全盘）
    load_settings()
    load_dir_tags()
    _migrate_legacy_cache()
    n = load_index()
    if n:
        log("已加载缓存索引: %d 个媒体文件" % n)
    dirmap_n = load_dirmap() if n else 0
    atexit.register(save_index)
    watching = start_watchers()
    log("目录监听: %s" % ("已开启（实时索引）" if watching else "未启用，可 pip install watchdog"))
    letters = [d["letter"] for d in list_drives()]
    # 有缓存索引就别再全盘重扫：只按「目录指纹」补扫变动过的子树，并且推迟几秒再跑，
    # 先让界面和首屏请求拿到资源。首次运行（没有缓存）才走全盘。
    use_cache = bool(n and watching and dirmap_n)
    if n and not dirmap_n:
        log("没有目录指纹清单，这次仍走一次全盘扫描（跑完就会记录指纹，以后走增量）")

    def _startup_sync():
        if use_cache:
            time.sleep(5)
        log("启动同步: %s" % ("增量补扫（跳过没变过的目录）" if use_cache else "全盘扫描"))
        scan_drives(letters, use_cache=use_cache)

    threading.Thread(target=_startup_sync, daemon=True).start()

    if os.environ.get("MEDIAHUB_SERVER_ONLY") == "1":
        if _already_running():
            log("已有实例在运行，服务进程直接退出")
        else:
            _serve()                               # 纯服务（随桌面壳启动）
        sys.exit(0)
    elif os.environ.get("MEDIAHUB_WEB") == "1":
        threading.Timer(1.2, open_browser).start()
        _serve()                                   # 浏览器模式
    else:
        server = threading.Thread(target=_serve, daemon=True)
        if _already_running():
            log("检测到已有实例，直接附加上")
        else:
            server.start()
            time.sleep(1.0)
        if os.environ.get("MEDIAHUB_NO_BROWSER") != "1":
            try:
                _run_shell()                       # 原生窗口壳（默认）
            except Exception as ex:
                log("原生窗口启动失败(%s)，回退浏览器模式" % ex)
                threading.Timer(0.3, open_browser).start()
                _serve()
        else:
            server.join()
